import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  getUserInfoApi,
  loginApi,
  logoutApi,
  type LoginPayload,
  type TokenPair,
  type UserInfo,
} from '@/api/auth'
import { clearTokens, getRefreshToken, getToken, saveTokens } from '@/utils/auth'

/** 登录态与用户资料。权限和菜单在 access store */
export const useUserStore = defineStore('user', () => {
  const accessToken = ref(getToken())
  const refreshToken = ref(getRefreshToken())
  const userInfo = ref<UserInfo | null>(null)

  /** 只要有 token 就视为已登录。token 是否有效由接口的 401 和请求层负责 */
  const isLoggedIn = computed(() => accessToken.value !== '')

  async function login(payload: LoginPayload) {
    applyTokens(await loginApi(payload))
  }

  async function fetchUserInfo() {
    userInfo.value = await getUserInfoApi()
    return userInfo.value
  }

  /** 通知后端下线并清空本地登录态 */
  async function logout() {
    try {
      await logoutApi()
    } catch {
      // 后端失败不影响本地退出
    }
    reset()
  }

  function reset() {
    clearTokens()
    accessToken.value = ''
    refreshToken.value = ''
    userInfo.value = null
  }

  function applyTokens(tokens: TokenPair) {
    saveTokens(tokens.accessToken, tokens.refreshToken)
    accessToken.value = tokens.accessToken
    refreshToken.value = tokens.refreshToken
  }

  return { accessToken, refreshToken, userInfo, isLoggedIn, login, fetchUserInfo, logout, reset }
})
