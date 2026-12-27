import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getUserInfoApi, getMenusApi, loginApi, type logoutApi } from '@/api/auth'
import { appConfig } from '@/config'
import { useAccessStore } from '@/stores/access'
import { resetSession } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import { saveTokens } from '@/utils/auth'
import { setupRouterGuard } from '../guard'
import { asyncMenus, constantRoutes } from '../routes'

// 守卫只用到进度条的开关，不需要真实 DOM 效果
vi.mock('nprogress', () => ({
  default: {
    configure: vi.fn<() => void>(),
    start: vi.fn<() => void>(),
    done: vi.fn<() => void>(),
  },
}))

vi.mock('@/api/auth', () => ({
  loginApi: vi.fn<typeof loginApi>(),
  logoutApi: vi.fn<typeof logoutApi>(),
  getUserInfoApi: vi.fn<typeof getUserInfoApi>(),
  getMenusApi: vi.fn<typeof getMenusApi>(),
}))

const adminInfo = {
  id: 'u1',
  username: 'admin',
  nickname: '管理员',
  avatar: '',
  roles: ['admin'],
  permissions: ['*'],
}

/** 每个用例用一个全新的路由实例，模拟一次整页加载 */
function createTestRouter(): Router {
  const router = createRouter({ history: createMemoryHistory(), routes: constantRoutes })
  setupRouterGuard(router)
  return router
}

describe('setupRouterGuard', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    appConfig.menuSource = 'frontend'
    vi.mocked(getUserInfoApi).mockReset().mockResolvedValue(adminInfo)
    vi.mocked(getMenusApi).mockReset().mockResolvedValue(asyncMenus)
    vi.mocked(loginApi)
      .mockReset()
      .mockResolvedValue({ accessToken: 'access', refreshToken: 'refresh' })
  })

  afterEach(() => {
    localStorage.clear()
  })

  it('未登录访问后台页面时跳到登录页，并记下来源地址', async () => {
    const router = createTestRouter()

    await router.push('/admin/overview')

    expect(router.currentRoute.value.name).toBe('Login')
    expect(router.currentRoute.value.query.redirect).toBe('/admin/overview')
    expect(getUserInfoApi).not.toHaveBeenCalled()
  })

  it('公开的聚合首页不需要登录', async () => {
    const router = createTestRouter()

    await router.push('/')

    expect(router.currentRoute.value.name).toBe('Welcome')
    expect(getUserInfoApi).not.toHaveBeenCalled()
  })

  it('未登录访问未知地址显示 404，而不是跳到登录页', async () => {
    const router = createTestRouter()

    await router.push('/no-such-page')

    expect(router.currentRoute.value.name).toBe('NotFound')
  })

  it('已登录时在首次跳转里加载权限、注册动态路由，并停留在目标地址', async () => {
    saveTokens('access', 'refresh')
    const router = createTestRouter()

    await router.push('/admin/overview')

    expect(router.currentRoute.value.name).toBe('AdminOverview')
    expect(router.currentRoute.value.path).toBe('/admin/overview')
    expect(getUserInfoApi).toHaveBeenCalledTimes(1)
    // 前端模式菜单直接使用 router/routes.ts，不请求菜单接口
    expect(getMenusApi).not.toHaveBeenCalled()

    const accessStore = useAccessStore()
    expect(accessStore.isLoaded).toBe(true)
    expect(accessStore.permissions).toEqual(['*'])
    expect(accessStore.sidebarMenus.map((menu) => menu.name)).toEqual([
      'AdminOverview',
      'AdminSources',
      'AdminConfig',
    ])
  })

  it('首次加载带 query 和 hash 的动态路由时不丢参数', async () => {
    saveTokens('access', 'refresh')
    const router = createTestRouter()

    await router.push('/admin/sources?keyword=abc&page=2#frag')

    expect(router.currentRoute.value.name).toBe('AdminSources')
    expect(router.currentRoute.value.query).toEqual({ keyword: 'abc', page: '2' })
    expect(router.currentRoute.value.hash).toBe('#frag')
  })

  it('同一会话内只加载一次权限', async () => {
    saveTokens('access', 'refresh')
    const router = createTestRouter()

    await router.push('/admin/overview')
    await router.push('/admin/sources')

    expect(router.currentRoute.value.name).toBe('AdminSources')
    expect(getUserInfoApi).toHaveBeenCalledTimes(1)
  })

  it('根地址是公开的聚合首页', async () => {
    saveTokens('access', 'refresh')
    const router = createTestRouter()

    await router.push('/')

    expect(router.currentRoute.value.name).toBe('Welcome')
  })

  it('加载失败时清空会话并回到登录页', async () => {
    // 守卫会把错误打到控制台，这里屏蔽掉以免干扰测试输出
    vi.spyOn(console, 'error').mockImplementation(() => {})
    saveTokens('access', 'refresh')
    vi.mocked(getUserInfoApi).mockRejectedValue(new Error('boom'))
    const router = createTestRouter()

    await router.push('/admin/overview')

    expect(router.currentRoute.value.name).toBe('Login')
    expect(router.currentRoute.value.query.redirect).toBe('/admin/overview')
    expect(localStorage.getItem('access_token')).toBeNull()
    expect(localStorage.getItem('refresh_token')).toBeNull()
    expect(router.hasRoute('AdminOverview')).toBe(false)
    expect(useAccessStore().isLoaded).toBe(false)
  })

  it('已登录时访问登录页会去后台首页', async () => {
    saveTokens('access', 'refresh')
    const router = createTestRouter()

    await router.push('/login')

    expect(router.currentRoute.value.name).toBe('AdminOverview')
  })

  it('公开的错误页不需要登录', async () => {
    const router = createTestRouter()

    await router.push('/403')

    expect(router.currentRoute.value.name).toBe('Forbidden')
  })

  it('登录后跳转会回到来源地址', async () => {
    const router = createTestRouter()
    await router.push('/admin/sources')
    expect(router.currentRoute.value.name).toBe('Login')

    await useUserStore().login({ username: 'admin', password: '123456' })
    await router.replace('/admin/sources')

    expect(router.currentRoute.value.name).toBe('AdminSources')
  })

  it('会话重置会移除动态路由，再次登录后重新注册', async () => {
    const userStore = useUserStore()
    await userStore.login({ username: 'admin', password: '123456' })
    const router = createTestRouter()
    await router.push('/admin/sources')
    expect(router.hasRoute('AdminSources')).toBe(true)

    resetSession()

    expect(router.hasRoute('AdminSources')).toBe(false)
    expect(useAccessStore().isLoaded).toBe(false)
    expect(userStore.isLoggedIn).toBe(false)

    await userStore.login({ username: 'admin', password: '123456' })
    await router.push('/admin/sources')

    expect(router.currentRoute.value.name).toBe('AdminSources')
    expect(getUserInfoApi).toHaveBeenCalledTimes(2)
  })

  it('登录后访问未知地址显示 404 页面', async () => {
    saveTokens('access', 'refresh')
    const router = createTestRouter()

    await router.push('/no-such-page')

    expect(router.currentRoute.value.name).toBe('NotFound')
  })

  it('跳转完成后更新页面标题', async () => {
    saveTokens('access', 'refresh')
    const router = createTestRouter()

    await router.push('/admin/overview')

    expect(document.title).toBe('概览 - LX 音源')
  })
})
