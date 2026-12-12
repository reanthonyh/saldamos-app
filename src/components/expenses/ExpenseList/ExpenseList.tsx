import ExpenseItem from '../ExpenseItem/ExpenseItem'
import type { ExpenseItemData } from '../../../domain/models'

interface ExpenseListProps {
  expenses: ExpenseItemData[]
  state: 'loading' | 'error' | 'ready'
  onRetry: () => void
  onDelete: (expenseId: string) => Promise<void>
  onAddExpense: () => void
}

function ExpenseList({ expenses, state, onRetry, onDelete, onAddExpense }: ExpenseListProps) {
  const newestFirst = [...expenses].sort(
    (left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt),
  )

  return (
    <section className="@container p-[clamp(var(--space-4),4vw,var(--space-6))]" aria-labelledby="expense-list-title">
      <div className="mb-[var(--space-4)] flex flex-wrap items-center justify-between gap-[var(--space-3)]">
        <h2 id="expense-list-title">Gastos</h2>
        <button className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--accent)] px-[var(--space-4)] font-bold text-[var(--bg)] hover:shadow-[var(--shadow)]" onClick={onAddExpense} type="button">
          Agregar gasto
        </button>
      </div>

      {state === 'loading' && (
        <ul className="flex list-none flex-col gap-[var(--space-3)] p-0" aria-label="Cargando gastos">
          {[0, 1, 2].map((row) => (
            <li className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-[var(--space-4)]" key={row} aria-hidden="true">
              <span className="block h-4 w-[min(100%,24rem)] animate-pulse rounded-[var(--radius-sm)] bg-[var(--surface-muted)] motion-reduce:animate-none" />
              <span className="block h-4 w-[min(70%,16rem)] animate-pulse rounded-[var(--radius-sm)] bg-[var(--surface-muted)] motion-reduce:animate-none" />
            </li>
          ))}
        </ul>
      )}

      {state === 'error' && (
        <div className="flex flex-col items-start gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-[var(--space-5)]" role="alert">
          <p className="m-0">No se pudieron cargar los gastos.</p>
          <button className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--accent)] px-[var(--space-4)] font-bold text-[var(--bg)] hover:shadow-[var(--shadow)]" onClick={onRetry} type="button">
            Reintentar
          </button>
        </div>
      )}

      {state === 'ready' && expenses.length === 0 && (
        <p className="flex flex-col items-start gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-[var(--space-5)]">Aún no hay gastos. Agrega el primero.</p>
      )}

      {state === 'ready' && expenses.length > 0 && (
        <ul className="flex list-none flex-col gap-[var(--space-3)] p-0">
          {newestFirst.map((expense) => (
            <ExpenseItem expense={expense} key={expense.id} onDelete={onDelete} />
          ))}
        </ul>
      )}
    </section>
  )
}

export default ExpenseList
