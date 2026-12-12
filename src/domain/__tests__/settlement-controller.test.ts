import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SettlementRecord, SettlementTransfer } from '../models'
import { SettlementController } from '../controllers/settlement-controller'
import type { SupabaseEdgeFunctionClient } from '../controllers/supabase-client'

function buildClientMock(): SupabaseEdgeFunctionClient {
  return {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    uploadObject: vi.fn(),
    delete: vi.fn(),
  } as unknown as SupabaseEdgeFunctionClient
}

const transfer: SettlementTransfer = {
  id: 't1',
  debtorName: 'Beto',
  creditorName: 'Ana',
  amountCents: 500,
  fromParticipantId: 'beto-id',
  toParticipantId: 'ana-id',
  settlementId: null,
  status: 'OWE',
  imageUrl: null,
}

const record: SettlementRecord = {
  id: 'settlement-1',
  fromParticipantId: 'beto-id',
  toParticipantId: 'ana-id',
  amountCents: 500,
  status: 'PAID',
  imageUrl: 'https://ref.supabase.co/storage/v1/object/public/settlement-receipts/GRP1/receipt.png',
  createdAt: '2026-12-11T00:00:00.000Z',
}

describe('SettlementController', () => {
  let client: SupabaseEdgeFunctionClient
  let controller: SettlementController
  let getMock: ReturnType<typeof vi.fn>
  let postMock: ReturnType<typeof vi.fn>
  let patchMock: ReturnType<typeof vi.fn>
  let uploadMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    client = buildClientMock()
    controller = new SettlementController(client)
    getMock = vi.mocked(client.get)
    postMock = vi.mocked(client.post)
    patchMock = vi.mocked(client.patch)
    uploadMock = vi.mocked(client.uploadObject)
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

  it('createSettlement POSTs the input with the x-group-code header and unwraps settlement', async () => {
    postMock.mockResolvedValue({ settlement: record })

    const result = await controller.createSettlement(
      {
        fromParticipantId: 'beto-id',
        toParticipantId: 'ana-id',
        amountCents: 500,
        status: 'PAID',
        imageUrl: record.imageUrl,
      },
      'GRP1',
    )

    expect(postMock).toHaveBeenCalledWith(
      '/settlements',
      {
        fromParticipantId: 'beto-id',
        toParticipantId: 'ana-id',
        amountCents: 500,
        status: 'PAID',
        imageUrl: record.imageUrl,
      },
      { headers: { 'x-group-code': 'GRP1' } },
    )
    expect(result).toEqual(record)
  })

  it('updateSettlement PATCHes /settlements/{id} with the x-group-code header', async () => {
    patchMock.mockResolvedValue({ settlement: record })

    const result = await controller.updateSettlement(
      'settlement-1',
      { status: 'PAID', imageUrl: record.imageUrl },
      'GRP1',
    )

    expect(patchMock).toHaveBeenCalledWith(
      '/settlements/settlement-1',
      { status: 'PAID', imageUrl: record.imageUrl },
      { headers: { 'x-group-code': 'GRP1' } },
    )
    expect(result).toEqual(record)
  })

  it('uploadReceipt uploads to the settlement-receipts bucket under the group code', async () => {
    const file = new File(['receipt'], 'mi foto.png', { type: 'image/png' })
    uploadMock.mockResolvedValue(record.imageUrl)
    vi.spyOn(crypto, 'randomUUID').mockReturnValue('uuid-1' as `${string}-${string}-${string}-${string}-${string}`)

    const result = await controller.uploadReceipt(file, 'GRP1')

    expect(uploadMock).toHaveBeenCalledWith(
      'settlement-receipts',
      'GRP1/uuid-1-mi-foto.png',
      file,
    )
    expect(result).toBe(record.imageUrl)
  })

  it('recordSettlementPayment uploads the image then POSTs a new PAID settlement', async () => {
    const file = new File(['receipt'], 'receipt.png', { type: 'image/png' })
    uploadMock.mockResolvedValue(record.imageUrl)
    postMock.mockResolvedValue({ settlement: record })

    const result = await controller.recordSettlementPayment(
      {
        fromParticipantId: 'beto-id',
        toParticipantId: 'ana-id',
        amountCents: 500,
        settlementId: null,
        imageFile: file,
      },
      'GRP1',
    )

    expect(uploadMock).toHaveBeenCalledOnce()
    expect(postMock).toHaveBeenCalledWith(
      '/settlements',
      {
        fromParticipantId: 'beto-id',
        toParticipantId: 'ana-id',
        amountCents: 500,
        status: 'PAID',
        imageUrl: record.imageUrl,
      },
      { headers: { 'x-group-code': 'GRP1' } },
    )
    expect(patchMock).not.toHaveBeenCalled()
    expect(result).toEqual(record)
  })

  it('recordSettlementPayment PATCHes the existing settlement when one is already persisted', async () => {
    patchMock.mockResolvedValue({ settlement: record })

    const result = await controller.recordSettlementPayment(
      {
        fromParticipantId: 'beto-id',
        toParticipantId: 'ana-id',
        amountCents: 500,
        settlementId: 'settlement-1',
        imageFile: null,
      },
      'GRP1',
    )

    expect(uploadMock).not.toHaveBeenCalled()
    expect(patchMock).toHaveBeenCalledWith(
      '/settlements/settlement-1',
      { status: 'PAID' },
      { headers: { 'x-group-code': 'GRP1' } },
    )
    expect(postMock).not.toHaveBeenCalled()
    expect(result).toEqual(record)
  })
})
