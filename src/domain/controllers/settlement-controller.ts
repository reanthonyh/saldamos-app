import type {
  SettlementRecord,
  SettlementStatus,
  SettlementTransfer,
} from '../models'
import type { StorageUploader } from '../receipt-storage'
import { groupCodeHeaders, type SupabaseEdgeFunctionClient } from './supabase-client'

const SETTLEMENTS_PATH = '/settlements'

export class SettlementValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SettlementValidationError'
  }
}

export class SettlementStorageUnavailableError extends Error {
  constructor() {
    super('El servicio de comprobantes no está configurado.')
    this.name = 'SettlementStorageUnavailableError'
  }
}

export interface CreateSettlementInput {
  fromParticipantId: string
  toParticipantId: string
  amountCents: number
  status?: SettlementStatus
  imageUrl?: string | null
  file?: File
}

export interface UpdateSettlementInput {
  status?: SettlementStatus
  imageUrl?: string | null
  file?: File
}

interface SettlementResponse {
  settlement: SettlementRecord
}

function assertSettlementStatus(value: SettlementStatus | undefined): SettlementStatus {
  const status = value ?? 'OWE'
  if (status !== 'OWE' && status !== 'PAID') {
    throw new SettlementValidationError("El estado debe ser 'OWE' o 'PAID'.")
  }
  return status
}

export class SettlementController {
  private readonly client: SupabaseEdgeFunctionClient
  private readonly storage?: StorageUploader

  constructor(client: SupabaseEdgeFunctionClient, storage?: StorageUploader) {
    this.client = client
    this.storage = storage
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
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
      throw new SettlementValidationError(
        'El monto debe ser un entero positivo en centavos.',
      )
    }
    if (input.fromParticipantId === input.toParticipantId) {
      throw new SettlementValidationError(
        'El pagador y el receptor deben ser personas distintas.',
      )
    }

    const status = assertSettlementStatus(input.status)
    const imageUrl = await this.resolveImageUrl(
      input.file,
      groupCode,
      input.imageUrl,
    )

    const response = await this.client.post<SettlementResponse>(
      SETTLEMENTS_PATH,
      {
        fromParticipantId: input.fromParticipantId,
        toParticipantId: input.toParticipantId,
        amountCents: input.amountCents,
        status,
        imageUrl,
      },
      groupCodeHeaders(groupCode),
    )
    return response.settlement
  }

  async updateSettlement(
    settlementId: string,
    input: UpdateSettlementInput,
    groupCode: string,
  ): Promise<SettlementRecord> {
    const payload: { status?: SettlementStatus; imageUrl?: string | null } = {}

    if (input.status !== undefined) {
      payload.status = assertSettlementStatus(input.status)
    }

    if (input.imageUrl !== undefined || input.file) {
      payload.imageUrl = await this.resolveImageUrl(
        input.file,
        groupCode,
        input.imageUrl,
      )
    }

    if (Object.keys(payload).length === 0) {
      throw new SettlementValidationError(
        'Indica el estado o el comprobante que quieres actualizar.',
      )
    }

    const response = await this.client.patch<SettlementResponse>(
      `${SETTLEMENTS_PATH}/${encodeURIComponent(settlementId)}`,
      payload,
      groupCodeHeaders(groupCode),
    )
    return response.settlement
  }

  private async resolveImageUrl(
    file: File | undefined,
    groupCode: string,
    imageUrl: string | null | undefined,
  ): Promise<string | null> {
    if (!file) {
      return imageUrl ?? null
    }
    if (!this.storage) {
      throw new SettlementStorageUnavailableError()
    }
    return this.storage.uploadReceipt(file, groupCode)
  }
}
