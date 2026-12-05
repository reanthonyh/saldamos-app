import './SettlementList.css'

export interface SettlementTransfer {
  id: string
  debtorName: string
  creditorName: string
  amountCents: number
}

interface SettlementListProps {
  transfers: SettlementTransfer[]
  state: 'loading' | 'error' | 'ready'
  onRetry: () => void
}

function formatSoles(amountCents: number) {
  const soles = Math.floor(amountCents / 100).toLocaleString('es-PE')
  const cents = String(amountCents % 100).padStart(2, '0')
  return `S/ ${soles}.${cents}`
}

function SettlementList({
  transfers,
  state,
  onRetry,
}: SettlementListProps) {
  return (
    <section className="settlement-list" aria-labelledby="settlement-list-title">
      <h2 id="settlement-list-title">Liquidar</h2>

      {state === 'loading' && (
        <ul className="settlement-list__skeletons" aria-label="Cargando liquidación">
          {[0, 1].map((row) => (
            <li key={row} aria-hidden="true" />
          ))}
        </ul>
      )}

      {state === 'error' && (
        <div className="settlement-list__state" role="alert">
          <p>No se pudo calcular la liquidación.</p>
          <button onClick={onRetry} type="button">
            Reintentar
          </button>
        </div>
      )}

      {state === 'ready' && transfers.length === 0 && (
        <p className="settlement-list__state">Todo saldado. Nadie debe nada.</p>
      )}

      {state === 'ready' && transfers.length > 0 && (
        <ol className="settlement-list__transfers">
          {transfers.map((transfer) => (
            <li className="settlement-list__transfer" key={transfer.id}>
              <span>
                {transfer.debtorName} paga a {transfer.creditorName}
              </span>
              <strong>{formatSoles(transfer.amountCents)}</strong>
            </li>
          ))}
        </ol>
      )}

      {state !== 'error' && state !== 'loading' && (
        <p className="settlement-list__note">
          Se muestran como máximo n−1 transferencias, donde n es el número de
          participantes.
        </p>
      )}

    </section>
  )
}

export default SettlementList
