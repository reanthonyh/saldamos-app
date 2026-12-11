import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SettlementTransfer } from '../models'
import { SettlementController } from '../controllers/settlement-controller'
import type { SupabaseEdgeFunctionClient } from '../controllers/supabase-client'

function buildClientMock(): SupabaseEdgeFunctionClient {
  return {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  } as unknown as SupabaseEdgeFunctionClient
}

const transfer: SettlementTransfer = {
  id: 't1',
  debtorName: 'Beto',
  creditorName: 'Ana',
  amountCents: 500,
}

describe('SettlementController', () => {
  let client: SupabaseEdgeFunctionClient
  let controller: SettlementController
  let getMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    client = buildClientMock()
    controller = new SettlementController(client)
    getMock = vi.mocked(client.get)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('calculateSettlements calls GET with the encoded groupCode and the x-group-code header', async () => {
    getMock.mockResolvedValue([transfer])

    const result = await controller.calculateSettlements('GRP 1')

    expect(getMock).toHaveBeenCalledWith('/settlements?groupCode=GRP%201', {
      headers: { 'x-group-code': 'GRP 1' },
    })
    expect(result).toEqual([transfer])
  })

  it('calculateSettlements defaults to an empty list on an empty 2xx body', async () => {
    getMock.mockResolvedValue(undefined)

    await expect(controller.calculateSettlements('GRP1')).resolves.toEqual([])
  })
})
