# AGENTS.md

给 AI 编码助手的工作说明。设计背景见 [ARCHITECTURE.md](./ARCHITECTURE.md)，使用方式见 [README.md](./README.md)。

## 项目定位

这是 lxhub 的前端（`lxhub/frontend`），由 vue-lite-admin 模板改造而来。后端是同级目录的 lxhub（FastAPI，默认 `127.0.0.1:8787`）。

## 常用命令

- 开发：先启动后端 `../main.py serve`，再在本目录 `pnpm dev`（http://localhost:5173，`/api`、`/local`、`/export.json` 已代理到 8787）
- 提交前自查：`pnpm check`（lint、类型检查、单测、构建）
- 单测：`pnpm test:unit:run <文件路径>`
- 生产构建：`pnpm build`，产物 `dist/` 由后端 `server.py` 同源托管

## 约定

- **语言**：代码注释、文档使用中文
- **接口**：统一写在 `src/api/**`，使用 `src/api/request.ts` 导出的 `request`，不要另建 axios 实例
- **lxhub 后端接口没有 `{code,message,data}` 信封**：调用时用 `requestOptions: { raw: true }`；错误体兼容 FastAPI `detail`（见 `src/utils/request.ts`）
- **鉴权**：登录 `/api/admin/login` 返回 `{token, expires_in}`，无 refresh token；当前用户名通过 `/api/admin/me` 获取（随 `LXH_ADMIN_USER` 变化），权限固定为 `*`
- **公开页与后台**：`/` 是无需登录的聚合首页（常量路由）；`/admin/**` 是后台页面（`asyncMenus` 动态路由，守卫按 `/admin` 前缀判断登录）。改后台路径前缀时要同步 `src/router/guard.ts` 的 `ADMIN_PREFIXES`
- **菜单**：结构只有 `src/types/menu.ts` 的 `MenuRoute` 一份定义，前端模式的菜单在 `src/router/routes.ts`
- **页面**：放在 `src/views/<模块>/<页面>/index.vue`，路由名全局唯一
- **Element Plus**：组件在 SFC 里显式 import，不使用自动引入插件
- **测试**：单测和源码放在一起，路径为 `src/**/__tests__/*.spec.ts`
- **环境变量**：以 `VITE_` 开头，新增后在 `env.d.ts` 登记类型
- **业务代码**：`src/utils/source.ts`、`format.ts`、`clipboard.ts`、`message.ts`、`prefix.ts` 等来自旧前端，直接复用；`stores/prefix.ts` 负责加速前缀状态，localStorage 键沿用 `lxhub.*`

## 容易踩的坑

- 动态路由未注册时，已登录访问 `/admin/overview` 会先匹配到公开的 404 兜底；守卫因此按 `/admin` 路径前缀判断，并先加载权限再重新解析路由
- 后端默认 `LXH_ADMIN_PASS` 为空时（如 docker-compose 未设置）登录接口返回 403「后台未启用」，本地直接运行 `python main.py serve` 默认密码是 `123456`
- 需要新菜单图标时在 `src/utils/icons.ts` 的图标表里登记
- `src/utils/prefix.ts` 和 `utils/message.ts` 依赖 Pinia store / Element Plus，是旧前端业务工具的例外，不要照搬到模板其它工具里
