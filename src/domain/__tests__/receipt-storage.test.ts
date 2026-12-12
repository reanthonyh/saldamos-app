import { describe, expect, it, vi } from 'vitest'
import {
  ReceiptUploadError,
  RECEIPT_MAX_BYTES,
  SupabaseReceiptStorageService,
} from '../receipt-storage'

const config = {
  baseUrl: 'https://example.supabase.co/functions/v1',
  anonKey: 'anon-key',
}

function buildFetchMock() {
  return vi.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
    Promise.resolve(new Response(null, { status: 200 })),
  )
}

describe('SupabaseReceiptStorageService', () => {
  it('uploads a valid image into the settlement-receipts bucket and returns its public URL', async () => {
    const fetchMock = buildFetchMock()
    const service = new SupabaseReceiptStorageService(config, fetchMock)
    const file = new File(['receipt'], 'ticket.png', { type: 'image/png' })

    const publicUrl = await service.uploadReceipt(file, ' GRP 1 ')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [uploadUrl, init] = fetchMock.mock.calls[0]
    expect(String(uploadUrl)).toMatch(
      /^https:\/\/example\.supabase\.co\/storage\/v1\/object\/settlement-receipts\/GRP-1\/[0-9a-f-]{36}\.png$/,
    )
    expect(init?.method).toBe('POST')
    expect(init?.body).toBe(file)
    const headers = new Headers(init?.headers)
    expect(headers.get('Content-Type')).toBe('image/png')
    expect(headers.get('apikey')).toBe('anon-key')
    expect(publicUrl).toMatch(
      /^https:\/\/example\.supabase\.co\/storage\/v1\/object\/public\/settlement-receipts\/GRP-1\/[0-9a-f-]{36}\.png$/,
    )
  })

  it('rejects an invalid MIME type before uploading', async () => {
    const fetchMock = buildFetchMock()
    const service = new SupabaseReceiptStorageService(config, fetchMock)
    const file = new File(['receipt'], 'ticket.gif', { type: 'image/gif' })

    const error = await service.uploadReceipt(file, 'GRP1').catch((cause: unknown) => cause)

    expect(error).toBeInstanceOf(ReceiptUploadError)
    expect((error as ReceiptUploadError).code).toBe('INVALID_MIME_TYPE')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects a file bigger than 5 MB before uploading', async () => {
    const fetchMock = buildFetchMock()
    const service = new SupabaseReceiptStorageService(config, fetchMock)
    const file = new File(
      [new Uint8Array(RECEIPT_MAX_BYTES + 1)],
      'ticket.jpg',
      { type: 'image/jpeg' },
    )

    const error = await service.uploadReceipt(file, 'GRP1').catch((cause: unknown) => cause)

    expect(error).toBeInstanceOf(ReceiptUploadError)
    expect((error as ReceiptUploadError).code).toBe('INVALID_SIZE')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects an empty group code before uploading', async () => {
    const fetchMock = buildFetchMock()
    const service = new SupabaseReceiptStorageService(config, fetchMock)
    const file = new File(['receipt'], 'ticket.webp', { type: 'image/webp' })

    const error = await service.uploadReceipt(file, '   ').catch((cause: unknown) => cause)

    expect(error).toBeInstanceOf(ReceiptUploadError)
    expect((error as ReceiptUploadError).code).toBe('INVALID_GROUP_CODE')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('wraps a Supabase Storage error in a typed ReceiptUploadError', async () => {
    const fetchMock = buildFetchMock()
    fetchMock.mockResolvedValue(
      new Response('bucket unavailable', { status: 503 }),
    )
    const service = new SupabaseReceiptStorageService(config, fetchMock)
    const file = new File(['receipt'], 'ticket.png', { type: 'image/png' })

    const error = await service.uploadReceipt(file, 'GRP1').catch((cause: unknown) => cause)

    expect(error).toBeInstanceOf(ReceiptUploadError)
    expect((error as ReceiptUploadError).code).toBe('UPLOAD_FAILED')
    expect((error as Error).message).toContain('bucket unavailable')
  })
})
