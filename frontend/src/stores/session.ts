import type { Router } from 'vue-router'
import { appConfig } from '@/config'
import { useAccessStore } from './access'
import { useUserStore } from './user'

/** 清空本地会话：token、用户信息、权限菜单和动态路由。可以重复调用 */
export function resetSession() {
  useUserStore().reset()
  useAccessStore().reset()
}

/** 退出登录并回到登录页 */
export async function logout(router: Router) {
  await useUserStore().logout()
  useAccessStore().reset()
  await router.replace({ name: appConfig.loginRouteName })
}
