import type { ObjectDirective } from 'vue'
import { useAccessStore } from '@/stores/access'
import { matchAny } from '@/utils/access'

export type PermissionValue = string | string[]

/**
 * v-permission：没有权限时直接移除元素。传多个权限码时任一满足即可。
 *
 * ```vue
 * <el-button v-permission="'examples:user:add'">新增</el-button>
 * <el-button v-permission="['examples:user:edit', 'examples:user:add']">编辑</el-button>
 * ```
 *
 * 权限码来自用户信息里的 permissions，拥有 * 表示全部权限。
 */
export const permission: ObjectDirective<HTMLElement, PermissionValue> = {
  mounted(el, binding) {
    const required = Array.isArray(binding.value) ? binding.value : [binding.value]
    if (!matchAny(required, useAccessStore().permissions)) {
      el.parentNode?.removeChild(el)
    }
  },
}

declare module 'vue' {
  export interface GlobalDirectives {
    vPermission: typeof permission
  }
}
