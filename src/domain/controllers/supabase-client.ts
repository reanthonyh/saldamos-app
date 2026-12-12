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

/**
 * Header contract shared by the Edge Functions that touch group data: every
 * expense write and every read scoped to a group must identify the group in
 * `x-group-code`. Centralised here so no screen has to remember it.
 */
export function groupCodeHeaders(groupCode: string): RequestOptions {
  return { headers: { 'x-group-code': groupCode } }
}

export class SupabaseEdgeFunctionClient {
  private readonly baseUrl: string
  private readonly anonKey: string
  private readonly headers: HeadersInit

  constructor(config: SupabaseConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '')
    this.anonKey = config.anonKey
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

  /**
   * Uploads a file directly to a Supabase Storage bucket through the Storage
   * REST API and resolves to its public URL. The settlements Edge Function
   * only accepts that URL (`imageUrl`); it cannot receive file bytes. The
   * project origin is derived from the Edge Functions base URL, which lives
   * on the same host (`https://<ref>.supabase.co/functions/v1`).
   */
  async uploadObject(bucket: string, objectPath: string, file: File): Promise<string> {
    const origin = new URL(this.baseUrl).origin
    const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/')
    const url = `${origin}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`
    console.log(`[Supabase] POST storage/${bucket}/${objectPath}`)

    const response = await fetch(url, {
      method: 'POST',
      body: file,
      headers: {
        Authorization: `Bearer ${this.anonKey}`,
        apikey: this.anonKey,
        'Content-Type': file.type || 'application/octet-stream',
        'x-upsert': 'false',
      },
    })

    console.log(`[Supabase] POST storage/${bucket}/${objectPath} -> ${response.status} ${response.statusText}`)

    if (!response.ok) {
      const body = (await response.text().catch(() => '')) ?? ''
      console.error(`[Supabase] POST storage/${bucket}/${objectPath} ERROR ${response.status}: ${body}`)
      throw new SupabaseError(
        `Storage upload ${bucket}/${objectPath} failed with status ${response.status}`,
        response.status,
        body,
      )
    }

    return `${origin}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`
  }

  async delete(path: string, options?: RequestOptions): Promise<void> {
    await this.request<void>(path, { method: 'DELETE', headers: options?.headers })
  }
}
