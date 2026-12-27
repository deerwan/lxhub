# 架构说明

这份文档解释项目为什么这样组织，以及想在它之上扩展时应该从哪里下手。接口格式、菜单结构这类“怎么用”的内容在 [README.md](./README.md)。

## 设计原则

1. **只做中后台项目必需的部分**：登录鉴权、动态菜单、按钮权限、请求层。其余都是可删除的示例
2. **依赖保持单向**：`utils` 不依赖 router 和 store，`router` 不依赖 UI 组件，只有 `main.ts` 负责把各部分装配起来。这样每一层都能单独测试
3. **约定优于配置**：接口统一返回 `{ code, message, data }`，菜单前端和后端共用一个结构，页面放在 `src/views` 下按路径自动解析
4. **单一选型**：一个 UI 库（Element Plus）、一个应用（不是 monorepo）、一种写法

```
main.ts ──装配──► router ──► stores ──► api ──► utils/request
  │                                            ▲
  └────────── 注入 onUnauthorized ─────────────┘
```

## 启动流程

`src/main.ts` 的 `bootstrap()` 顺序是有讲究的：

1. 创建应用和 Pinia
2. 注册路由守卫、`v-permission` 指令
3. 给请求层注入 `onUnauthorized` 回调
4. `app.use(router)`，触发首次导航
5. 挂载应用

lxhub 移除了模板的 Mock 与端到端测试，开发时直接由 Vite 代理转发到 lxhub 后端（见 README）。

## 登录与会话

### 数据存放

| 数据       | 位置                      | 说明                     |
| ---------- | ------------------------- | ------------------------ |
| token      | `localStorage`            | 键名见 `src/constants`   |
| 用户信息   | `useUserStore().userInfo` | 内存，刷新后重新拉取     |
| 权限和菜单 | `useAccessStore()`        | 内存，刷新后重新拉取     |
| 界面偏好   | `useAppStore()`           | `localStorage`，持久保存 |

只持久化 token。权限和菜单每次刷新都从后端重新获取，后端改了权限立刻生效，不存在“本地缓存的菜单比后端新”的问题。

只要有 token 就视为已登录，token 是否有效交给接口的 401 和请求层判断。

### 登录流程

1. 登录页调用 `useUserStore().login()`，保存双 token
2. `router.replace()` 到来源地址，来源地址只接受站内路径
3. 路由守卫发现权限还没加载，调用 `useAccessStore().setup()`
4. 拉取用户信息和菜单，按权限过滤后注册动态路由
5. 守卫返回 `{ path: to.fullPath, replace: true }`，用同一个地址重新解析，这次命中了新路由

第 5 步不能省：当前这次导航是在动态路由注册之前解析的，不重新解析会落到 404。

### 路由守卫的决策顺序

`src/router/guard.ts`：

1. `meta.requiresAuth === false` 的页面不需要登录。已登录时访问登录页会去首页
2. 没登录：去登录页，`redirect` 参数记下来源地址
3. 没加载过权限：加载并注册动态路由，失败则清空会话回到登录页
4. 其它情况放行

404 是一个需要登录的兜底路由。未登录时访问任何未知地址都会先去登录页，而不是直接暴露一个 404 页面。

### token 刷新

`src/utils/request.ts` 里实现，规则有三条：

- **单飞**：多个请求同时遇到 401，只发出一次刷新请求，其余的等它的结果
- **只重放一次**：刷新成功后用新 token 重放原请求。重放后的请求如果还是 401，直接判定登录失效。重放标记放在请求配置的 `_retried` 上，因为 axios 重放时会合并出一个新的配置对象，按对象身份去重会失效
- **两条路径都算登录失效**：HTTP 状态码 401，或响应体里的业务码命中 `unauthorizedCodes`

判定登录失效后调用 `onUnauthorized`，它在 `main.ts` 里注入：清空会话并跳转登录页。首次导航还没结束时只清空会话，跳转交给守卫，避免两次导航互相抢占。

### 为什么 onUnauthorized 是注入的

请求层需要清会话、跳登录页，这两件事都依赖 store 和 router。如果请求层直接 import 它们，就会形成 `utils → stores → api → utils` 的循环依赖，而且请求层没法脱离应用单测。所以请求层只暴露三个回调（`RequestHooks`），由 `main.ts` 注入。

## 路由与菜单

### 两种路由

