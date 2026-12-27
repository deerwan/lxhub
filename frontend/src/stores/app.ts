import { computed, onScopeDispose, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { STORAGE_KEYS } from '@/constants'
import { createStorage } from '@/utils/storage'

/** 主题模式：浅色、深色，或跟随系统 */
export type ThemeMode = 'light' | 'dark' | 'auto'

interface StoredAppPreferences {
  sidebarCollapsed?: boolean
  themeMode?: ThemeMode
  /** 旧版本字段，仅用于迁移到 themeMode */
  isDark?: boolean
}

function prefersDark() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  )
}

/** 小屏判断：与顶栏响应式隐藏共用同一个断点，避免多处硬编码 */
const MOBILE_MEDIA_QUERY = '(max-width: 768px)'

function isMobileViewport() {
  return typeof window.matchMedia === 'function' && window.matchMedia(MOBILE_MEDIA_QUERY).matches
}

/** 从存储里推导主题模式，兼容旧版本只存了 isDark 的数据 */
function readThemeMode(saved: StoredAppPreferences): ThemeMode {
  if (saved.themeMode === 'light' || saved.themeMode === 'dark' || saved.themeMode === 'auto') {
    return saved.themeMode
  }
  if (typeof saved.isDark === 'boolean') return saved.isDark ? 'dark' : 'light'
  return 'auto'
}

/** 与业务无关的界面偏好：侧栏折叠、主题模式 */
export const useAppStore = defineStore('app', () => {
  const storage = createStorage<StoredAppPreferences>(STORAGE_KEYS.app, {
    sidebarCollapsed: false,
    themeMode: 'auto',
  })
  const saved = storage.get()

  // 桌面端的侧栏折叠偏好，会写 localStorage。小屏抽屉开合是运行时状态，不污染这个偏好
  const preferredCollapsed = ref(saved.sidebarCollapsed === true)
  const themeMode = ref<ThemeMode>(readThemeMode(saved))
  const systemDark = ref(prefersDark())
  const isMobile = ref(isMobileViewport())
  const sidebarCollapsed = ref(isMobile.value || preferredCollapsed.value)

  /** 实际是否为暗色：跟随系统时取系统偏好，否则由用户选择决定 */
  const isDark = computed(() =>
    themeMode.value === 'auto' ? systemDark.value : themeMode.value === 'dark',
  )

  // isMobile 是运行时界面状态，不写 localStorage：刷新时按当前视口重新判定
  if (typeof window.matchMedia === 'function') {
    const mobileQuery = window.matchMedia(MOBILE_MEDIA_QUERY)
    const handleMobileChange = (event: MediaQueryListEvent) => {
      isMobile.value = event.matches
      // 进入小屏收起侧栏（抽屉默认关闭）；回到桌面恢复用户原偏好
      sidebarCollapsed.value = event.matches || preferredCollapsed.value
    }
    mobileQuery.addEventListener('change', handleMobileChange)

    // 系统主题变化时，仅"自动"模式需要跟着切换
    const colorSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleColorSchemeChange = (event: MediaQueryListEvent) => {
      systemDark.value = event.matches
    }
    colorSchemeQuery.addEventListener('change', handleColorSchemeChange)

    // store 随 effect scope 销毁时解绑，避免 HMR 重跑 setup 累积监听
    onScopeDispose(() => {
      mobileQuery.removeEventListener('change', handleMobileChange)
      colorSchemeQuery.removeEventListener('change', handleColorSchemeChange)
    })
  }

  // 桌面偏好与主题模式写回 localStorage，并同步 html 上的 dark 类。
  // index.html 里的内联脚本在首屏已经按同一个键处理过一次，这里保证运行期切换后保持一致
  watch(
    [preferredCollapsed, themeMode, systemDark],
    ([collapsed, mode, systemIsDark]) => {
      storage.set({ sidebarCollapsed: collapsed, themeMode: mode })
      const dark = mode === 'dark' || (mode === 'auto' && systemIsDark)
      document.documentElement.classList.toggle('dark', dark)
    },
    { immediate: true },
  )

  function toggleSidebar() {
    if (isMobile.value) {
      // 小屏只切换抽屉开合，不改桌面偏好
      sidebarCollapsed.value = !sidebarCollapsed.value
    } else {
      preferredCollapsed.value = !preferredCollapsed.value
      sidebarCollapsed.value = preferredCollapsed.value
    }
  }

  /** 关闭小屏抽屉；桌面端点击菜单不应收起侧栏 */
  function closeSidebar() {
    if (isMobile.value) sidebarCollapsed.value = true
  }

  /** 切换主题模式（设置面板用） */
  function setThemeMode(mode: ThemeMode) {
    themeMode.value = mode
  }

  /** 在明暗两态之间切换（登录页的主题开关用），会退出"自动"模式 */
  function toggleDark() {
    themeMode.value = isDark.value ? 'light' : 'dark'
  }

  return {
    sidebarCollapsed,
    isDark,
    isMobile,
    themeMode,
    toggleSidebar,
    closeSidebar,
    setThemeMode,
    toggleDark,
  }
})
