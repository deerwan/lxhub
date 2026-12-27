# LXHub 前端

LX 音源聚合站与后台管理的前端，基于 vue-lite-admin 模板改造：Vue 3 + Element Plus + Vite + TypeScript + Pinia + Vue Router。

构建产物由 lxhub 后端（`../lxhub/server.py`）同源托管：`/assets` 静态资源 + SPA history 兜底，默认读取 `frontend/dist`。

## 页面与路由

| 路径                     | 页面                                                              | 是否需要登录 |
| ------------------------ | ----------------------------------------------------------------- | ------------ |
| `/`                      | 公开的音源聚合首页（搜索 / 筛选 / 排序 / 复制 / 下载 / 导出 ZIP） | 否           |
| `/login`                 | 后台登录                                                          | 否           |
| `/admin/overview`        | 后台概览：任务触发（爬取 / 复检 / 沙箱实测 / 取消）与进度         | 是           |
| `/admin/sources`         | 后台音源管理                                                      | 是           |
| `/admin/config/source`   | 配置管理 - 收录来源                                               | 是           |
| `/admin/config/crawl`    | 配置管理 - 爬取设置                                               | 是           |
| `/admin/config/schedule` | 配置管理 - 定时任务                                               | 是           |
| `/admin/config/probe`    | 配置管理 - 沙箱实测                                               | 是           |
| `/admin/config/export`   | 配置管理 - 本地化输出                                             | 是           |

后台菜单使用前端静态路由（`VITE_MENU_SOURCE=frontend`），定义在 `src/router/routes.ts` 的 `asyncMenus`。

## 常用命令

环境要求：Node `^22.18.0 || >=24.12.0`，pnpm 12。

```bash
pnpm install
pnpm dev            # 开发服务器 http://localhost:5173
pnpm build          # 类型检查 + 生产构建，输出到 dist/
pnpm type-check     # 仅类型检查
pnpm lint           # oxlint + ESLint + Prettier 检查
pnpm fix            # 自动修复 lint 与格式
pnpm test:unit:run  # 单测
pnpm check          # lint + 类型检查 + 单测 + 构建
```

开发时先启动 lxhub 后端（仓库根目录执行 `python main.py serve`，默认 `127.0.0.1:8787`），`pnpm dev` 会把 `/api`、`/local`、`/export.json` 代理到 `VITE_PROXY_TARGET`（见 `.env.development`）。

生产环境不需要单独跑 Vite：在 `frontend/` 执行 `pnpm build` 后，直接访问 lxhub 后端的 `http://127.0.0.1:8787/`。

## 登录鉴权

- 登录走 lxhub 自有接口 `POST /api/admin/login`（`LXH_ADMIN_USER` / `LXH_ADMIN_PASS`，未设置密码时后台不启用）
- 登录返回单 token（`{ token, expires_in }`），前端映射到模板的 `accessToken` 存储；没有 refresh token，token 过期或失效后回到登录页
- 登录后通过 `GET /api/admin/me` 获取当前用户名（随 `LXH_ADMIN_USER` 配置变化，显示在顶栏头像与用户名处）；只有一个管理员角色，权限固定为 `roles: ['admin']`、`permissions: ['*']`
- 公开首页不需要登录；`/admin` 前缀下的地址在路由守卫里按路径强制要求登录（`src/router/guard.ts`）

## 对接 lxhub 后端

lxhub 的接口直接返回业务 JSON（没有 `{ code, message, data }` 信封），错误为 FastAPI 的 `{ detail }`。因此：

- 所有 lxhub 接口都在 `src/api/lxhub` 相关文件里通过 `request` 的 `requestOptions: { raw: true }` 调用
- 请求层的错误解析同时兼容 `message` 与 `detail`（`src/utils/request.ts`）
- 接口文件：`api/sources.ts`、`api/status.ts`、`api/localExport.ts`、`api/auth.ts`（登录、当前用户 + 后台配置）

## 环境变量

| 变量                | 默认值                  | 说明                                |
| ------------------- | ----------------------- | ----------------------------------- |
| `VITE_APP_TITLE`    | `LX 音源`               | 应用名称，显示在标题、登录页和侧栏  |
| `VITE_API_BASE_URL` | `/api`                  | 接口基础路径，同时作为开发代理前缀  |
| `VITE_MENU_SOURCE`  | `frontend`              | 后台菜单来自 `src/router/routes.ts` |
| `VITE_PROXY_TARGET` | `http://127.0.0.1:8787` | 仅开发环境：接口代理目标            |

## 目录结构

```
.
├── public/                     # favicon、登录页插画等静态资源（构建后位于 dist 根目录）
├── src/
│   ├── api/                    # 接口定义，request.ts 是唯一的请求实例
│   ├── assets/styles/          # index.css（主题变量与布局）、lxhub.css（业务样式）
│   ├── components/             # 通用组件 + 音源业务组件
│   ├── composables/            # useSources / useStats / useProgress
│   ├── config/                 # 读取 .env 的应用配置
│   ├── directives/             # v-permission
│   ├── layouts/                # BasicLayout / BlankLayout 与侧栏、顶栏、设置
│   ├── router/                 # 常量路由、后台菜单、守卫、动态路由注册
│   ├── stores/                 # user / access / app / session / prefix（加速前缀）
│   ├── types/                  # 接口类型与菜单类型
│   ├── utils/                  # 请求层、token、权限、音源格式化等
│   └── views/                  # welcome（公开首页）、login、admin（后台）、error
├── .env / .env.development / .env.production
├── vite.config.ts
└── vitest.config.ts
```

## 测试

单测与源码放在一起，路径为 `src/**/__tests__/*.spec.ts`，覆盖请求层、路由守卫、菜单权限、token、下载工具等模板基础能力。

## 部署

lxhub 根目录的 `Dockerfile` 会先在 `node:24-bookworm-slim` 阶段执行 `pnpm install --frozen-lockfile && pnpm build`，再把 `dist/` 拷进运行时镜像的 `/app/frontend/dist`，由 FastAPI 提供页面。
