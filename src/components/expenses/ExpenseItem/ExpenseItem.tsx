import { useState } from 'react'
import type { ExpenseItemData } from '../../../domain/models'
import { formatSoles } from '../../../domain/utils/format-soles'

export type { ExpenseItemData } from '../../../domain/models'

interface ExpenseItemProps {
  expense: ExpenseItemData
  onDelete: (expenseId: string) => Promise<void>
}

function ExpenseItem({ expense, onDelete }: ExpenseItemProps) {
  const [deleting, setDeleting] = useState(false)
  const [deleteFailed, setDeleteFailed] = useState(false)

  async function handleDelete() {
    if (!window.confirm('¿Eliminar este gasto? Los saldos se recalcularán.')) return

    setDeleting(true)
    setDeleteFailed(false)
    try {
      await onDelete(expense.id)
    } catch {
      setDeleteFailed(true)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <li className="@container flex flex-wrap items-center gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-[var(--space-4)]">
      <div className="min-w-0 flex-[1_1_auto] text-left">
        <h3 className="m-0 break-words">{expense.description}</h3>
        <p className="mt-[var(--space-1)] mb-0 break-words">
          Pagó {expense.payerName} · dividido entre {expense.participantCount}
        </p>
        <p className="mt-[var(--space-1)] mb-0 break-words">
          Creado por {expense.createdByName} ·{' '}
          <time dateTime={expense.createdAt}>
            {new Date(expense.createdAt).toLocaleString('es-PE')}
          </time>
        </p>
        {deleteFailed && (
          <p className="mt-[var(--space-1)] mb-0 break-words text-[var(--danger)]" role="alert">
            No se pudo eliminar el gasto. Inténtalo de nuevo.
          </p>
        )}
      </div>
      <strong className="whitespace-nowrap text-[var(--text-h)]">{formatSoles(expense.amountCents)}</strong>
      <button
        className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-4)] font-bold text-[var(--text-h)] hover:border-[var(--accent-border)] hover:shadow-[var(--shadow)] disabled:cursor-not-allowed disabled:opacity-60"
        disabled={deleting}
        onClick={() => void handleDelete()}
        type="button"
      >
        {deleting ? 'Eliminando…' : 'Eliminar'}
      </button>
    </li>
  )
}

export default ExpenseItem
