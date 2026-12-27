import { defineComponent, h, type Component } from 'vue'
import {
  RouterView,
  type RouteComponent,
  type RouteRecordRaw,
  type RouteRecordSingleViewWithChildren,
  type Router,
} from 'vue-router'
import { appConfig } from '@/config'
import type { AppRouteMeta, MenuRoute } from '@/types/menu'
import { matchAny } from '@/utils/access'

/**
 * 路由组件：同步组件，或者返回同步组件的懒加载函数。
 * vue-router 没有导出这个类型，这里按它的定义补一个。
 * 懒加载要直接给函数，不要包 defineAsyncComponent()：路由器会在导航时自己等待加载。
 */
type RouteViewComponent =
  RouteComponent | (() => Promise<RouteComponent | { default?: RouteComponent }>)

/** 顶层节点可以使用的布局 */
const layouts = {
  BasicLayout: () => import('@/layouts/BasicLayout.vue'),
  BlankLayout: () => import('@/layouts/BlankLayout.vue'),
}

type LayoutName = keyof typeof layouts

export function isLayout(component?: string): component is LayoutName {
  return component !== undefined && component in layouts
}

// 页面组件表：相对 src/views 的路径 → 懒加载函数
const viewModules = import.meta.glob('../views/**/*.vue')

/** 只负责分组的节点用它占位，把子路由渲染出来 */
const RouteGroup = defineComponent({
  name: 'RouteGroup',
  render: () => h(RouterView),
})

/** 把 component 字段规范成路径 key：去掉开头的 /、扩展名和结尾的 /index */
function normalizeKey(component: string) {
  return component
    .replace(/^\/+/, '')
    .replace(/\.vue$/, '')
    .replace(/\/index$/, '')
}

function resolvePage(component: string, routeName: string): RouteViewComponent | undefined {
  const key = normalizeKey(component)
  const loader = viewModules[`../views/${key}/index.vue`] ?? viewModules[`../views/${key}.vue`]
  if (!loader) return undefined

  return async () => {
    const module = (await loader()) as { default?: Component }
    // 用路由名包一层，keep-alive 就能按路由名缓存，页面组件不必再声明 name
    return defineComponent({
      name: routeName,
      render: () => h(module.default ?? (module as Component)),
    })
  }
}

/** 后端下发的 component 找不到对应页面时显示，方便排查 */
function missingView(component: string): RouteComponent {
  return defineComponent({
    name: 'MissingView',
    render: () =>
      h(
        'div',
        { class: 'missing-view' },
        `找不到页面组件：${component}。请检查 src/views 下是否存在该文件`,
      ),
  })
}

/** 解析节点应该渲染的组件：布局、页面，或者只负责分组的占位组件 */
function resolveComponent(menu: MenuRoute): RouteViewComponent {
  if (isLayout(menu.component)) return layouts[menu.component]
  if (menu.component) return resolvePage(menu.component, menu.name) ?? missingView(menu.component)
  return RouteGroup
}

function toRoute(menu: MenuRoute): RouteRecordRaw {
  const base = { path: menu.path, name: menu.name, meta: menu.meta }

  if (menu.children?.length) {
    const route: RouteRecordSingleViewWithChildren = {
      ...base,
      component: resolveComponent(menu),
      children: menu.children.map(toRoute),
    }
    if (menu.redirect) route.redirect = menu.redirect
    return route
  }

  // 没有子节点也没写 component 的节点只用来做重定向
  if (menu.redirect && !menu.component) return { ...base, redirect: menu.redirect }

  return { ...base, component: resolveComponent(menu) }
}

/**
 * 把菜单树转成路由表。
 * 写了布局的顶层节点各自成为一个带布局的路由，其余顶层节点统一放进一个 BasicLayout。
 */
export function toRoutes(menus: MenuRoute[]): RouteRecordRaw[] {
  const routes: RouteRecordRaw[] = []
  const bare: MenuRoute[] = []

  for (const menu of menus) {
    if (isLayout(menu.component)) routes.push(toRoute(menu))
    else bare.push(menu)
  }

  if (bare.length > 0) {
    routes.push({
      path: '/',
      name: 'Root',
      component: layouts.BasicLayout,
      redirect: appConfig.homePath,
      children: bare.map(toRoute),
    })
  }

  return routes
}

/**
 * 是否有权限访问某个节点。
 * 没配 permissions / roles 的节点所有人可见；配了的，权限码和角色任一满足即可。
 */
export function hasAccess(
  meta: AppRouteMeta | undefined,
  access: { permissions: string[]; roles: string[] },
) {
  const permissions = meta?.permissions ?? []
  const roles = meta?.roles ?? []
  if (permissions.length === 0 && roles.length === 0) return true

  // 没配置的那一项不能参与"或"运算：matchAny 对空列表返回 true，
  // 直接写成 matchAny(权限码) || matchAny(角色) 的话，只配了权限码的节点对所有人可见
  const passByPermission = permissions.length > 0 && matchAny(permissions, access.permissions)
  const passByRole = roles.length > 0 && matchAny(roles, access.roles)
  return passByPermission || passByRole
}

/** 按权限过滤菜单树。分组节点下的子节点全部被过滤掉时，分组本身也不保留 */
export function filterMenus(
  menus: MenuRoute[],
  access: { permissions: string[]; roles: string[] },
): MenuRoute[] {
  return menus.flatMap((menu) => {
    if (!hasAccess(menu.meta, access)) return []

    const children = menu.children && filterMenus(menu.children, access)
    if (menu.children && !menu.component && children?.length === 0) return []

    return [{ ...menu, children }]
  })
}

let removers: Array<() => void> = []

/** 注册动态路由。重复调用会先移除上一次注册的 */
export function registerDynamicRoutes(router: Router, routes: RouteRecordRaw[]) {
  removeDynamicRoutes()
  removers = routes.map((route) => router.addRoute(route))
}

/** 移除所有动态路由，同时清掉它们的子路由 */
export function removeDynamicRoutes() {
  removers.forEach((remove) => remove())
  removers = []
}
