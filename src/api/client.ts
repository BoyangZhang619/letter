/**
 * 轻量 fetch 封装（预留 Cloudflare Workers API 基座）。
 * 统一 JSON 编解码、超时/网络错误与中文错误文案。
 */

export class ApiError extends Error {
  /** HTTP 状态码；0 表示请求没有到达服务端（网络 / 代理错误） */
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/** TODO(worker): 联调时按部署方式调整：同源 /api、Pages Functions 或 Worker 自定义域 */
const API_BASE = '/api'

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options
  const url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`

  let response: Response
  try {
    response = await fetch(url, {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error
    throw new ApiError(0, 'network_error', '网络似乎断开了，请稍后再试。')
  }

  if (!response.ok) {
    let code = 'request_failed'
    let message = `请求失败（${response.status}）`
    try {
      const data = (await response.json()) as { error?: string; message?: string }
      if (data.error) code = data.error
      if (data.message) message = data.message
    } catch {
      // 响应不是 JSON，保留默认错误信息
    }
    throw new ApiError(response.status, code, message)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}
