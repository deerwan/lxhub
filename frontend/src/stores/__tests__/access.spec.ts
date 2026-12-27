import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getMenusApi, getUserInfoApi, loginApi, type logoutApi } from '@/api/auth'
import { appConfig } from '@/config'
import { asyncMenus } from '@/router/routes'
import type { MenuRoute } from '@/types/menu'
import { useAccessStore } from '../access'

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
const viewerInfo = {
  id: 'u2',
  username: 'zhangsan',
  nickname: '张三',
  avatar: '',
  roles: ['editor'],
  permissions: ['sources:list'],
}

/** 带权限限制的菜单，用来验证后端菜单仍会按权限过滤 */
const restrictedMenus: MenuRoute[] = [
  {
    path: '/admin',
    name: 'Admin',
    component: 'BasicLayout',
    children: [
      {
        path: 'overview',
        name: 'AdminOverview',
        component: 'admin/overview/index',
        meta: { title: '概览' },
      },
      {
        path: 'sources',
        name: 'AdminSources',
        component: 'admin/sources/index',
        meta: { title: '音源管理', permissions: ['sources:list'] },
      },
      {
        path: 'secret',
        name: 'AdminSecret',
        component: 'admin/config/source',
        meta: { title: '机密', roles: ['admin'] },
      },
    ],
  },
]

describe('useAccessStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    appConfig.menuSource = 'backend'
    vi.mocked(getUserInfoApi).mockReset().mockResolvedValue(adminInfo)
    vi.mocked(getMenusApi).mockReset().mockResolvedValue(asyncMenus)
    vi.mocked(loginApi).mockReset().mockResolvedValue({ accessToken: 'a', refreshToken: 'r' })
  })

  afterEach(() => {
    appConfig.menuSource = 'frontend'
  })

  it('后端模式：用户信息和菜单都来自接口', async () => {
    const accessStore = useAccessStore()

    const routes = await accessStore.setup()

    expect(getUserInfoApi).toHaveBeenCalledTimes(1)
    expect(getMenusApi).toHaveBeenCalledTimes(1)
    expect(routes.map((route) => route.name)).toEqual(['Admin'])
    expect(accessStore.isLoaded).toBe(true)
  })

  it('前端模式：不请求菜单接口，直接使用 router/routes.ts', async () => {
    appConfig.menuSource = 'frontend'
    const accessStore = useAccessStore()

    await accessStore.setup()

    expect(getUserInfoApi).toHaveBeenCalledTimes(1)
    expect(getMenusApi).not.toHaveBeenCalled()
    expect(accessStore.menus).toEqual(asyncMenus)
  })

  it('后端下发的菜单还会再按权限过滤一次', async () => {
    vi.mocked(getMenusApi).mockResolvedValue(restrictedMenus)
    vi.mocked(getUserInfoApi).mockResolvedValue(viewerInfo)
    const accessStore = useAccessStore()

    await accessStore.setup()

    expect(accessStore.permissions).toEqual(['sources:list'])
    // 音源管理需要 sources:list，可见；机密需要 admin 角色，不可见
    expect(accessStore.sidebarMenus.map((menu) => menu.name)).toEqual([
      'AdminOverview',
      'AdminSources',
    ])
  })

  it('布局节点的子菜单在侧栏里补全父级路径，相对路径不会被当成根路径', async () => {
    appConfig.menuSource = 'frontend'
    const accessStore = useAccessStore()

    await accessStore.setup()

    expect(accessStore.sidebarMenus.map((menu) => menu.path)).toEqual([
      '/admin/overview',
      '/admin/sources',
      '/admin/config',
    ])
  })

  it('菜单接口没有返回数组时抛出明确的错误', async () => {
    vi.mocked(getMenusApi).mockResolvedValue('<!doctype html>' as never)
    const accessStore = useAccessStore()

    await expect(accessStore.setup()).rejects.toThrow('菜单接口没有返回数组')
    expect(accessStore.isLoaded).toBe(false)
  })

  it('hasPermission / hasRole：任一满足即可，通配码表示全部权限', async () => {
    const accessStore = useAccessStore()
    await accessStore.setup()

    expect(accessStore.hasPermission('anything', 'else')).toBe(true)
    expect(accessStore.hasRole('admin', 'other')).toBe(true)
    expect(accessStore.hasRole('other')).toBe(false)

    appConfig.menuSource = 'frontend'
    vi.mocked(getUserInfoApi).mockResolvedValue(viewerInfo)
    await accessStore.setup()

    expect(accessStore.hasPermission('sources:list')).toBe(true)
    expect(accessStore.hasPermission('sources:delete')).toBe(false)
    expect(accessStore.hasPermission('sources:delete', 'sources:list')).toBe(true)
  })

  it('reset 清空权限、菜单和加载状态', async () => {
    const accessStore = useAccessStore()
    await accessStore.setup()

    accessStore.reset()

    expect(accessStore.permissions).toEqual([])
    expect(accessStore.roles).toEqual([])
    expect(accessStore.menus).toEqual([])
    expect(accessStore.isLoaded).toBe(false)
  })

  it('cachedViews 收集声明了 keepAlive 的页面路由名', async () => {
    const accessStore = useAccessStore()
    await accessStore.setup()

    expect(accessStore.cachedViews).toEqual([
      'AdminOverview',
      'AdminSources',
      'AdminConfigSource',
      'AdminConfigCrawl',
      'AdminConfigSchedule',
      'AdminConfigProbe',
      'AdminConfigExport',
    ])
  })
})
