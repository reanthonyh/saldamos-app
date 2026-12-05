import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AddExpenseInput, ExpenseItemData } from '../models'
import { ExpenseController } from '../controllers/expense-controller'
import type { SupabaseEdgeFunctionClient } from '../controllers/supabase-client'

function buildClientMock(): SupabaseEdgeFunctionClient {
  return {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  } as unknown as SupabaseEdgeFunctionClient
}

const expense: ExpenseItemData = {
  id: 'e1',
  description: 'Cena',
  payerName: 'Ana',
  amountCents: 5000,
  participantCount: 2,
  createdByName: 'Ana',
  createdAt: '2026-01-01T00:00:00Z',
}

describe('ExpenseController', () => {
  let client: SupabaseEdgeFunctionClient
  let controller: ExpenseController
  let getMock: ReturnType<typeof vi.fn>
  let postMock: ReturnType<typeof vi.fn>
  let deleteMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    client = buildClientMock()
    controller = new ExpenseController(client)
    getMock = vi.mocked(client.get)
    postMock = vi.mocked(client.post)
    deleteMock = vi.mocked(client.delete)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('listExpenses calls GET with the encoded groupCode', async () => {
    getMock.mockResolvedValue([expense])

    const result = await controller.listExpenses('GRP 1')

    expect(getMock).toHaveBeenCalledTimes(1)
    expect(getMock).toHaveBeenCalledWith('/functions/v1/expenses?groupCode=GRP%201')
    expect(result).toEqual([expense])
  })

  it('addExpense POSTs the expense fields and returns response.expense', async () => {
    const input: AddExpenseInput = {
      description: 'Cena',
      amountCents: 5000,
      payerId: 'u1',
      splitParticipantIds: ['u1', 'u2'],
    }
    postMock.mockResolvedValue({ expense })

    const result = await controller.addExpense(input)

    expect(postMock).toHaveBeenCalledTimes(1)
    expect(postMock).toHaveBeenCalledWith('/functions/v1/expenses', {
      description: 'Cena',
      amountCents: 5000,
      payerId: 'u1',
      splitParticipantIds: ['u1', 'u2'],
    })
    expect(result).toEqual(expense)
  })

  it('deleteExpense calls DELETE with the encoded expense id', async () => {
    deleteMock.mockResolvedValue(undefined)

    await controller.deleteExpense('e-1')

    expect(deleteMock).toHaveBeenCalledWith('/functions/v1/expenses/e-1')
  })
})
