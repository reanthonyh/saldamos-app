import type { AddExpenseInput, ExpenseItemData } from '../models'
import { groupCodeHeaders, type SupabaseEdgeFunctionClient } from './supabase-client'

const EXPENSES_PATH = '/expenses'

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
      groupCodeHeaders(groupCode),
    )
  }

  /**
   * `groupCode` travels in the `x-group-code` header because the Edge Function
   * needs it to resolve the group and validate payer/split participants.
   * `amountCents` stays an integer number of cents: the function splits it
   * without floats and gives the remainder to the first participants.
   */
  async addExpense(input: AddExpenseInput, groupCode: string): Promise<ExpenseItemData> {
    const response = await this.client.post<AddExpenseResponse>(
      EXPENSES_PATH,
      {
        description: input.description,
        amountCents: input.amountCents,
        payerId: input.payerId,
        splitParticipantIds: input.splitParticipantIds,
      },
      groupCodeHeaders(groupCode),
    )
    return response.expense
  }

  async deleteExpense(expenseId: string, groupCode: string): Promise<void> {
    await this.client.delete(
      `${EXPENSES_PATH}/${encodeURIComponent(expenseId)}`,
      groupCodeHeaders(groupCode),
    )
  }
}
