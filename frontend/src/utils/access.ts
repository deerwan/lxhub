/**
 * 拥有通配权限码时视为拥有全部权限
 */
export const ALL_PERMISSION = '*'

/** 需要的码里任一满足即可，拥有通配码则全部通过 */
export function matchAny(required: readonly string[], owned: readonly string[]): boolean {
  if (required.length === 0) return true
  return owned.includes(ALL_PERMISSION) || required.some((item) => owned.includes(item))
}
