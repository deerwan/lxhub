import { defineStore } from 'pinia'
import type { SourcesResp } from '@/types'

export interface PrefixItem {
  name?: string
  prefix: string
  hosts?: string[]
}

const PREFIX_ON_KEY = 'lxhub.prefixOn'
const PREFIX_IDX_KEY = 'lxhub.prefixIdx'

function readBool(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

/**
 * 加速前缀：复制 / 导出链接时按需拼接镜像前缀。
 * 持久化键沿用旧前端，用户已有偏好不会丢。
 */
export const usePrefixStore = defineStore('lxhub-prefix', {
  state: () => ({
    prefixes: [] as PrefixItem[],
    enabled: false,
    index: 0,
  }),
  getters: {
    current(state): PrefixItem | null {
      if (!state.enabled || !state.prefixes.length) return null
      return state.prefixes[Math.min(state.index, state.prefixes.length - 1)] ?? null
    },
    hasPrefixes(state): boolean {
      return state.prefixes.length > 0
    },
  },
  actions: {
    setup(list: SourcesResp['mirror_prefixes']): void {
      this.prefixes = (list ?? []).flatMap((p): PrefixItem[] => {
        if (typeof p === 'string') return p ? [{ name: p, prefix: p }] : []
        if (!p || !p.prefix) return []
        const item: PrefixItem = { name: p.name || p.prefix, prefix: p.prefix }
        if (p.hosts) item.hosts = p.hosts
        return [item]
      })
      this.enabled = readBool(PREFIX_ON_KEY)
      let i = 0
      try {
        i = parseInt(localStorage.getItem(PREFIX_IDX_KEY) || '0', 10)
      } catch {
        i = 0
      }
      this.index = Number.isNaN(i) ? 0 : i
      if (this.index >= this.prefixes.length) this.index = 0
    },
    setEnabled(value: boolean): void {
      this.enabled = value
      this.savePrefs()
    },
    setIndex(value: number): void {
      this.index = value
      this.enabled = true
      this.savePrefs()
    },
    savePrefs(): void {
      try {
        localStorage.setItem(PREFIX_ON_KEY, this.enabled ? '1' : '0')
        localStorage.setItem(PREFIX_IDX_KEY, String(this.index))
      } catch {
        return
      }
    },
  },
})
