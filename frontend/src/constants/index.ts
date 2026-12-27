/**
 * localStorage 键名。统一放这里，避免各处硬编码对不上。
 * index.html 里的内联脚本也用到了其中的 app。
 */
export const STORAGE_KEYS = {
  accessToken: 'access_token',
  refreshToken: 'refresh_token',
  app: 'app',
} as const
