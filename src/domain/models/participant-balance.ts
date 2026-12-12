export interface ParticipantBalance {
  participantId: string
  participantName: string
  amountPaidCents: number
  amountConsumedCents: number
}

/**
 * Expense-based balance enriched with settlement information.
 *
 * `netCents` is the theoretical position from expenses (`paid − consumed`).
 * `settledCents` is the amount already settled in this participant's favor
 * (signed like `netCents`: a debtor paying reduces a negative debt, a creditor
 * receiving reduces a positive credit). Only `PAID` settlements count.
 * `outstandingCents` (`netCents − settledCents`) is what still remains to be
 * paid or received — it counts down to zero as payments are recorded.
 */
export interface ParticipantBalanceView extends ParticipantBalance {
  netCents: number
  settledCents: number
  outstandingCents: number
}
