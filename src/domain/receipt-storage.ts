import type { SupabaseConfig } from './config/supabase-types'

export const RECEIPT_BUCKET = 'settlement-receipts'
export const RECEIPT_MAX_BYTES = 5242880
export const RECEIPT_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

export type ReceiptMimeType = (typeof RECEIPT_ALLOWED_MIME_TYPES)[number]

export type ReceiptUploadErrorCode =
  | 'INVALID_GROUP_CODE'
  | 'INVALID_MIME_TYPE'
  | 'INVALID_SIZE'
  | 'UPLOAD_FAILED'

export class ReceiptUploadError extends Error {
  readonly code: ReceiptUploadErrorCode

  constructor(code: ReceiptUploadErrorCode, message: string) {
    super(message)
    this.name = 'ReceiptUploadError'
    this.code = code
  }
}

export interface StorageUploader {
  uploadReceipt(file: File, groupCode: string): Promise<string>
}

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

const EXTENSION_BY_MIME: Record<ReceiptMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

function isAllowedMimeType(mimeType: string): mimeType is ReceiptMimeType {
  return (RECEIPT_ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType)
}

function normalizeGroupCode(groupCode: string): string {
  return groupCode.trim().replace(/[^A-Za-z0-9_-]+/g, '-')
}

export class SupabaseReceiptStorageService implements StorageUploader {
  private readonly projectUrl: string
  private readonly anonKey: string
  private readonly fetchImpl: FetchLike

  constructor(config: SupabaseConfig, fetchImpl: FetchLike = fetch) {
    this.projectUrl = new URL(config.baseUrl).origin
    this.anonKey = config.anonKey
    this.fetchImpl = fetchImpl
  }

  async uploadReceipt(file: File, groupCode: string): Promise<string> {
    const normalizedGroupCode = normalizeGroupCode(groupCode)
    if (!normalizedGroupCode) {
      throw new ReceiptUploadError(
        'INVALID_GROUP_CODE',
        'El código del grupo es obligatorio para subir el comprobante.',
      )
    }

    if (!isAllowedMimeType(file.type)) {
      throw new ReceiptUploadError(
        'INVALID_MIME_TYPE',
        'El comprobante debe ser una imagen JPG, PNG o WebP.',
      )
    }

    if (file.size <= 0 || file.size > RECEIPT_MAX_BYTES) {
      throw new ReceiptUploadError(
        'INVALID_SIZE',
        'El comprobante debe pesar más de 0 bytes y como máximo 5 MB.',
      )
    }

    const path = `${normalizedGroupCode}/${crypto.randomUUID()}.${EXTENSION_BY_MIME[file.type]}`
    const uploadUrl = `${this.projectUrl}/storage/v1/object/${RECEIPT_BUCKET}/${path}`
    const response = await this.fetchImpl(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.anonKey}`,
        apikey: this.anonKey,
        'Content-Type': file.type,
        'x-upsert': 'false',
      },
      body: file,
    })

    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      throw new ReceiptUploadError(
        'UPLOAD_FAILED',
        detail
          ? `No se pudo subir el comprobante: ${detail}`
          : 'No se pudo subir el comprobante. Revisa tu conexión e inténtalo de nuevo.',
      )
    }

    return `${this.projectUrl}/storage/v1/object/public/${RECEIPT_BUCKET}/${path}`
  }
}
