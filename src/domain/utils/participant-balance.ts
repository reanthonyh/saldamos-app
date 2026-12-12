import type {
  ParticipantBalance,
  ParticipantBalanceView,
  SettlementTransfer,
} from '../models'

/**
 * Combines expense-based balances with recorded settlements to obtain a
 * settlement-aware view of each participant's position.
 *
 * Only settlements with `status === 'PAID'` reduce the outstanding amount.
 * The sum of `outstandingCents` across all participants is always zero.
 */
export function computeParticipantBalanceViews(
  balances: ParticipantBalance[],
  settlements: SettlementTransfer[],
): ParticipantBalanceView[] {
  const settledByParticipant = new Map<string, number>()

  for (const settlement of settlements) {
    if (settlement.status !== 'PAID') continue

    // The debtor pays: reduces a negative debt (signed negative).
    const debtorSettled = settledByParticipant.get(settlement.fromParticipantId) ?? 0
    settledByParticipant.set(
      settlement.fromParticipantId,
      debtorSettled - settlement.amountCents,
    )

    // The creditor receives: reduces a positive credit (signed positive).
    const creditorSettled = settledByParticipant.get(settlement.toParticipantId) ?? 0
    settledByParticipant.set(
      settlement.toParticipantId,
      creditorSettled + settlement.amountCents,
    )
  }

  return balances.map((balance) => {
    const netCents = balance.amountPaidCents - balance.amountConsumedCents
    const settledCents = settledByParticipant.get(balance.participantId) ?? 0

    return {
      ...balance,
      netCents,
      settledCents,
      outstandingCents: netCents - settledCents,
    }
  })
}
