import type { SettlementTransfer } from '../../../domain/models'

export type { SettlementTransfer } from '../../../domain/models'

import { formatSoles } from '../../../domain/utils/format-soles'

interface SettlementListProps {
  transfers: SettlementTransfer[]
  state: 'loading' | 'error' | 'ready'
  onRetry: () => void
  onRecordPayment?: (transfer: SettlementTransfer) => void
}

function SettlementList({
  transfers,
  state,
  onRetry,
  onRecordPayment,
}: SettlementListProps) {
  return (
    <section className="container-type-inline-size p-[clamp(var(--space-4),4vw,var(--space-6))]" aria-labelledby="settlement-list-title">
      <h2 id="settlement-list-title">Liquidar</h2>

      {state === 'loading' && (
        <ul className="mt-[var(--space-4)] flex list-none flex-col gap-[var(--space-3)] p-0" aria-label="Cargando liquidación">
          {[0, 1].map((row) => (
            <li className="min-h-[4.5rem] animate-pulse rounded-[var(--radius-md)] bg-[var(--surface-muted)] motion-reduce:animate-none" key={row} aria-hidden="true" />
          ))}
        </ul>
      )}

      {state === 'error' && (
        <div className="mt-[var(--space-4)] flex flex-col items-start gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-[var(--space-4)]" role="alert">
          <p className="m-0">No se pudo calcular la liquidación.</p>
          <button className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--accent)] px-[var(--space-4)] font-bold text-[var(--bg)] hover:shadow-[var(--shadow)]" onClick={onRetry} type="button">
            Reintentar
          </button>
        </div>
      )}

      {state === 'ready' && transfers.length === 0 && (
        <p className="mt-[var(--space-4)] flex flex-col items-start gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-[var(--space-4)]">Todo saldado. Nadie debe nada.</p>
      )}

      {state === 'ready' && transfers.length > 0 && (
        <ol className="mt-[var(--space-4)] flex list-none flex-col gap-[var(--space-3)] p-0">
          {transfers.map((transfer) => (
            <li className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-[var(--space-4)] text-[var(--text-h)]" key={transfer.id}>
              <span className="min-w-0 flex-[1_1_100%] break-words @[40rem]:flex-[1_1_auto]">
                {transfer.debtorName} paga a {transfer.creditorName}
              </span>
              <span className="flex w-full min-w-0 flex-wrap items-center gap-[var(--space-2)] @[40rem]:w-auto">
                <span>{transfer.status === 'PAID' ? 'Pagado' : 'Debe'}</span>
                {transfer.imageUrl && (
                  <a
                    aria-label={`Ver comprobante de pago de ${transfer.debtorName} a ${transfer.creditorName}`}
                    className="inline-flex min-h-11 items-center"
                    href={transfer.imageUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <img
                      alt=""
                      aria-hidden="true"
                      className="size-11 rounded-[var(--radius-sm)] border border-[var(--border)] object-cover"
                      src={transfer.imageUrl}
                    />
                    <span className="ml-[var(--space-1)]">Ver comprobante</span>
                  </a>
                )}
                <strong className="whitespace-nowrap">{formatSoles(transfer.amountCents)}</strong>
                {onRecordPayment && (
                  <button
                    className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--accent)] px-[var(--space-4)] font-bold text-[var(--bg)] hover:shadow-[var(--shadow)]"
                    onClick={() => onRecordPayment(transfer)}
                    type="button"
                  >
                    {transfer.status === 'PAID' ? 'Actualizar pago' : 'Registrar pago'}
                  </button>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}

      {state !== 'error' && state !== 'loading' && (
        <p className="mb-0 mt-[var(--space-4)] text-[var(--text)]">
          Se muestran como máximo n−1 transferencias, donde n es el número de
          participantes.
        </p>
      )}

    </section>
  )
}

export default SettlementList