| 类别     | 定义位置               | 何时注册 | 内容                     |
| -------- | ---------------------- | -------- | ------------------------ |
| 常量路由 | `src/router/routes.ts` | 创建时   | 登录页、错误页、404 兜底 |
| 动态路由 | 菜单数据               | 登录后   | 布局下的业务页面         |

### 菜单数据从哪里来

由 `VITE_MENU_SOURCE` 决定：

- `backend`（默认）：`GET /auth/menus`，结构见 `src/types/menu.ts`
- `frontend`：直接使用 `src/router/routes.ts` 里的 `asyncMenus`

两种模式走的是同一段处理逻辑（`src/router/dynamic.ts`），后端接口只需要照着 `asyncMenus` 的样子返回即可。后端下发的菜单在前端还会按权限再过滤一次。

### 页面怎么找到组件

`src/router/dynamic.ts` 用 `import.meta.glob` 收集 `src/views/**/*.vue`，菜单里的 `component: 'admin/overview/index'` 会被解析成 `src/views/admin/overview/index.vue`。后端只需要传一个字符串。

页面组件加载后会被包一层和路由同名的组件。原因是 `<keep-alive>` 按组件名匹配，而懒加载的页面组件没有名字。`meta.keepAlive` 的路由名会汇总到 `cachedViews`，传给布局里的 `<keep-alive :include>`。

### 注册与移除

`registerDynamicRoutes` 记录每个 `addRoute` 返回的移除函数，`removeDynamicRoutes` 统一调用。退出登录和切换账号时会走这条路，避免上一个账号的路由残留。

## 权限控制

权限码由后端定义，前端只做匹配。约定 `*` 表示全部权限。

| 层级 | 用法                                             | 效果                 |
| ---- | ------------------------------------------------ | -------------------- |
| 菜单 | 菜单节点的 `meta.permissions` 或 `meta.roles`    | 没权限的节点不显示   |
| 路由 | 同上（菜单和路由是同一份数据）                   | 没权限的页面不会注册 |
| 按钮 | `v-permission="'order:add'"`                     | 没权限的元素不会渲染 |
| 逻辑 | `useAccessStore().hasPermission()` / `hasRole()` | 返回布尔值           |

匹配规则：`permissions` 和 `roles` 内部都是“任一满足即可”，两者都配置时也是任一满足即可。没有配置任何限制的节点对所有人可见。`src/utils/access.ts` 的 `matchAny` 是这些规则的唯一实现。

## 状态划分

| Store    | 职责                                 |
| -------- | ------------------------------------ |
| `user`   | token、用户信息、登录和退出          |
| `access` | 权限码、角色、菜单、需要缓存的页面名 |
| `app`    | 侧栏折叠、主题模式（浅色/深色/自动） |

`src/stores/session.ts` 提供跨 store 的两个操作：`resetSession()` 和 `logout(router)`。

## 请求层

`src/utils/request.ts` 导出一个工厂函数 `createRequest()`，`src/api/request.ts` 用它创建项目里唯一的请求实例。

**为什么是工厂**：创建实例时可以传入 `adapter`。单测用它模拟服务端的各种响应，不需要起服务器。

**扩展的请求选项**（挂在 `requestOptions` 上）：

| 选项       | 作用                                               |
| ---------- | -------------------------------------------------- |
| `silent`   | 不弹出错误提示，交给调用方自己处理                 |
| `skipAuth` | 不带 token，登录、刷新 token 这类接口用            |
| `raw`      | 不拆包，原样返回响应体，用于不走统一响应结构的接口 |

**响应处理**：

- 二进制响应（`blob` / `arraybuffer`）原样返回
- 其它响应必须是 `{ code, message, data }` 结构，否则报“接口返回格式异常”。常见原因是请求打到了页面上（代理或地址配错），拿回来的是 HTML
- `code` 等于成功码返回 `data`，其它情况弹出 `message` 并抛出 `ApiError`

**错误提示**：HTTP 状态码、超时、网络错误、业务错误都映射成一句可以直接展示给用户的中文提示，通过 `onError` 回调弹出。`ApiError` 上带有 `code` 和 `status`，需要针对特定错误做处理时可以判断它们。

**下载**：`request.download()` 把接口返回的文件保存到本地，文件名优先用传入值，其次从 `content-disposition` 响应头解析，最后用地址最后一段兜底。后端用 JSON 返回错误时（比如导出失败），会识别出来并提示错误内容。

