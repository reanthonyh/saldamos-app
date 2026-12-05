import { useState } from 'react'
import './ExpenseItem.css'

export interface ExpenseItemData {
  id: string
  description: string
  payerName: string
  amountCents: number
  participantCount: number
  createdByName: string
  createdAt: string
}

interface ExpenseItemProps {
  expense: ExpenseItemData
  onDelete: (expenseId: string) => Promise<void>
}

function formatSoles(amountCents: number) {
  const absoluteCents = Math.abs(amountCents)
  const soles = Math.floor(absoluteCents / 100).toLocaleString('es-PE')
  const cents = String(absoluteCents % 100).padStart(2, '0')
  return `S/ ${soles}.${cents}`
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
    <li className="expense-item">
      <div className="expense-item__details">
        <h3>{expense.description}</h3>
        <p>
          Pagó {expense.payerName} · dividido entre {expense.participantCount}
        </p>
        <p>
          Creado por {expense.createdByName} ·{' '}
          <time dateTime={expense.createdAt}>
            {new Date(expense.createdAt).toLocaleString('es-PE')}
          </time>
        </p>
        {deleteFailed && (
          <p className="expense-item__error" role="alert">
            No se pudo eliminar el gasto. Inténtalo de nuevo.
          </p>
        )}
      </div>
      <strong className="expense-item__amount">{formatSoles(expense.amountCents)}</strong>
      <button
        className="expense-item__delete"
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
