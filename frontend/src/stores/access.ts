import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { RouteRecordRaw } from 'vue-router'
import { getMenusApi } from '@/api/auth'
import { appConfig } from '@/config'
import { filterMenus, isLayout, removeDynamicRoutes, toRoutes } from '@/router/dynamic'
import { asyncMenus } from '@/router/routes'
import { matchAny } from '@/utils/access'
import { joinPath } from '@/utils/path'
import type { MenuRoute } from '@/types/menu'
import { useUserStore } from './user'

/**
 * 侧栏要渲染的菜单：顶层是布局的取它的子节点，否则就是它自己；隐藏的节点不显示。
 * 布局节点的子菜单可能是相对路径（如 overview），取出时要补上父级路径（/admin/overview），
 * 否则侧栏点击后会跳到 /overview 这类不存在的地址。
 */
function toSidebarMenus(menus: MenuRoute[]): MenuRoute[] {
  return menus
    .flatMap((menu) =>
      isLayout(menu.component)
        ? (menu.children ?? []).map((child) => ({
            ...child,
            path: joinPath(menu.path, child.path),
          }))
        : [menu],
    )
    .filter((menu) => !menu.meta?.hidden)
}

function collectCachedViews(menus: MenuRoute[], names: string[] = []): string[] {
  for (const menu of menus) {
    if (menu.meta?.keepAlive && menu.component && !isLayout(menu.component)) {
      names.push(menu.name)
    }
    if (menu.children) collectCachedViews(menu.children, names)
  }
  return names
}

/** 权限、菜单，以及由菜单生成的动态路由 */
export const useAccessStore = defineStore('access', () => {
  const userStore = useUserStore()

  const permissions = ref<string[]>([])
  const roles = ref<string[]>([])
  /** 当前用户可见的菜单树 */
  const menus = ref<MenuRoute[]>([])
  /** 本次会话是否已经加载过权限数据 */
  const isLoaded = ref(false)

  /** 侧栏要渲染的菜单 */
  const sidebarMenus = computed(() => toSidebarMenus(menus.value))

  /** 需要缓存的路由名（meta.keepAlive）。页面组件会被包成同名组件，供 keep-alive 匹配 */
  const cachedViews = computed(() => collectCachedViews(menus.value))

  /**
   * 加载用户信息、权限和菜单，返回需要注册的动态路由。由路由守卫在登录后的首次跳转时调用。
   * 后端模式从接口取菜单，前端模式读 router/routes.ts。两种模式都会再按权限过滤一遍。
   */
  async function setup(): Promise<RouteRecordRaw[]> {
    const userInfo = await userStore.fetchUserInfo()
    permissions.value = userInfo.permissions
    roles.value = userInfo.roles

    const source = appConfig.menuSource === 'backend' ? await getMenusApi() : asyncMenus
    if (!Array.isArray(source)) {
      throw new Error('菜单接口没有返回数组，请检查接口是否符合 types/menu.ts 的约定')
    }

    const visible = filterMenus(source, {
      permissions: permissions.value,
      roles: roles.value,
    })

    menus.value = visible
    isLoaded.value = true
    return toRoutes(visible)
  }

  /** 清空权限、菜单和已注册的动态路由 */
  function reset() {
    removeDynamicRoutes()
    permissions.value = []
    roles.value = []
    menus.value = []
    isLoaded.value = false
  }

  /** 是否拥有给定权限码中的任意一个 */
  function hasPermission(...codes: string[]) {
    return matchAny(codes, permissions.value)
  }

  /** 是否拥有给定角色中的任意一个 */
  function hasRole(...names: string[]) {
    return matchAny(names, roles.value)
  }

  return {
    permissions,
    roles,
    menus,
    isLoaded,
    sidebarMenus,
    cachedViews,
    setup,
    reset,
    hasPermission,
    hasRole,
  }
})
