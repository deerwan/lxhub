/**
 * localStorage 的类型化封装。值以 JSON 存储，读写失败（隐私模式、超出配额）时回退到默认值。
 */
export function createStorage<T>(key: string, defaultValue: T) {
  return {
    get(): T {
      try {
        const raw = localStorage.getItem(key)
        return raw === null ? defaultValue : (JSON.parse(raw) as T)
      } catch {
        // 数据损坏或存储不可用：返回默认值
        return defaultValue
      }
    },
    set(value: T) {
      try {
        localStorage.setItem(key, JSON.stringify(value))
      } catch {
        // 存储不可用时静默失败，不影响页面功能
      }
    },
    remove() {
      localStorage.removeItem(key)
    },
  }
}
