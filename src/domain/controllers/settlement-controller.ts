import type {
  CreateSettlementInput,
  RecordSettlementPaymentInput,
  SettlementRecord,
  SettlementTransfer,
  UpdateSettlementInput,
} from '../models'
import { groupCodeHeaders, type SupabaseEdgeFunctionClient } from './supabase-client'

const SETTLEMENTS_PATH = '/settlements'

/** Bucket the Edge Function accepts receipt URLs from (public prefix check). */
const RECEIPT_BUCKET = 'settlement-receipts'

export interface SettlementResponse {
  settlement: SettlementRecord
}

export class SettlementController {
  private readonly client: SupabaseEdgeFunctionClient

  constructor(client: SupabaseEdgeFunctionClient) {
    this.client = client
  }

  async calculateSettlements(groupCode: string): Promise<SettlementTransfer[]> {
    return (
      (await this.client.get<SettlementTransfer[] | undefined>(
        `${SETTLEMENTS_PATH}?groupCode=${encodeURIComponent(groupCode)}`,
        groupCodeHeaders(groupCode),
      )) ?? []
    )
  }

  async createSettlement(
    input: CreateSettlementInput,
    groupCode: string,
  ): Promise<SettlementRecord> {
    console.log('[SettlementController] createSettlement', {
      fromParticipantId: input.fromParticipantId,
      toParticipantId: input.toParticipantId,
      amountCents: input.amountCents,
      status: input.status,
      hasImage: Boolean(input.imageUrl),
    })
    const response = await this.client.post<SettlementResponse>(
      SETTLEMENTS_PATH,
      {
        fromParticipantId: input.fromParticipantId,
        toParticipantId: input.toParticipantId,
        amountCents: input.amountCents,
        status: input.status,
        imageUrl: input.imageUrl ?? null,
      },
      groupCodeHeaders(groupCode),
    )
    console.log('[SettlementController] createSettlement OK', { id: response.settlement.id })
    return response.settlement
  }

  async updateSettlement(
    settlementId: string,
    input: UpdateSettlementInput,
    groupCode: string,
  ): Promise<SettlementRecord> {
    console.log('[SettlementController] updateSettlement', {
      settlementId,
      status: input.status,
      hasImage: input.imageUrl !== undefined,
    })
    const response = await this.client.patch<SettlementResponse>(
      `${SETTLEMENTS_PATH}/${encodeURIComponent(settlementId)}`,
      input,
      groupCodeHeaders(groupCode),
    )
    console.log('[SettlementController] updateSettlement OK', { id: response.settlement.id })
    return response.settlement
  }

  /**
   * Uploads a receipt image to the `settlement-receipts` bucket and resolves
   * to its public URL — the only form in which the Edge Function accepts an
   * image (`imageUrl` must carry that bucket's public prefix).
   */
  async uploadReceipt(file: File, groupCode: string): Promise<string> {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '-')
    const objectPath = `${groupCode}/${crypto.randomUUID()}-${safeName}`
    console.log('[SettlementController] uploadReceipt', { objectPath, type: file.type, size: file.size })
    const imageUrl = await this.client.uploadObject(RECEIPT_BUCKET, objectPath, file)
    console.log('[SettlementController] uploadReceipt OK', { imageUrl })
    return imageUrl
  }

  /**
   * Records a payment against a suggested transfer. The receipt is uploaded
   * first (when one was picked), then the persisted settlement is created
   * (`POST`, never recorded yet) or updated (`PATCH`, already persisted) as
   * `PAID`. If the write fails after the upload, the object stays in the
   * bucket unused and the caller can retry with the same file.
   */
  async recordSettlementPayment(
    input: RecordSettlementPaymentInput,
    groupCode: string,
  ): Promise<SettlementRecord> {
    const imageUrl = input.imageFile ? await this.uploadReceipt(input.imageFile, groupCode) : undefined

    if (input.settlementId) {
      return this.updateSettlement(
        input.settlementId,
        { status: 'PAID', ...(imageUrl ? { imageUrl } : {}) },
        groupCode,
      )
    }

    return this.createSettlement(
      {
        fromParticipantId: input.fromParticipantId,
        toParticipantId: input.toParticipantId,
        amountCents: input.amountCents,
        status: 'PAID',
        imageUrl: imageUrl ?? null,
      },
      groupCode,
    )
  }
}
