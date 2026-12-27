import 'vue-router'

/**
 * 路由 meta：既描述路由行为，也决定菜单怎么显示。
 * 这里用 type 而不是 interface：RouteMeta 带索引签名，interface 类型的对象没法直接赋值给它。
 */
export type AppRouteMeta = {
  /** 页面标题，同时用作菜单文字和浏览器标签标题 */
  title?: string
  /** 菜单图标，取值见 src/utils/icons.ts 的图标表 */
  icon?: string
  /** 在菜单里隐藏（详情页、编辑页这类） */
  hidden?: boolean
  /** 缓存页面状态：同一会话内切回该页面时保留滚动位置和表单内容 */
  keepAlive?: boolean
  /** 是否需要登录，默认需要 */
  requiresAuth?: boolean
  /** 外链地址。配置后点击菜单会在新窗口打开 */
  link?: string
  /** 访问所需的权限码，任一满足即可 */
  permissions?: string[]
  /** 访问所需的角色，任一满足即可 */
  roles?: string[]
}

declare module 'vue-router' {
  // 让 to.meta.title 这类字段获得类型提示
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- 这是 vue-router 官方的 meta 扩展写法
  interface RouteMeta extends AppRouteMeta {}
}

/**
 * 菜单节点。后端接口返回的和 src/router/routes.ts 里写的是同一个结构。
 *
 * - path：顶层写绝对路径（/dashboard），子级写相对路径（users）
 * - component：
 *   - 顶层节点写 'BasicLayout' 或 'BlankLayout' 表示布局，它的 children 是布局里的页面
 *   - 页面写相对 src/views 的路径，如 'examples/users/index' 或 'examples/users'
 *   - 不写 component 的节点只用于菜单分组
 * - 顶层节点没写布局时，会被统一放进一个 BasicLayout
 */
export interface MenuRoute {
  path: string
  /** 路由名，必须全局唯一 */
  name: string
  component?: string
  redirect?: string
  meta?: AppRouteMeta
  children?: MenuRoute[]
}
