import { createRouter, createWebHistory } from 'vue-router'
import { constantRoutes } from './routes'

export const router = createRouter({
  // 需要改成 hash 模式时换成 createWebHashHistory()
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: constantRoutes,
  scrollBehavior: () => ({ top: 0 }),
})

/*
 * 这个文件只依赖常量路由，不要在这里 import store。
 * 守卫相关的逻辑在 guard.ts，它需要用到 store，由 main.ts 负责装配。
 */
