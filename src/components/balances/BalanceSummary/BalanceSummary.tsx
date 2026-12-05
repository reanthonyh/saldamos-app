import './BalanceSummary.css'

export interface ParticipantBalance {
  participantId: string
  participantName: string
  amountPaidCents: number
  amountConsumedCents: number
}

interface BalanceSummaryProps {
  balances: ParticipantBalance[]
  state: 'loading' | 'error' | 'ready'
  onRetry: () => void
}

function formatSoles(amountCents: number) {
  const absoluteCents = Math.abs(amountCents)
  const soles = Math.floor(absoluteCents / 100).toLocaleString('es-PE')
  const cents = String(absoluteCents % 100).padStart(2, '0')
  return `S/ ${soles}.${cents}`
}

function BalanceSummary({ balances, state, onRetry }: BalanceSummaryProps) {
  const totalBalanceCents = balances.reduce(
    (total, balance) => total + balance.amountPaidCents - balance.amountConsumedCents,
    0,
  )

  if (state === 'loading') {
    return (
      <section className="balance-summary" aria-labelledby="balance-summary-title">
        <h2 id="balance-summary-title">Saldos</h2>
        <ul className="balance-summary__skeletons" aria-label="Cargando saldos">
          {[0, 1, 2].map((row) => (
            <li key={row} aria-hidden="true" />
          ))}
        </ul>
      </section>
    )
  }

  if (state === 'error' || totalBalanceCents !== 0) {
    return (
      <section className="balance-summary" aria-labelledby="balance-summary-title">
        <h2 id="balance-summary-title">Saldos</h2>
        <div className="balance-summary__state" role="alert">
          <p>No se pudieron calcular los saldos.</p>
          <button onClick={onRetry} type="button">
            Reintentar
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="balance-summary" aria-labelledby="balance-summary-title">
      <h2 id="balance-summary-title">Saldos</h2>
      <ul className="balance-summary__list">
        {balances.map((balance) => {
          const netCents = balance.amountPaidCents - balance.amountConsumedCents
          const status =
            netCents < 0
              ? `Debe ${formatSoles(netCents)}`
              : netCents > 0
                ? `Le deben ${formatSoles(netCents)}`
                : 'Está al día'

          return (
            <li className="balance-summary__item" key={balance.participantId}>
              <h3>{balance.participantName}</h3>
              <dl className="balance-summary__amounts">
                <div>
                  <dt>Total pagado</dt>
                  <dd>{formatSoles(balance.amountPaidCents)}</dd>
                </div>
                <div>
                  <dt>Total que le corresponde pagar</dt>
                  <dd>{formatSoles(balance.amountConsumedCents)}</dd>
                </div>
              </dl>
              <p className="balance-summary__status">{status}</p>
            </li>
          )
        })}
      </ul>
      <footer className="balance-summary__total">
        <span>Total</span>
        <strong>S/ 0.00</strong>
      </footer>
    </section>
  )
}

export default BalanceSummary
