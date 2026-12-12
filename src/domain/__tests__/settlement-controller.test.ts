import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  SettlementRecord,
  SettlementStatus,
  SettlementTransfer,
} from '../models'
import {
  SettlementController,
  SettlementValidationError,
} from '../controllers/settlement-controller'
import type { SupabaseEdgeFunctionClient } from '../controllers/supabase-client'
import type { StorageUploader } from '../receipt-storage'

function buildClientMock(): SupabaseEdgeFunctionClient {
  return {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  } as unknown as SupabaseEdgeFunctionClient
}

const transfer: SettlementTransfer = {
  id: 't1',
  debtorName: 'Beto',
  creditorName: 'Ana',
  amountCents: 500,
  fromParticipantId: 'p2',
  toParticipantId: 'p1',
  settlementId: null,
  status: 'OWE',
  imageUrl: null,
}

const record: SettlementRecord = {
  id: 's1',
  fromParticipantId: 'p2',
  toParticipantId: 'p1',
  amountCents: 500,
  status: 'PAID',
  imageUrl: 'https://example.supabase.co/storage/v1/object/public/settlement-receipts/GRP1/x.png',
  createdAt: '2026-01-01T00:00:00Z',
}

const groupHeaders = (groupCode: string) => ({
  headers: { 'x-group-code': groupCode },
})

describe('SettlementController', () => {
  let client: SupabaseEdgeFunctionClient
  let storage: StorageUploader
  let controller: SettlementController
  let getMock: ReturnType<typeof vi.fn>
  let postMock: ReturnType<typeof vi.fn>
  let patchMock: ReturnType<typeof vi.fn>
  let uploadMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    client = buildClientMock()
    uploadMock = vi.fn()
    storage = { uploadReceipt: uploadMock } as unknown as StorageUploader
    controller = new SettlementController(client, storage)
    getMock = vi.mocked(client.get)
    postMock = vi.mocked(client.post)
    patchMock = vi.mocked(client.patch)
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

  it('createSettlement without an image sends status OWE and imageUrl null', async () => {
    postMock.mockResolvedValue({ settlement: { ...record, status: 'OWE', imageUrl: null } })

    const result = await controller.createSettlement(
      {
        fromParticipantId: 'p2',
        toParticipantId: 'p1',
        amountCents: 500,
      },
      'GRP1',
    )

    expect(uploadMock).not.toHaveBeenCalled()
    expect(postMock).toHaveBeenCalledWith(
      '/settlements',
      {
        fromParticipantId: 'p2',
        toParticipantId: 'p1',
        amountCents: 500,
        status: 'OWE',
        imageUrl: null,
      },
      groupHeaders('GRP1'),
    )
    expect(result.status).toBe('OWE')
  })

  it('createSettlement uploads the file first and sends its public imageUrl with status', async () => {
    uploadMock.mockResolvedValue(record.imageUrl)
    postMock.mockResolvedValue({ settlement: record })
    const file = new File(['receipt'], 'ticket.png', { type: 'image/png' })

    const result = await controller.createSettlement(
      {
        fromParticipantId: 'p2',
        toParticipantId: 'p1',
        amountCents: 500,
        status: 'PAID',
        file,
      },
      'GRP1',
    )

    expect(uploadMock).toHaveBeenCalledWith(file, 'GRP1')
    expect(postMock).toHaveBeenCalledWith(
      '/settlements',
      {
        fromParticipantId: 'p2',
        toParticipantId: 'p1',
        amountCents: 500,
        status: 'PAID',
        imageUrl: record.imageUrl,
      },
      groupHeaders('GRP1'),
    )
    expect(result).toEqual(record)
  })

  it('createSettlement rejects an invalid status before uploading or posting', async () => {
    const invalidStatus = 'DUE' as unknown as SettlementStatus

    await expect(
      controller.createSettlement(
        {
          fromParticipantId: 'p2',
          toParticipantId: 'p1',
          amountCents: 500,
          status: invalidStatus,
        },
        'GRP1',
      ),
    ).rejects.toBeInstanceOf(SettlementValidationError)

    expect(uploadMock).not.toHaveBeenCalled()
    expect(postMock).not.toHaveBeenCalled()
  })

  it('updateSettlement uploads a new receipt and PATCHes status plus imageUrl', async () => {
    uploadMock.mockResolvedValue(record.imageUrl)
    patchMock.mockResolvedValue({ settlement: record })
    const file = new File(['receipt'], 'ticket.webp', { type: 'image/webp' })

    const result = await controller.updateSettlement(
      's/1',
      { status: 'PAID', file },
      'GRP 1',
    )

    expect(uploadMock).toHaveBeenCalledWith(file, 'GRP 1')
    expect(patchMock).toHaveBeenCalledWith(
      '/settlements/s%2F1',
      { status: 'PAID', imageUrl: record.imageUrl },
      groupHeaders('GRP 1'),
    )
    expect(result).toEqual(record)
  })

  it('updateSettlement can clear the receipt by sending imageUrl null', async () => {
    patchMock.mockResolvedValue({ settlement: { ...record, imageUrl: null } })

    await controller.updateSettlement('s1', { imageUrl: null }, 'GRP1')

    expect(uploadMock).not.toHaveBeenCalled()
    expect(patchMock).toHaveBeenCalledWith(
      '/settlements/s1',
      { imageUrl: null },
      groupHeaders('GRP1'),
    )
  })
})
