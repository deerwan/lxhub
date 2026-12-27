import type { RouteRecordRaw } from 'vue-router'
import type { MenuRoute } from '@/types/menu'

/**
 * 常量路由：不需要登录，也不出现在后台菜单里。
 * 登录后的后台路由由 guard.ts 根据菜单动态注册。
 */
export const constantRoutes: RouteRecordRaw[] = [
  {
    // 公开的音源聚合首页
    path: '/',
    name: 'Welcome',
    component: () => import('@/views/welcome/index.vue'),
    meta: { title: '音源聚合', requiresAuth: false },
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: '后台登录', requiresAuth: false },
  },
  {
    path: '/403',
    name: 'Forbidden',
    component: () => import('@/views/error/403.vue'),
    meta: { title: '403', requiresAuth: false },
  },
  {
    path: '/500',
    name: 'ServerError',
    component: () => import('@/views/error/500.vue'),
    meta: { title: '500', requiresAuth: false },
  },
  // 兜底：没有匹配到任何路由的地址都进 404
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/error/404.vue'),
    meta: { title: '404', requiresAuth: false },
  },
]

/**
 * 前端模式（VITE_MENU_SOURCE=frontend）使用的后台菜单，结构见 types/menu.ts。
 * lxhub 只有一个管理员角色，菜单直接写死在前端；/admin 下的页面需要登录才能访问。
 */
export const asyncMenus: MenuRoute[] = [
  {
    path: '/admin',
    name: 'Admin',
    component: 'BasicLayout',
    redirect: '/admin/overview',
    meta: { title: '后台管理' },
    children: [
      {
        path: 'overview',
        name: 'AdminOverview',
        component: 'admin/overview/index',
        meta: { title: '概览', icon: 'dashboard', keepAlive: true },
      },
      {
        path: 'sources',
        name: 'AdminSources',
        component: 'admin/sources/index',
        meta: { title: '音源管理', icon: 'files', keepAlive: true },
      },
      {
        path: 'config',
        name: 'AdminConfig',
        redirect: '/admin/config/source',
        meta: { title: '配置管理', icon: 'setting' },
        children: [
          {
            path: 'source',
            name: 'AdminConfigSource',
            component: 'admin/config/source',
            meta: { title: '收录来源', icon: 'folder', keepAlive: true },
          },
          {
            path: 'crawl',
            name: 'AdminConfigCrawl',
            component: 'admin/config/crawl',
            meta: { title: '爬取设置', icon: 'operation', keepAlive: true },
          },
          {
            path: 'schedule',
            name: 'AdminConfigSchedule',
            component: 'admin/config/schedule',
            meta: { title: '定时任务', icon: 'timer', keepAlive: true },
          },
          {
            path: 'probe',
            name: 'AdminConfigProbe',
            component: 'admin/config/probe',
            meta: { title: '沙箱实测', icon: 'cpu', keepAlive: true },
          },
          {
            path: 'export',
            name: 'AdminConfigExport',
            component: 'admin/config/export',
            meta: { title: '本地化输出', icon: 'download', keepAlive: true },
          },
        ],
      },
    ],
  },
]
