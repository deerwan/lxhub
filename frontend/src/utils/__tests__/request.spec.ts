import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearTokens, getRefreshToken, getToken, saveTokens } from '../auth'
import { ApiError, createRequest, type RequestHooks } from '../request'

interface Reply {
  status?: number
  data?: unknown
  error?: 'network' | 'timeout'
}

type Responder = (config: InternalAxiosRequestConfig, attempt: number) => Reply

/**
 * 模拟服务端：responder 按"同一个地址的第几次请求"给出应答，calls 记录每个请求的完整配置。
 * 这样不需要真实网络和拦截器，就能精确控制 401 → 刷新 → 重放 这种多步过程。
 */
function fakeServer(responder: Responder) {
  const attempts = new Map<string, number>()
  const calls: InternalAxiosRequestConfig[] = []

  const adapter: AxiosAdapter = (config) => {
    calls.push(config)
    const key = `${config.method} ${config.url}`
    const attempt = (attempts.get(key) ?? 0) + 1
    attempts.set(key, attempt)

    const { status = 200, data, error } = responder(config, attempt)
    if (error) {
      return Promise.reject(
        new AxiosError(error, error === 'timeout' ? 'ECONNABORTED' : 'ERR_NETWORK', config),
      )
    }
    const response = { data, status, statusText: '', headers: {}, config }
    return status >= 400
      ? Promise.reject(
          new AxiosError(
            `Request failed with status code ${status}`,
            String(status),
            config,
            {},
            response,
          ),
        )
      : Promise.resolve(response)
  }

  return { adapter, calls }
}

function envelope(data: unknown, code = 0, message = 'ok') {
  return { code, message, data }
}

function setup(responder: Responder, overrides: Partial<RequestHooks> = {}) {
  const hooks: RequestHooks = {
    refreshToken: vi.fn<RequestHooks['refreshToken']>(async () => ({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
    })),
    onUnauthorized: vi.fn<RequestHooks['onUnauthorized']>(),
    onError: vi.fn<RequestHooks['onError']>(),
    ...overrides,
  }
  const server = fakeServer(responder)
  const client = createRequest({ baseURL: '/api', hooks, adapter: server.adapter })
  return { client, hooks, server }
}

