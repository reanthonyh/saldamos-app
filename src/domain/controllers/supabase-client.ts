import type { SupabaseConfig } from '../config/supabase-types'

export class SupabaseError extends Error {
  readonly status: number
  readonly body: string

  constructor(message: string, status: number, body: string) {
    super(message)
    this.name = 'SupabaseError'
    this.status = status
    this.body = body
  }
}

export interface RequestOptions {
  headers?: Record<string, string>
}

export function groupCodeHeaders(groupCode: string): RequestOptions {
  return { headers: { 'x-group-code': groupCode } }
}

export class SupabaseEdgeFunctionClient {
  private readonly baseUrl: string
  private readonly headers: HeadersInit

  constructor(config: SupabaseConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '')
    this.headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.anonKey}`,
      apikey: config.anonKey,
    }
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${path}`
    const method = init.method ?? 'GET'
    console.log(`[Supabase] ${method} ${url}`)

    const response = await fetch(url, {
      ...init,
      headers: { ...this.headers, ...init.headers },
    })

    console.log(`[Supabase] ${method} ${path} -> ${response.status} ${response.statusText}`)

    if (!response.ok) {
      const body = (await response.text().catch(() => '')) ?? ''
      console.error(`[Supabase] ${method} ${path} ERROR ${response.status}: ${body}`)
      throw new SupabaseError(
        `Edge Function ${path} failed with status ${response.status}`,
        response.status,
        body,
      )
    }

    if (response.status === 204) {
      return undefined as T
    }

    const body = await response.text()
    if (!body) {
      return undefined as T
    }

    const contentType = response.headers.get('content-type') ?? ''
    if (contentType.includes('application/json')) {
      return JSON.parse(body) as T
    }
    return body as T
  }

  async get<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { method: 'GET', headers: options?.headers })
  }

  async post<T>(path: string, body: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: options?.headers,
    })
  }

  async patch<T>(path: string, body: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, {
      method: 'PATCH',
      body: JSON.stringify(body),
      headers: options?.headers,
    })
  }

  async delete(path: string, options?: RequestOptions): Promise<void> {
    await this.request<void>(path, { method: 'DELETE', headers: options?.headers })
  }
}
