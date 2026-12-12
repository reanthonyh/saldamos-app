import { describe, expect, it } from 'vitest'
import type {
  ParticipantBalance,
  SettlementTransfer,
} from '../models'
import { computeParticipantBalanceViews } from '../utils/participant-balance'

const balance = (participantId: string, name: string, paidCents: number, consumedCents: number): ParticipantBalance => ({
  participantId,
  participantName: name,
  amountPaidCents: paidCents,
  amountConsumedCents: consumedCents,
})

const transfer = (
  fromParticipantId: string,
  toParticipantId: string,
  amountCents: number,
  status: 'OWE' | 'PAID' = 'OWE',
): SettlementTransfer => ({
  id: `${fromParticipantId}-${toParticipantId}-${amountCents}`,
  debtorName: fromParticipantId,
  creditorName: toParticipantId,
  amountCents,
  fromParticipantId,
  toParticipantId,
  settlementId: null,
  status,
  imageUrl: null,
})

describe('computeParticipantBalanceViews', () => {
  it('keeps the net balance outstanding when there are no settlements', () => {
    const balances = [
      balance('a', 'Ana', 10000, 6000), // net +4000 creditor
      balance('b', 'Beto', 0, 4000), // net -4000 debtor
    ]

    const views = computeParticipantBalanceViews(balances, [])

    expect(views[0]).toMatchObject({ netCents: 4000, settledCents: 0, outstandingCents: 4000 })
    expect(views[1]).toMatchObject({ netCents: -4000, settledCents: 0, outstandingCents: -4000 })
  })

  it('reduces both sides of a partially paid settlement', () => {
    const balances = [
      balance('a', 'Ana', 10000, 6000), // net +4000 creditor
      balance('b', 'Beto', 0, 4000), // net -4000 debtor
    ]
    const settlements = [transfer('b', 'a', 1500, 'PAID')]

    const views = computeParticipantBalanceViews(balances, settlements)

    expect(views.find((v) => v.participantId === 'a')).toMatchObject({
      settledCents: 1500,
      outstandingCents: 2500,
    })
    expect(views.find((v) => v.participantId === 'b')).toMatchObject({
      settledCents: -1500,
      outstandingCents: -2500,
    })
  })

  it('reaches zero outstanding when a debt is fully paid', () => {
    const balances = [
      balance('a', 'Ana', 10000, 6000),
      balance('b', 'Beto', 0, 4000),
    ]
    const settlements = [transfer('b', 'a', 4000, 'PAID')]

    const views = computeParticipantBalanceViews(balances, settlements)

    expect(views.every((v) => v.outstandingCents === 0)).toBe(true)
  })

  it('ignores OWE settlements', () => {
    const balances = [balance('a', 'Ana', 10000, 6000), balance('b', 'Beto', 0, 4000)]
    const settlements = [transfer('b', 'a', 1500, 'OWE')]

    const views = computeParticipantBalanceViews(balances, settlements)

    expect(views.every((v) => v.settledCents === 0)).toBe(true)
    expect(views[0].outstandingCents).toBe(4000)
  })

  it('accumulates multiple paid settlements', () => {
    const balances = [
      balance('a', 'Ana', 10000, 6000),
      balance('b', 'Beto', 0, 4000),
    ]
    const settlements = [transfer('b', 'a', 1500, 'PAID'), transfer('b', 'a', 1000, 'PAID')]

    const views = computeParticipantBalanceViews(balances, settlements)

    expect(views.find((v) => v.participantId === 'a')?.settledCents).toBe(2500)
    expect(views.find((v) => v.participantId === 'a')?.outstandingCents).toBe(1500)
  })

  it('keeps the sum of outstanding amounts at zero', () => {
    const balances = [
      balance('a', 'Ana', 12000, 5000), // net +7000
      balance('b', 'Beto', 3000, 6000), // net -3000
      balance('c', 'Carla', 0, 4000), // net -4000
    ]
    const settlements = [
      transfer('b', 'a', 1000, 'PAID'),
      transfer('c', 'a', 3000, 'PAID'),
    ]

    const views = computeParticipantBalanceViews(balances, settlements)

    const total = views.reduce((sum, view) => sum + view.outstandingCents, 0)
    expect(total).toBe(0)
    expect(views.find((v) => v.participantId === 'a')?.outstandingCents).toBe(3000)
    expect(views.find((v) => v.participantId === 'b')?.outstandingCents).toBe(-2000)
    expect(views.find((v) => v.participantId === 'c')?.outstandingCents).toBe(-1000)
  })
})
