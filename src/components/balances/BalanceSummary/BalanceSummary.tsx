import type { ParticipantBalance } from '../../../domain/models'
import { formatSoles } from '../../../domain/utils/format-soles'

export type { ParticipantBalance } from '../../../domain/models'

interface BalanceSummaryProps {
  balances: ParticipantBalance[]
  state: 'loading' | 'error' | 'ready'
  onRetry: () => void
}

function BalanceSummary({ balances, state, onRetry }: BalanceSummaryProps) {
  const totalBalanceCents = balances.reduce(
    (total, balance) => total + balance.amountPaidCents - balance.amountConsumedCents,
    0,
  )

  if (state === 'loading') {
    return (
      <section className="@container p-[clamp(var(--space-4),4vw,var(--space-6))]" aria-labelledby="balance-summary-title">
        <h2 id="balance-summary-title">Saldos</h2>
        <ul className="mt-[var(--space-4)] flex list-none flex-col gap-[var(--space-3)] p-0" aria-label="Cargando saldos">
          {[0, 1, 2].map((row) => (
            <li className="min-h-32 animate-pulse rounded-[var(--radius-md)] bg-[var(--surface-muted)] motion-reduce:animate-none" key={row} aria-hidden="true" />
          ))}
        </ul>
      </section>
    )
  }

  if (state === 'error' || totalBalanceCents !== 0) {
    return (
      <section className="@container p-[clamp(var(--space-4),4vw,var(--space-6))]" aria-labelledby="balance-summary-title">
        <h2 id="balance-summary-title">Saldos</h2>
        <div className="mt-[var(--space-4)] flex flex-col items-start gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--border)] p-[var(--space-4)]" role="alert">
          <p className="m-0">No se pudieron calcular los saldos.</p>
          <button className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--accent)] px-[var(--space-4)] font-bold text-[var(--bg)] hover:shadow-[var(--shadow)]" onClick={onRetry} type="button">
            Reintentar
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="@container p-[clamp(var(--space-4),4vw,var(--space-6))]" aria-labelledby="balance-summary-title">
      <h2 id="balance-summary-title">Saldos</h2>
      <ul className="mt-[var(--space-4)] flex list-none flex-col gap-[var(--space-3)] p-0">
        {balances.map((balance) => {
          const netCents = balance.amountPaidCents - balance.amountConsumedCents
          const status =
            netCents < 0
              ? `Debe ${formatSoles(netCents)}`
              : netCents > 0
                ? `Le deben ${formatSoles(netCents)}`
                : 'Está al día'

          return (
            <li className="min-w-0 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-[var(--space-4)]" key={balance.participantId}>
              <h3 className="mb-[var(--space-3)] mt-0 break-words">{balance.participantName}</h3>
              <dl className="m-0 flex flex-col gap-[var(--space-2)]">
                <div className="flex items-center gap-[var(--space-2)]">
                  <dt>Total pagado</dt>
                  <dd className="m-0 flex-1 text-center font-semibold text-[var(--text-h)]">{formatSoles(balance.amountPaidCents)}</dd>
                </div>
                <div className="flex items-center gap-[var(--space-2)]">
                  <dt>Total que le corresponde pagar</dt>
                  <dd className="m-0 flex-1 text-center font-semibold text-[var(--text-h)]">{formatSoles(balance.amountConsumedCents)}</dd>
                </div>
              </dl>
              <p className="mb-0 mt-[var(--space-3)] font-bold text-[var(--text-h)]">{status}</p>
            </li>
          )
        })}
      </ul>
      <footer className="mt-[var(--space-4)] flex justify-between gap-[var(--space-3)] border-t border-[var(--border)] p-[var(--space-4)] text-[var(--text-h)]">
        <span>Total</span>
        <strong>S/ 0.00</strong>
      </footer>
    </section>
  )
}

export default BalanceSummary
