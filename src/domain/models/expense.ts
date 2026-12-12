export interface ExpenseItemData {
  id: string
  description: string
  payerName: string
  amountCents: number
  participantCount: number
  /** Names of the split participants, when the backend provides them. */
  participantNames?: string[]
  createdByName: string
  createdAt: string
}
