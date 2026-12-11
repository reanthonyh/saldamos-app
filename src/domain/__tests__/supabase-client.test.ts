import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SupabaseEdgeFunctionClient, SupabaseError } from '../controllers/supabase-client'

const ANON_KEY = 'anon-test-key'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('SupabaseEdgeFunctionClient', () => {
  let originalFetch: typeof fetch
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn(async () => jsonResponse({ ok: true })) as unknown as ReturnType<typeof vi.fn>
    originalFetch = globalThis.fetch
    globalThis.fetch = fetchMock as unknown as typeof fetch
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('strips the trailing slash from the base URL', async () => {
    const client = new SupabaseEdgeFunctionClient({ baseUrl: 'https://proj.supabase.co/functions/v1/', anonKey: ANON_KEY })
    await client.get<{ ok: boolean }>('/groups')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url] = fetchMock.mock.calls[0]
    expect(String(url)).toBe('https://proj.supabase.co/functions/v1/groups')
  })

  it('GET sends Authorization, apikey and Content-Type headers and returns parsed JSON', async () => {
    const client = new SupabaseEdgeFunctionClient({ baseUrl: 'https://proj.supabase.co/functions/v1', anonKey: ANON_KEY })
    const data = [{ id: 'g1', name: 'Amigos' }]
    fetchMock.mockResolvedValueOnce(jsonResponse(data))

    const result = await client.get<{ id: string; name: string }[]>('/groups')

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toBe('https://proj.supabase.co/functions/v1/groups')
    expect(init?.method).toBe('GET')
    expect(init?.headers).toMatchObject({
      Authorization: `Bearer ${ANON_KEY}`,
      apikey: ANON_KEY,
      'Content-Type': 'application/json',
    })
    expect(result).toEqual(data)
  })

  it('POST stringifies the body and returns parsed JSON', async () => {
    const client = new SupabaseEdgeFunctionClient({ baseUrl: 'https://proj.supabase.co/functions/v1', anonKey: ANON_KEY })
    const created = { group: { code: 'ABC123', name: 'Amigos', participants: [] } }
    fetchMock.mockResolvedValueOnce(jsonResponse(created, 201))

    const result = await client.post<{ group: { code: string; name: string; participants: string[] } }>('/groups', {
      name: 'Amigos',
      participants: ['u1'],
    })

    const [, init] = fetchMock.mock.calls[0]
    expect(init?.method).toBe('POST')
    expect(init?.body).toBe(JSON.stringify({ name: 'Amigos', participants: ['u1'] }))
    expect(result).toEqual(created)
  })

  it('returns undefined on a 2xx response with an empty body', async () => {
    const client = new SupabaseEdgeFunctionClient({ baseUrl: 'https://proj.supabase.co/functions/v1', anonKey: ANON_KEY })
    // 201 Created with JSON content-type but no payload: response.json() would
    // throw on the empty body before this fix.
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 201, headers: { 'content-type': 'application/json' } }))

    const result = await client.post<{ group: { code: string } }>('/groups', { name: 'Amigos', participants: ['u1'] })

    expect(result).toBeUndefined()
  })

  it('DELETE returns void on 204', async () => {
    const client = new SupabaseEdgeFunctionClient({ baseUrl: 'https://proj.supabase.co/functions/v1', anonKey: ANON_KEY })
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))

    await expect(client.delete('/expenses/e1')).resolves.toBeUndefined()
    expect(fetchMock.mock.calls[0][1]?.method).toBe('DELETE')
  })

  it('merges per-request headers (x-group-code) without dropping the auth headers', async () => {
    const client = new SupabaseEdgeFunctionClient({ baseUrl: 'https://proj.supabase.co/functions/v1', anonKey: ANON_KEY })
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true }))

    await client.get('/balances?groupCode=ABC', { headers: { 'x-group-code': 'ABC' } })

    const [, init] = fetchMock.mock.calls[0]
    expect(init?.headers).toMatchObject({
      Authorization: `Bearer ${ANON_KEY}`,
      apikey: ANON_KEY,
      'Content-Type': 'application/json',
      'x-group-code': 'ABC',
    })
  })

  it('throws SupabaseError with status and body on non-ok responses', async () => {
    const client = new SupabaseEdgeFunctionClient({ baseUrl: 'https://proj.supabase.co/functions/v1', anonKey: ANON_KEY })
    fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'not found' }, 404))

    await expect(client.get('/groups/missing')).rejects.toMatchObject(
      new SupabaseError('Edge Function /groups/missing failed with status 404', 404, JSON.stringify({ error: 'not found' })),
    )
  })
})
