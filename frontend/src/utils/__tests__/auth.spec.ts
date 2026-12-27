import { beforeEach, describe, expect, it } from 'vitest'

import { STORAGE_KEYS } from '@/constants'

import { clearTokens, getRefreshToken, getToken, saveTokens } from '../auth'
import { createStorage } from '../storage'

describe('createStorage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('以 JSON 存取，保留原始类型', () => {
    const storage = createStorage<{ collapsed: boolean; list: string[] }>('prefs', {
      collapsed: false,
      list: [],
    })

    storage.set({ collapsed: true, list: ['a'] })

    expect(storage.get()).toEqual({ collapsed: true, list: ['a'] })
    expect(localStorage.getItem('prefs')).toBe('{"collapsed":true,"list":["a"]}')
  })

  it('没有存过或数据损坏时返回默认值', () => {
    const storage = createStorage<number>('count', 0)

    expect(storage.get()).toBe(0)

    localStorage.setItem('count', 'not json')
    expect(storage.get()).toBe(0)
  })

  it('remove 之后回到默认值', () => {
    const storage = createStorage<string>('token', '')
    storage.set('abc')
    storage.remove()

    expect(storage.get()).toBe('')
  })
})

describe('token 存取', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('默认是空字符串，即未登录', () => {
    expect(getToken()).toBe('')
    expect(getRefreshToken()).toBe('')
  })

  it('保存与清空双 token', () => {
    saveTokens('access-1', 'refresh-1')

    expect(getToken()).toBe('access-1')
    expect(getRefreshToken()).toBe('refresh-1')

    clearTokens()

    expect(getToken()).toBe('')
    expect(getRefreshToken()).toBe('')
    expect(localStorage.getItem(STORAGE_KEYS.accessToken)).toBeNull()
  })
})
