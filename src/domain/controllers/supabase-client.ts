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

    // A 2xx response can legitimately carry no payload (e.g. a 201 Created with an
    // empty body and no content-length header). response.json() throws on empty
    // input, so read the raw text once and short-circuit when there is nothing to
    // parse instead of crashing after a successful request.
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

  async get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'GET' })
  }

  async post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  async delete(path: string): Promise<void> {
    await this.request<void>(path, { method: 'DELETE' })
  }
}
