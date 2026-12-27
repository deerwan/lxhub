import type { AdminConfigResp } from '@/types'
import type { MenuRoute } from '@/types/menu'
import { request } from './request'

export interface TokenPair {
  accessToken: string
  refreshToken: string
}

export interface LoginPayload {
  username: string
  password: string
}

export interface UserInfo {
  id: string
  username: string
  nickname: string
  avatar: string
  /** 角色 */
  roles: string[]
  /** 权限码，拥有 * 表示全部权限 */
  permissions: string[]
}

interface AdminLoginResult {
  token: string
  expires_in: number
}

export interface SetConfigResult {
  ok: boolean
  applied: string[]
}

/** 登录：lxhub 后端返回单 token，这里映射成模板约定的双 token 结构（无 refresh token） */
export function loginApi(payload: LoginPayload): Promise<TokenPair> {
  return request
    .post<AdminLoginResult>('/admin/login', payload, {
      requestOptions: { skipAuth: true, raw: true },
    })
    .then((res) => ({ accessToken: res.token, refreshToken: '' }))
}

export function logoutApi(): Promise<null> {
  return request
    .post<{ ok: boolean }>('/admin/logout', undefined, {
      requestOptions: { raw: true, silent: true },
    })
    .then(() => null)
}

/** 当前登录的管理员：用户名来自后端 /admin/me（随 LXH_ADMIN_USER 配置变化），权限固定为全部权限 */
export async function getUserInfoApi(): Promise<UserInfo> {
  const me = await request.get<{ username: string }>('/admin/me', {
    requestOptions: { raw: true, silent: true },
  })
  const username = me.username || 'admin'
  return {
    id: 'admin',
    username,
    nickname: username,
    avatar: '',
    roles: ['admin'],
    permissions: ['*'],
  }
}

/** 后端模式才使用的菜单接口；lxhub 使用 VITE_MENU_SOURCE=frontend，不会调用 */
export function getMenusApi(): Promise<MenuRoute[]> {
  return request.get<MenuRoute[]>('/auth/menus', { requestOptions: { raw: true } })
}

export function getAdminConfig(): Promise<AdminConfigResp> {
  return request.get<AdminConfigResp>('/admin/config', { requestOptions: { raw: true } })
}

export function setAdminConfig(body: Record<string, unknown>): Promise<SetConfigResult> {
  return request.post<SetConfigResult>('/admin/config', body, { requestOptions: { raw: true } })
}
