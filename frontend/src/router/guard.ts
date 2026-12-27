import NProgress from 'nprogress'
import type { Router } from 'vue-router'
import { appConfig } from '@/config'
import { registerDynamicRoutes } from './dynamic'
import { useAccessStore } from '@/stores/access'
import { resetSession } from '@/stores/session'
import { useUserStore } from '@/stores/user'

NProgress.configure({ showSpinner: false })

/**
 * 后台菜单的路径前缀（对应 src/router/routes.ts 里的 asyncMenus）。
 * 动态路由尚未注册时，/admin 下的地址会先匹配到公开的 404 兜底，
 * 所以这里按路径判断是否需要登录，避免登录后首次进入后台直接看到 404。
 */
const ADMIN_PREFIXES = ['/admin']

function isAdminPath(path: string): boolean {
  return ADMIN_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

/**
 * 装配路由守卫：登录鉴权、动态路由注册、顶部进度条和页面标题。
 * 页面刷新后动态路由会丢失，所以每次会话的首次跳转都要重新加载一遍。
 */
export function setupRouterGuard(router: Router) {
  /** 加载权限数据并注册动态路由，失败时清空会话并返回 false */
  async function loadAccess(): Promise<boolean> {
    try {
      const routes = await useAccessStore().setup()
      registerDynamicRoutes(router, routes)
      return true
    } catch (error) {
      console.error('加载用户权限失败:', error)
      resetSession()
      return false
    }
  }

  router.beforeEach(() => {
    NProgress.start()
  })

  router.beforeEach(async (to) => {
    const userStore = useUserStore()

    // 公开页面：已登录时访问登录页，直接去首页
    const isLoginPage = to.name === appConfig.loginRouteName
    const isPublicPage = to.meta.requiresAuth === false && !isAdminPath(to.path)
    if (isPublicPage) {
      return userStore.isLoggedIn && isLoginPage ? { path: appConfig.homePath } : true
    }

    if (!userStore.isLoggedIn) {
      return { name: appConfig.loginRouteName, query: { redirect: to.fullPath } }
    }

    if (!useAccessStore().isLoaded) {
      if (!(await loadAccess())) {
        return { name: appConfig.loginRouteName, query: { redirect: to.fullPath } }
      }
      // to 是在动态路由注册之前解析的，用同一个地址重新解析一次才能命中新路由。
      // 必须把 query/hash 分开传：塞进 path 字符串里 vue-router 不会解析，参数会静默丢失
      return { path: to.path, query: to.query, hash: to.hash, replace: true }
    }

    return true
  })

  router.afterEach((to) => {
    NProgress.done()
    document.title = to.meta.title ? `${to.meta.title} - ${appConfig.title}` : appConfig.title
  })

  router.onError((error) => {
    NProgress.done()
    console.error('页面加载失败:', error)
  })
}
