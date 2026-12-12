export type SettlementStatus = 'OWE' | 'PAID'

export interface SettlementTransfer {
  id: string
  debtorName: string
  creditorName: string
  amountCents: number
  fromParticipantId: string
  toParticipantId: string
  /** Persisted settlement row id, or null when this suggested transfer was never recorded. */
  settlementId: string | null
  status: SettlementStatus
  imageUrl: string | null
}

/** Row returned by `POST /settlements` and `PATCH /settlements/{id}`. */
export interface SettlementRecord {
  id: string
  fromParticipantId: string
  toParticipantId: string
  amountCents: number
  status: SettlementStatus
  imageUrl: string | null
  createdAt: string | null
}

export interface CreateSettlementInput {
  fromParticipantId: string
  toParticipantId: string
  amountCents: number
  status?: SettlementStatus
  imageUrl?: string | null
}

export interface UpdateSettlementInput {
  status?: SettlementStatus
  imageUrl?: string | null
}

/**
 * Payment recorded against a suggested transfer: the participants and amount
 * are fixed by the transfer itself, only the optional receipt image is new.
 */
export interface RecordSettlementPaymentInput {
  fromParticipantId: string
  toParticipantId: string
  amountCents: number
  settlementId: string | null
  imageFile: File | null
}
