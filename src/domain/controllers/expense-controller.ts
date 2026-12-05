import type { AddExpenseInput, ExpenseItemData } from '../models'
import type { SupabaseEdgeFunctionClient } from './supabase-client'

const EXPENSES_PATH = '/functions/v1/expenses'

export interface ListExpensesQuery {
  groupCode: string
}

export interface AddExpenseResponse {
  expense: ExpenseItemData
}

export class ExpenseController {
  private readonly client: SupabaseEdgeFunctionClient

  constructor(client: SupabaseEdgeFunctionClient) {
    this.client = client
  }

  async listExpenses(groupCode: string): Promise<ExpenseItemData[]> {
    return this.client.get<ExpenseItemData[]>(
      `${EXPENSES_PATH}?groupCode=${encodeURIComponent(groupCode)}`,
    )
  }

  async addExpense(input: AddExpenseInput): Promise<ExpenseItemData> {
    const response = await this.client.post<AddExpenseResponse>(EXPENSES_PATH, {
      description: input.description,
      amountCents: input.amountCents,
      payerId: input.payerId,
      splitParticipantIds: input.splitParticipantIds,
    })
    return response.expense
  }

  async deleteExpense(expenseId: string): Promise<void> {
    await this.client.delete(`${EXPENSES_PATH}/${encodeURIComponent(expenseId)}`)
  }
}
