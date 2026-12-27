import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import { STORAGE_KEYS } from '@/constants'
import { useAppStore } from '../app'

type MediaListener = (event: MediaQueryListEvent) => void

/** 用可控制的 matchMedia 替换全局实现，并记录各媒体查询上注册的监听器 */
function installMatchMedia(systemDark: boolean) {
  const listeners = new Map<string, Set<MediaListener>>()

  const matchMedia = vi.fn<(query: string) => MediaQueryList>((query) => {
    const set = listeners.get(query) ?? new Set<MediaListener>()
    listeners.set(query, set)
    return {
      matches: query.includes('prefers-color-scheme: dark') ? systemDark : false,
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: MediaListener) => set.add(listener),
      removeEventListener: (_type: string, listener: MediaListener) => set.delete(listener),
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    } as unknown as MediaQueryList
  })

  vi.stubGlobal('matchMedia', matchMedia)
  return listeners
}

/** 模拟操作系统主题变化，触发注册过的监听器 */
function emitSystemTheme(listeners: Map<string, Set<MediaListener>>, dark: boolean) {
  listeners.get('(prefers-color-scheme: dark)')?.forEach((listener) => {
    listener({ matches: dark } as MediaQueryListEvent)
  })
}

function savedPreferences() {
  const raw = localStorage.getItem(STORAGE_KEYS.app)
  return raw ? (JSON.parse(raw) as { themeMode?: string; sidebarCollapsed?: boolean }) : {}
}

describe('useAppStore 主题模式', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('dark')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    document.documentElement.classList.remove('dark')
  })

  it('没有存储时默认自动，并跟随系统深色', () => {
    installMatchMedia(true)
    setActivePinia(createPinia())

    const store = useAppStore()

    expect(store.themeMode).toBe('auto')
    expect(store.isDark).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('兼容旧数据：只存了 isDark 时迁移为显式模式', () => {
    localStorage.setItem(STORAGE_KEYS.app, JSON.stringify({ sidebarCollapsed: true, isDark: true }))
    installMatchMedia(false)
    setActivePinia(createPinia())

    const store = useAppStore()

    expect(store.themeMode).toBe('dark')
    expect(store.sidebarCollapsed).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('setThemeMode 切换并持久化，同时更新 dark 类', async () => {
    installMatchMedia(true)
    setActivePinia(createPinia())
    const store = useAppStore()

    store.setThemeMode('light')
    await nextTick()

    expect(store.themeMode).toBe('light')
    expect(store.isDark).toBe(false)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(savedPreferences().themeMode).toBe('light')
  })

  it('自动模式下跟随系统主题的实时变化', async () => {
    const listeners = installMatchMedia(false)
    setActivePinia(createPinia())
    const store = useAppStore()

    expect(store.isDark).toBe(false)

    emitSystemTheme(listeners, true)
    await nextTick()

    expect(store.isDark).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('显式模式下不受系统主题变化影响', async () => {
    const listeners = installMatchMedia(false)
    setActivePinia(createPinia())
    const store = useAppStore()

    store.setThemeMode('light')
    await nextTick()

    emitSystemTheme(listeners, true)
    await nextTick()

    expect(store.themeMode).toBe('light')
    expect(store.isDark).toBe(false)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('toggleDark 在明暗间切换并退出自动模式', () => {
    installMatchMedia(true)
    setActivePinia(createPinia())
    const store = useAppStore()

    expect(store.themeMode).toBe('auto')

    store.toggleDark()
    expect(store.themeMode).toBe('light')

    store.toggleDark()
    expect(store.themeMode).toBe('dark')
  })
})
