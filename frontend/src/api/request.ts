import { ElMessage } from 'element-plus'
import { appConfig } from '@/config'
import { createRequest, type RequestHooks } from '@/utils/request'

import type { TokenPair } from './auth'

/**
 * 请求层回调。onUnauthorized 需要 router 和 store，在 main.ts 里注入，避免循环依赖。
 */
export const requestHooks: RequestHooks = {
  refreshToken: (refreshToken) =>
    request.post<TokenPair>(
      '/auth/refresh',
      { refreshToken },
      { requestOptions: { skipAuth: true, silent: true } },
    ),
  onUnauthorized: () => {
    // 由 main.ts 注入
  },
  onError: (message) => {
    // grouping：相同内容的提示合并成一条
    ElMessage({ type: 'error', message, grouping: true })
  },
}

export const request = createRequest({
  baseURL: appConfig.apiBaseUrl,
  timeout: appConfig.requestTimeout,
  hooks: requestHooks,
})
