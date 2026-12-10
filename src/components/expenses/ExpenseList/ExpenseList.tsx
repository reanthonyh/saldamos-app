import ExpenseItem from '../ExpenseItem/ExpenseItem'
import type { ExpenseItemData } from '../../../domain/models'
import './ExpenseList.css'

interface ExpenseListProps {
  expenses: ExpenseItemData[]
  state: 'loading' | 'error' | 'ready'
  onRetry: () => void
  onDelete: (expenseId: string) => Promise<void>
  onAddExpense: () => void
}

function ExpenseList({ expenses, state, onRetry, onDelete, onAddExpense }: ExpenseListProps) {
  return (
    <section className="expense-list" aria-labelledby="expense-list-title">
      <div className="expense-list__heading">
        <h2 id="expense-list-title">Gastos</h2>
        <button className="expense-list__add" onClick={onAddExpense} type="button">
          Agregar gasto
        </button>
      </div>

      {state === 'loading' && (
        <ul className="expense-list__items" aria-label="Cargando gastos">
          {[0, 1, 2].map((row) => (
            <li className="expense-list__skeleton" key={row} aria-hidden="true">
              <span />
              <span />
            </li>
          ))}
        </ul>
      )}

      {state === 'error' && (
        <div className="expense-list__state" role="alert">
          <p>No se pudieron cargar los gastos.</p>
          <button className="expense-list__retry" onClick={onRetry} type="button">
            Reintentar
          </button>
        </div>
      )}

      {state === 'ready' && expenses.length === 0 && (
        <p className="expense-list__state">Aún no hay gastos. Agrega el primero.</p>
      )}

      {state === 'ready' && expenses.length > 0 && (
        <ul className="expense-list__items">
          {expenses.map((expense) => (
            <ExpenseItem expense={expense} key={expense.id} onDelete={onDelete} />
          ))}
        </ul>
      )}
    </section>
  )
}

export default ExpenseList
