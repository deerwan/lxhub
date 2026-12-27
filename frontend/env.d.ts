/// <reference types="vite/client" />

/** .env 文件里的变量。新变量在这里登记后会获得类型提示 */
interface ImportMetaEnv {
  /** 应用名称，显示在标题、登录页和侧栏 */
  readonly VITE_APP_TITLE?: string
  /** 接口基础路径，同时作为开发代理的前缀 */
  readonly VITE_API_BASE_URL?: string
  /** 菜单来源：backend（后端下发）或 frontend（前端静态路由） */
  readonly VITE_MENU_SOURCE?: string
  /** 后端接口地址，填写后开发服务器会启用代理 */
  readonly VITE_PROXY_TARGET?: string
}
