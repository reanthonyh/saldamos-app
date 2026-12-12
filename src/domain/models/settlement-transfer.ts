export type SettlementStatus = 'OWE' | 'PAID'

export interface SettlementTransfer {
  id: string
  debtorName: string
  creditorName: string
  amountCents: number
  fromParticipantId?: string
  toParticipantId?: string
  settlementId?: string | null
  status?: SettlementStatus
  imageUrl?: string | null
}

export interface SettlementRecord {
  id: string
  fromParticipantId: string
  toParticipantId: string
  amountCents: number
  status: SettlementStatus
  imageUrl: string | null
  createdAt?: string | null
}