describe('createRequest', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  describe('携带凭证', () => {
    it('有 token 时带上 Authorization', async () => {
      saveTokens('access-1', 'refresh-1')
      const { client, server } = setup(() => ({ data: envelope(null) }))

      await client.get('/users')

      expect(server.calls[0]?.headers.Authorization).toBe('Bearer access-1')
    })

    it('skipAuth 的请求不带 token', async () => {
      saveTokens('access-1', 'refresh-1')
      const { client, server } = setup(() => ({ data: envelope(null) }))

      await client.post('/auth/login', {}, { requestOptions: { skipAuth: true } })

      expect(server.calls[0]?.headers.Authorization).toBeUndefined()
    })
  })

  describe('拆包', () => {
    it('成功时直接返回 data', async () => {
      const { client } = setup(() => ({ data: envelope({ id: 1 }) }))

      await expect(client.get<{ id: number }>('/me')).resolves.toEqual({ id: 1 })
    })

    it('声明 raw 时原样返回响应体', async () => {
      const { client } = setup(() => ({ data: { foo: 'bar' } }))

      await expect(client.get('/third-party', { requestOptions: { raw: true } })).resolves.toEqual({
        foo: 'bar',
      })
    })

    it('拿到的不是统一响应结构时按错误处理，不让脏数据流到业务代码', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      const { client, hooks } = setup(() => ({ data: '<!doctype html><html></html>' }))

      const request = client.get('/users')

      await expect(request).rejects.toBeInstanceOf(ApiError)
      await expect(request).rejects.toMatchObject({
        message: '接口返回格式异常，请检查请求地址或代理配置',
      })
      expect(hooks.onError).toHaveBeenCalledWith('接口返回格式异常，请检查请求地址或代理配置')
      errorSpy.mockRestore()
    })
  })

  describe('业务错误', () => {
    it('业务码不是成功码时提示 message 并拒绝', async () => {
      const { client, hooks } = setup(() => ({ data: envelope(null, 1002, '用户名已存在') }))

      const request = client.post('/users', {})

      await expect(request).rejects.toMatchObject({
        name: 'ApiError',
        code: 1002,
        message: '用户名已存在',
      })
      expect(hooks.onError).toHaveBeenCalledWith('用户名已存在')
    })

    it('silent 时不弹提示', async () => {
      const { client, hooks } = setup(() => ({ data: envelope(null, 1002, '用户名已存在') }))

      await expect(
        client.post('/users', {}, { requestOptions: { silent: true } }),
      ).rejects.toBeInstanceOf(ApiError)
      expect(hooks.onError).not.toHaveBeenCalled()
    })
  })

  describe('HTTP 与网络错误', () => {
    it.each([
      [403, '没有权限访问'],
      [404, '请求的资源不存在'],
      [500, '服务器内部错误'],
      [503, '服务暂不可用'],
    ] as const)('%i 映射成统一文案', async (status, message) => {
      const { client, hooks } = setup(() => ({ status, data: 'oops' }))

      const request = client.get('/x')

      await expect(request).rejects.toMatchObject({ message, status })
      expect(hooks.onError).toHaveBeenCalledWith(message)
    })

    it('后端在错误响应里带了 message 时优先使用', async () => {
      const { client, hooks } = setup(() => ({
        status: 400,
        data: envelope(null, 1000, '参数不合法'),
      }))

      await expect(client.get('/x')).rejects.toMatchObject({
        message: '参数不合法',
        code: 1000,
        status: 400,
      })
      expect(hooks.onError).toHaveBeenCalledWith('参数不合法')
    })

    it('网络异常', async () => {
      const { client, hooks } = setup(() => ({ error: 'network' }))

      await expect(client.get('/x')).rejects.toMatchObject({ message: '网络异常，请检查网络连接' })
      expect(hooks.onError).toHaveBeenCalledWith('网络异常，请检查网络连接')
    })

    it('超时', async () => {
      const { client } = setup(() => ({ error: 'timeout' }))

      await expect(client.get('/x')).rejects.toMatchObject({ message: '请求超时，请稍后重试' })
    })
  })

  describe('登录失效', () => {
    it('HTTP 401 时刷新 token 并用新 token 重放原请求', async () => {
      saveTokens('expired', 'refresh-1')
      const { client, hooks, server } = setup((_config, attempt) =>
        attempt === 1
          ? { status: 401, data: envelope(null, 401, '未登录') }
          : { data: envelope({ id: 1 }) },
      )

      await expect(client.get('/me')).resolves.toEqual({ id: 1 })

      expect(hooks.refreshToken).toHaveBeenCalledWith('refresh-1')
      expect(hooks.onUnauthorized).not.toHaveBeenCalled()
      expect(hooks.onError).not.toHaveBeenCalled()
      expect(getToken()).toBe('new-access')
      expect(getRefreshToken()).toBe('new-refresh')
      expect(server.calls.map((call) => call.headers.Authorization)).toEqual([
        'Bearer expired',
        'Bearer new-access',
      ])
    })

    it('业务码表示登录失效时同样走刷新', async () => {
      saveTokens('expired', 'refresh-1')
      const { client, hooks } = setup((_config, attempt) =>
        attempt === 1 ? { data: envelope(null, 401, '登录已过期') } : { data: envelope('ok') },
      )

      await expect(client.get('/me')).resolves.toBe('ok')
      expect(hooks.refreshToken).toHaveBeenCalledTimes(1)
    })

    it('并发失效的多个请求只刷新一次', async () => {
      saveTokens('expired', 'refresh-1')
      const { client, hooks, server } = setup((_config, attempt) =>
        attempt === 1 ? { status: 401, data: null } : { data: envelope('ok') },
      )

      const results = await Promise.all([client.get('/a'), client.get('/b'), client.get('/c')])

      expect(results).toEqual(['ok', 'ok', 'ok'])
      expect(hooks.refreshToken).toHaveBeenCalledTimes(1)
      expect(server.calls).toHaveLength(6)
    })

    it('刷新失败时登出并提示', async () => {
      saveTokens('expired', 'expired-refresh')
      const { client, hooks } = setup(() => ({ status: 401, data: null }), {
        refreshToken: vi.fn<RequestHooks['refreshToken']>(async () => {
          throw new ApiError('登录已失效', { status: 401 })
        }),
      })

      const request = client.get('/me')

      await expect(request).rejects.toMatchObject({ message: '登录已失效，请重新登录' })
      expect(hooks.onUnauthorized).toHaveBeenCalled()
      expect(hooks.onError).toHaveBeenCalledTimes(1)
      expect(hooks.onError).toHaveBeenCalledWith('登录已失效，请重新登录')
    })

    it('刷新时遇到网络错误不算登录失效，保留登录状态', async () => {
      saveTokens('expired', 'refresh-1')
      const { client, hooks } = setup(() => ({ status: 401, data: null }), {
        refreshToken: vi.fn<RequestHooks['refreshToken']>(async () => {
          throw new ApiError('网络异常，请检查网络连接')
        }),
      })

      await expect(client.get('/me')).rejects.toMatchObject({ message: '网络异常，请检查网络连接' })
      expect(hooks.onUnauthorized).not.toHaveBeenCalled()
    })

    it('本地没有 refreshToken 时直接登出，不发起刷新', async () => {
      saveTokens('expired', '')
      const { client, hooks } = setup(() => ({ status: 401, data: null }))

      await expect(client.get('/me')).rejects.toBeInstanceOf(ApiError)
      expect(hooks.refreshToken).not.toHaveBeenCalled()
      expect(hooks.onUnauthorized).toHaveBeenCalled()
    })

    it('重放后仍然 401 就登出，不会无限刷新', async () => {
      saveTokens('expired', 'refresh-1')
      const { client, hooks, server } = setup(() => ({ status: 401, data: null }))

      await expect(client.get('/me')).rejects.toMatchObject({ message: '登录已失效，请重新登录' })

      expect(hooks.refreshToken).toHaveBeenCalledTimes(1)
      expect(hooks.onUnauthorized).toHaveBeenCalled()
      expect(server.calls).toHaveLength(2)
    })

    it('登录接口返回 401 只是账号密码错误，不会触发登出', async () => {
      const { client, hooks } = setup(() => ({
        status: 401,
        data: envelope(null, 401, '用户名或密码错误'),
      }))

      const request = client.post(
        '/auth/login',
        { username: 'a', password: 'b' },
        { requestOptions: { skipAuth: true } },
      )

      await expect(request).rejects.toMatchObject({ message: '用户名或密码错误', status: 401 })
      expect(hooks.onUnauthorized).not.toHaveBeenCalled()
      expect(hooks.refreshToken).not.toHaveBeenCalled()
    })

    it('已登录状态下 skipAuth 的请求遇到 401 会登出', async () => {
      saveTokens('access-1', 'refresh-1')
      const { client, hooks } = setup(() => ({ status: 401, data: null }))

      await expect(
        client.post('/x', {}, { requestOptions: { skipAuth: true } }),
      ).rejects.toBeInstanceOf(ApiError)
      expect(hooks.refreshToken).not.toHaveBeenCalled()
      expect(hooks.onUnauthorized).toHaveBeenCalled()
    })
  })

  it('登出后清空的凭证不会被带回请求', async () => {
    saveTokens('access-1', 'refresh-1')
    clearTokens()
    const { client, server } = setup(() => ({ data: envelope(null) }))

    await client.get('/public')

    expect(getToken()).toBe('')
    expect(server.calls[0]?.headers.Authorization).toBeUndefined()
  })
})
