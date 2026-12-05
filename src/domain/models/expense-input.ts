export interface ExpenseParticipant {
  id: string
  name: string
}

export interface AddExpenseInput {
  description: string
  amountCents: number
  payerId: string
  splitParticipantIds: string[]
}
