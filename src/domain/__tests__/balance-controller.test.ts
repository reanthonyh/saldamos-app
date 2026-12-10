import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ParticipantBalance } from '../models'
import { BalanceController } from '../controllers/balance-controller'
import type { SupabaseEdgeFunctionClient } from '../controllers/supabase-client'

function buildClientMock(): SupabaseEdgeFunctionClient {
  return {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  } as unknown as SupabaseEdgeFunctionClient
}

const balance: ParticipantBalance = {
  participantId: 'p1',
  participantName: 'Ana',
  amountPaidCents: 1001,
  amountConsumedCents: 501,
}

describe('BalanceController', () => {
  let client: SupabaseEdgeFunctionClient
  let controller: BalanceController
  let getMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    client = buildClientMock()
    controller = new BalanceController(client)
    getMock = vi.mocked(client.get)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('calculateBalances calls GET with the encoded groupCode and the x-group-code header', async () => {
    getMock.mockResolvedValue([balance])

    const result = await controller.calculateBalances('GRP 1')

    expect(getMock).toHaveBeenCalledWith('/balances?groupCode=GRP%201', {
      headers: { 'x-group-code': 'GRP 1' },
    })
    expect(result).toEqual([balance])
  })

  it('calculateBalances defaults to an empty list on an empty 2xx body', async () => {
    getMock.mockResolvedValue(undefined)

    await expect(controller.calculateBalances('GRP1')).resolves.toEqual([])
  })
})
