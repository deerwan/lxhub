import { STORAGE_KEYS } from '@/constants'
import { createStorage } from './storage'

const accessTokenStorage = createStorage<string>(STORAGE_KEYS.accessToken, '')
const refreshTokenStorage = createStorage<string>(STORAGE_KEYS.refreshToken, '')

/**
 * 登录凭证的存取。默认放在 localStorage，想改成 sessionStorage 只需改这里。
 */
export function getToken(): string {
  return accessTokenStorage.get()
}

export function getRefreshToken(): string {
  return refreshTokenStorage.get()
}

export function saveTokens(accessToken: string, refreshToken: string) {
  accessTokenStorage.set(accessToken)
  refreshTokenStorage.set(refreshToken)
}

export function clearTokens() {
  accessTokenStorage.remove()
  refreshTokenStorage.remove()
}
