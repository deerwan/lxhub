import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { beforeEach, describe, expect, it } from 'vitest'

import { appConfig } from '@/config'
import type { MenuRoute } from '@/types/menu'
import { filterMenus, registerDynamicRoutes, removeDynamicRoutes, toRoutes } from '../dynamic'

/** 三种用户：什么权限都没有、只有列表权限、拥有通配权限和 admin 角色的管理员 */
const nobody = { permissions: [], roles: [] }
const viewer = { permissions: ['examples:user:list'], roles: ['viewer'] }
const admin = { permissions: ['*'], roles: ['admin'] }

const menus: MenuRoute[] = [
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: 'admin/overview/index',
    meta: { title: '首页' },
  },
  {
    path: '/examples',
    name: 'Examples',
    meta: { title: '示例' },
    children: [
      {
        path: 'users',
        name: 'ExamplesUsers',
        component: 'admin/sources/index',
        meta: { title: '用户管理', permissions: ['examples:user:list'] },
      },
      {
        path: 'secret',
        name: 'ExamplesSecret',
        component: 'admin/config/source',
        meta: { title: '机密', roles: ['admin'] },
      },
    ],
  },
  {
    path: '/settings',
    name: 'Settings',
    component: 'settings/index',
    meta: { title: '设置', roles: ['admin'] },
  },
  {
    path: '/locked',
    name: 'Locked',
    meta: { title: '子节点都需要权限的分组' },
    children: [
      {
        path: 'child',
        name: 'LockedChild',
        component: 'locked/index',
        meta: { title: '子', permissions: ['none'] },
      },
    ],
  },
]

function createRouterInstance(): Router {
  return createRouter({ history: createMemoryHistory(), routes: [] })
}

describe('filterMenus', () => {
  it('没有配置权限的节点所有人可见，配置了的才按权限过滤', () => {
    const visible = filterMenus(menus, nobody)

    expect(visible.map((menu) => menu.name)).toEqual(['Dashboard'])
  })

  it('按权限码和角色过滤', () => {
    const visible = filterMenus(menus, viewer)

    expect(visible.map((menu) => menu.name)).toEqual(['Dashboard', 'Examples'])
    // 用户管理需要 examples:user:list，可见；机密需要 admin 角色，不可见
    expect(visible[1]?.children?.map((menu) => menu.name)).toEqual(['ExamplesUsers'])
  })

  it('拥有通配权限码时全部可见', () => {
    const visible = filterMenus(menus, admin)

    expect(visible.map((menu) => menu.name)).toEqual([
      'Dashboard',
      'Examples',
      'Settings',
      'Locked',
    ])
  })

  it('分组下的子节点全部被过滤时，分组本身也不保留', () => {
    const visible = filterMenus(menus, viewer)

    expect(visible.some((menu) => menu.name === 'Locked')).toBe(false)
  })

  it('不修改原始数据', () => {
    const snapshot = JSON.stringify(menus)

    filterMenus(menus, admin)

    expect(JSON.stringify(menus)).toBe(snapshot)
  })
})

describe('toRoutes', () => {
  it('没写布局的顶层节点被统一放进一个 BasicLayout，根路由重定向到首页', () => {
    const routes = toRoutes(filterMenus(menus, admin))

    expect(routes).toHaveLength(1)
    expect(routes[0]?.path).toBe('/')
    expect(routes[0]?.redirect).toBe(appConfig.homePath)
    expect(routes[0]?.children?.map((route) => route.path)).toEqual([
      '/dashboard',
      '/examples',
      '/settings',
      '/locked',
    ])
  })

  it('被权限过滤掉的页面不会进入路由表', () => {
    const routes = toRoutes(filterMenus(menus, nobody))

    expect(routes[0]?.children?.map((route) => route.path)).toEqual(['/dashboard'])
  })

  it('写了布局的顶层节点各自成为独立路由', () => {
    const source: MenuRoute[] = [
      {
        path: '/blank',
        name: 'Blank',
        component: 'BlankLayout',
        children: [{ path: 'demo', name: 'BlankDemo', component: 'admin/overview/index' }],
      },
      { path: '/dashboard', name: 'Dashboard', component: 'admin/overview/index' },
    ]

    const routes = toRoutes(source)

    expect(routes.map((route) => route.name)).toEqual(['Blank', 'Root'])
    expect(routes[0]?.children?.[0]?.path).toBe('demo')
  })

  it('子节点保持嵌套，路由名与菜单名一致', () => {
    const routes = toRoutes(menus)
    const examples = routes[0]?.children?.find((route) => route.name === 'Examples')

    expect(examples?.path).toBe('/examples')
    expect(examples?.children?.map((route) => [route.path, route.name])).toEqual([
      ['users', 'ExamplesUsers'],
      ['secret', 'ExamplesSecret'],
    ])
  })

  it('页面组件懒加载后会被包成与路由同名的组件，供 keep-alive 匹配', async () => {
    const routes = toRoutes(menus)
    const dashboard = routes[0]?.children?.[0]

    expect(typeof dashboard?.component).toBe('function')

    // 路由组件是联合类型（同步组件 / 懒加载函数），这里只关心它能不能像懒加载函数一样被调用
    const loader = dashboard?.component as unknown as (() => Promise<{ name?: string }>) | undefined
    if (typeof loader !== 'function') throw new Error('页面路由应该使用懒加载函数')

    const component = await loader()
    expect(component.name).toBe('Dashboard')
  })

  it('component 找不到对应页面时使用占位组件，而不是让路由注册失败', () => {
    const routes = toRoutes([{ path: '/ghost', name: 'Ghost', component: 'not/exist' }])

    expect(routes[0]?.children?.[0]?.component).toMatchObject({ name: 'MissingView' })
  })
})

describe('registerDynamicRoutes', () => {
  let router: Router

  beforeEach(() => {
    router = createRouterInstance()
  })

  it('注册后可以解析到动态路由，移除后不行', async () => {
    expect(router.hasRoute('ExamplesUsers')).toBe(false)

    registerDynamicRoutes(router, toRoutes(menus))
    expect(router.hasRoute('ExamplesUsers')).toBe(true)
    expect(router.hasRoute('Dashboard')).toBe(true)
    expect((await router.resolve('/examples/users')).name).toBe('ExamplesUsers')

    removeDynamicRoutes()
    expect(router.hasRoute('ExamplesUsers')).toBe(false)
    expect(router.hasRoute('Dashboard')).toBe(false)
  })

  it('重复注册会先移除上一次的路由', () => {
    registerDynamicRoutes(router, toRoutes(menus))
    registerDynamicRoutes(router, toRoutes(menus))

    expect(router.resolve('/examples/users').matched.map((record) => record.name)).toEqual([
      'Root',
      'Examples',
      'ExamplesUsers',
    ])
  })
})