## 对接 lxhub 后端

lxhub 后端不使用模板的 `{ code, message, data }` 信封，鉴权也只有单 token：

- `src/api/*.ts` 里所有 lxhub 接口都用 `requestOptions: { raw: true }` 拿到原始响应体
- 错误响应兼容 FastAPI 的 `{ detail }` 字段（`src/utils/request.ts` 的 `extractMessage`）
- 登录接口 `/admin/login` 返回 `{ token, expires_in }`，前端映射成 `{ accessToken, refreshToken: '' }`；没有刷新接口，401 时直接清会话回登录页
- 当前用户名由 `GET /admin/me` 返回（后端环境变量 `LXH_ADMIN_USER`），权限在 `src/api/auth.ts` 里固定映射为 `*`；后台菜单用 `VITE_MENU_SOURCE=frontend`，不请求菜单接口
- 开发环境在 `vite.config.ts` 里把 `/api`、`/local`、`/export.json` 代理到 `VITE_PROXY_TARGET`

## 样式与主题

- 全局样式分两份：`src/assets/styles/index.css` 定义布局尺寸与侧栏/主题变量（浅色侧栏白底、暗色侧栏深底，随 `html.dark` 切换），`lxhub.css` 放首页与业务组件样式
- 主题有浅色、深色、自动（跟随系统）三态，由 `useAppStore` 的 `themeMode` 决定。暗色沿用 Element Plus 的方案：`html` 上加 `dark` 类。`index.html` 里有一段内联脚本在挂载前恢复这个类，避免刷新时闪白
- 主题色覆盖写在 `:root` 和 `html.dark` 两处，因为 Element Plus 的暗色主题会重设主色
- Element Plus 使用全量样式、组件显式引入。全量样式压缩后约 50 kB（gzip），换来的是不需要额外的按需引入插件

## 工程化

**TypeScript**：`tsconfig.json` 只做引用，实际配置分成 `tsconfig.app.json`（源码）、`tsconfig.node.json`（配置文件）、`tsconfig.vitest.json`（单测）。开启 `noUncheckedIndexedAccess`。

**代码检查**：oxlint 负责速度和正确性规则，ESLint 负责 Vue 和测试相关规则，两者通过 `eslint-plugin-oxlint` 避免重复，Prettier 只管格式。

**测试**：单测和源码放在一起（`src/**/__tests__/*.spec.ts`），覆盖请求层、路由守卫、菜单权限、token、下载工具这些容易出错的部分。模板自带的 Mock 与 Playwright 端到端测试在接入 lxhub 时已移除。

**Docker**：由 lxhub 根目录 `Dockerfile` 统一构建。`node:24-bookworm-slim` 阶段执行 `pnpm install --frozen-lockfile && pnpm build`，产物拷进运行时镜像 `/app/frontend/dist`，由 FastAPI 提供页面与静态资源。

## 刻意没有做的事

下面这些常见于重型模板，但不属于“必需”，需要时按扩展点自己加：

| 没有做的         | 扩展点                                                                               |
| ---------------- | ------------------------------------------------------------------------------------ |
| 单点登录（SSO）  | 新增一个回调页路由，在页面里拿到 token 后调用 `saveTokens()` 并 `router.replace()`   |
| 国际化           | 引入 `vue-i18n`，替换文案集中在菜单 `meta.title` 和各页面里                          |
| 多标签页         | 在 `BasicLayout.vue` 的 `<router-view>` 外层加标签栏，`cachedViews` 已经按路由名收集 |
| 在线主题配置     | 主题变量都在 `index.css` 的 `:root` 里，运行时改 CSS 变量即可                        |
| 权限路由持久化   | 把 `useAccessStore().setup()` 的结果存起来，需要自己处理后端改权限后的失效问题       |
| monorepo、微前端 | 不在范围内                                                                           |

## 已知约束

- TypeScript 锁在 6.0 系列：`typescript-eslint` 当前的 peer 依赖范围还没跟上 7.x。等它支持后把 `package.json` 里的 `~6.0.0` 放开
- Vue 使用 3.5 稳定版。3.6 发布稳定版后可以直接升级，项目没有用到会受影响的底层 API
- pnpm 12 默认不执行依赖的构建脚本。需要时在 `pnpm-workspace.yaml` 的 `allowBuilds` 里放行，目前只放行了 lefthook
