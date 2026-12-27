import axios from 'axios'
import type { AxiosAdapter, AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios'
import type { ApiResponse } from '@/types/api'
import { getRefreshToken, getToken, saveTokens } from './auth'
import { getFilename, saveBlob } from './download'

declare module 'axios' {
  export interface AxiosRequestConfig {
    /** 本项目扩展的请求选项 */
    requestOptions?: RequestOptions
    /** @internal 登录失效后已经被重放过。用来保证同一个请求最多重放一次，避免无限刷新 */
    _retried?: boolean
  }
}

/** 本项目扩展的请求选项 */
export interface RequestOptions {
  /** 不弹出错误提示，交给调用方自己处理 */
  silent?: boolean
  /** 不携带 token：登录、刷新 token 这类接口用 */
  skipAuth?: boolean
  /** 不拆包，原样返回响应体。用于不走统一响应结构的接口 */
  raw?: boolean
}

/** 需要由应用注入的回调 */
export interface RequestHooks {
  /** 用 refreshToken 换一对新的 token */
  refreshToken: (refreshToken: string) => Promise<{ accessToken: string; refreshToken: string }>
  /** 登录失效：清空会话并跳转登录页 */
  onUnauthorized: () => void
  /** 统一错误提示 */
  onError: (message: string) => void
}

export interface CreateRequestOptions {
  baseURL: string
  timeout?: number
  /** 自定义 adapter。测试时用它模拟服务端响应 */
  adapter?: AxiosAdapter
  /** 业务成功码 */
  successCode?: number
  /** 表示登录失效的业务码 */
  unauthorizedCodes?: number[]
  hooks: RequestHooks
}

/** 对外的请求方法。返回值已经是拆包后的 data */
export interface HttpClient {
  get<T>(url: string, config?: AxiosRequestConfig): Promise<T>
  delete<T>(url: string, config?: AxiosRequestConfig): Promise<T>
  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  /** 上传文件 */
  upload<T>(url: string, data: FormData, config?: AxiosRequestConfig): Promise<T>
  /** 下载文件并触发浏览器保存。fileName 不传时从响应头或地址里推断 */
  download(url: string, fileName?: string, config?: AxiosRequestConfig): Promise<void>
}

/** 接口错误。message 可以直接展示给用户 */
export class ApiError extends Error {
  /** 业务码，即响应体里的 code */
  code?: number
  /** HTTP 状态码 */
  status?: number

  constructor(message: string, detail: { code?: number; status?: number } = {}) {
    super(message)
    this.name = 'ApiError'
    this.code = detail.code
    this.status = detail.status
  }
}

const statusMessages: Record<number, string> = {
  400: '请求参数错误',
  401: '登录已失效，请重新登录',
  403: '没有权限访问',
  404: '请求的资源不存在',
  405: '请求方法不允许',
  408: '请求超时，请稍后重试',
  429: '请求过于频繁，请稍后重试',
  500: '服务器内部错误',
  502: '网关错误',
  503: '服务暂不可用',
  504: '网关超时',
}

interface UnauthorizedDetail {
  code?: number
  status?: number
  message: string
}

/** 从错误响应里提取可展示的提示：兼容统一结构 message 与 FastAPI 的 detail */
function extractMessage(data: unknown, status: number): string {
  if (typeof data === 'object' && data !== null) {
    const record = data as { message?: unknown; detail?: unknown }
    if (typeof record.message === 'string' && record.message) return record.message
    if (typeof record.detail === 'string' && record.detail) return record.detail
  }
  return statusMessages[status] || `请求失败（${status}）`
}

/** 响应拦截器会把 data 拆包后直接返回，所以对 axios 的类型做一次断言 */
type ResponseHandler = (response: AxiosResponse) => AxiosResponse | Promise<AxiosResponse>

function isApiResponse(value: unknown): value is ApiResponse {
  if (typeof value !== 'object' || value === null) return false
  return 'code' in value && typeof (value as ApiResponse).code === 'number'
}

/**
 * 创建一个带鉴权、错误处理和 token 刷新的请求实例。
 * 不依赖 router 和 store，需要用到它们的行为通过 hooks 注入。
 */
export function createRequest(options: CreateRequestOptions): HttpClient {
  const {
    baseURL,
    timeout = 15_000,
    adapter,
    successCode = 0,
    unauthorizedCodes = [401],
    hooks,
  } = options
  const instance = axios.create({ baseURL, timeout, adapter })

  /** 同一时刻只发起一次刷新，并发失效的请求等待同一个 Promise */
  let refreshing: Promise<void> | null = null

  instance.interceptors.request.use((config) => {
    const token = getToken()
    if (token && !config.requestOptions?.skipAuth) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  })

  function notifyError(message: string, config?: AxiosRequestConfig) {
    if (!config?.requestOptions?.silent) hooks.onError(message)
  }

  function refreshTokens(): Promise<void> {
    if (!refreshing) {
      const refreshToken = getRefreshToken()
      const task = refreshToken
        ? hooks
            .refreshToken(refreshToken)
            .then((tokens) => saveTokens(tokens.accessToken, tokens.refreshToken))
        : Promise.reject(new ApiError('登录已失效，请重新登录', { status: 401 }))
      refreshing = task.finally(() => {
        refreshing = null
      })
    }
    return refreshing
  }

  /** 登录失效：能刷新就刷新后重放一次请求，否则登出 */
  function handleUnauthorized(
    config: AxiosRequestConfig | undefined,
    detail: UnauthorizedDetail,
  ): Promise<unknown> {
    const canRefresh =
      !!config && !config._retried && !config.requestOptions?.skipAuth && getRefreshToken() !== ''

    if (!canRefresh) {
      // 本地还有凭证才需要登出。登录接口返回 401 只是账号密码错误，照常提示即可
      if (getToken() || getRefreshToken()) hooks.onUnauthorized()
      const message = config?.requestOptions?.skipAuth ? detail.message : '登录已失效，请重新登录'
      notifyError(message, config)
      return Promise.reject(new ApiError(message, detail))
    }

    let refreshed = false
    return refreshTokens()
      .then(() => {
        refreshed = true
        // 重放时 axios 会合并出一个新的配置对象，所以"已重放"的标记要作为配置本身传过去
        return instance.request({ ...config, _retried: true })
      })
      .catch((error: unknown) => {
        // 重放的请求失败由它自己负责提示
        if (refreshed) return Promise.reject(error)

        if (
          error instanceof ApiError &&
          (error.status === 401 || unauthorizedCodes.includes(error.code ?? -1))
        ) {
          hooks.onUnauthorized()
          const message = '登录已失效，请重新登录'
          notifyError(message, config)
          return Promise.reject(new ApiError(message, { status: 401 }))
        }
        // 网络或服务端问题：不是凭证失效，保留登录状态
        notifyError(error instanceof ApiError ? error.message : '请求失败，请稍后重试', config)
        return Promise.reject(error)
      })
  }

  function unwrap(response: AxiosResponse): unknown {
    // 文件流不拆包，交给 download() 处理
    if (response.config.responseType === 'blob' || response.config.responseType === 'arraybuffer') {
      return response
    }

    const body: unknown = response.data
    const config: AxiosRequestConfig = response.config

    // 声明了 raw 的接口不对结构做假设
    if (config.requestOptions?.raw) return body

    // 拿到的不是统一响应结构时直接报错。常见原因是接口地址写错、代理没配，
    // 或者开发服务器把请求兜底成了 index.html。放行的话错误会在很远的地方才暴露
    if (!isApiResponse(body)) {
      const message = '接口返回格式异常，请检查请求地址或代理配置'
      console.error(`[request] ${config.url} 没有返回统一响应结构:`, body)
      notifyError(message, config)
      return Promise.reject(new ApiError(message, { status: response.status }))
    }
    if (body.code === successCode) return body.data

    if (unauthorizedCodes.includes(body.code)) {
      return handleUnauthorized(config, {
        code: body.code,
        status: response.status,
        message: body.message,
      })
    }
    const message = body.message || '请求失败'
    notifyError(message, config)
    return Promise.reject(new ApiError(message, { code: body.code, status: response.status }))
  }

  function handleError(error: AxiosError): Promise<unknown> {
    // 调用方主动取消的请求不算错误
    if (axios.isCancel(error)) return Promise.reject(error)

    const config = error.config
    if (error.response) {
      const { status, data } = error.response
      const body = isApiResponse(data) ? data : undefined

      if (status === 401) {
        const message = extractMessage(data, 401)
        return handleUnauthorized(config, { code: body?.code, status, message })
      }

      const message = extractMessage(data, status)
      notifyError(message, config)
      return Promise.reject(new ApiError(message, { code: body?.code, status }))
    }

    const message =
      error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
        ? '请求超时，请稍后重试'
        : '网络异常，请检查网络连接'
    notifyError(message, config)
    return Promise.reject(new ApiError(message))
  }

  instance.interceptors.response.use(
    unwrap as ResponseHandler,
    handleError as (error: unknown) => Promise<AxiosResponse>,
  )

  /** 拦截器已经把 data 拆出来作为 resolve 的值，所以这里把返回类型断言成 T */
  const request = <T>(config: AxiosRequestConfig) => instance.request<T>(config) as Promise<T>

  return {
    get: <T>(url: string, config?: AxiosRequestConfig) =>
      request<T>({ ...config, url, method: 'get' }),
    delete: <T>(url: string, config?: AxiosRequestConfig) =>
      request<T>({ ...config, url, method: 'delete' }),
    post: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
      request<T>({ ...config, url, data, method: 'post' }),
    put: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
      request<T>({ ...config, url, data, method: 'put' }),
    patch: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
      request<T>({ ...config, url, data, method: 'patch' }),
    upload: <T>(url: string, data: FormData, config?: AxiosRequestConfig) =>
      request<T>({ ...config, url, data, method: 'post' }),

    async download(url, fileName, config) {
      const response = await instance.get<Blob>(url, { ...config, responseType: 'blob' })
      const blob = response.data

      // 业务失败时后端也可能返回 200 + JSON
      if (blob.type.includes('json')) {
        let message = '下载失败'
        let code: number | undefined
        try {
          const body = JSON.parse(await blob.text()) as ApiResponse
          message = body.message || message
          code = body.code
        } catch {
          // 响应体不是合法 JSON，使用兜底提示，避免抛原生异常绕过 ApiError
        }
        notifyError(message, config)
        throw new ApiError(message, { code })
      }

      saveBlob(blob, fileName ?? getFilename(response.headers['content-disposition'], url))
    },
  }
}
