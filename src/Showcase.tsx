import { useState } from 'react'
import AddExpenseDialog from './components/expenses/AddExpenseDialog/AddExpenseDialog'
import ExpenseItem from './components/expenses/ExpenseItem/ExpenseItem'
import ExpenseList from './components/expenses/ExpenseList/ExpenseList'
import BalanceSummary from './components/balances/BalanceSummary/BalanceSummary'
import GroupHeader, { type GroupTab } from './components/groups/GroupHeader/GroupHeader'
import GroupNotFound from './components/groups/GroupNotFound/GroupNotFound'
import HomeScreen from './components/groups/HomeScreen/HomeScreen'
import SettlementList from './components/settlements/SettlementList/SettlementList'
import './Showcase.css'

const participants = [
  { id: 'camila', name: 'Camila' },
  { id: 'diego', name: 'Diego' },
  { id: 'lucia', name: 'Lucía' },
]

const expenses = [
  {
    id: 'expense-market',
    description: 'Compra para la cena',
    payerName: 'Camila',
    amountCents: 18000,
    participantCount: 3,
    createdByName: 'Camila',
    createdAt: '2026-12-08T19:30:00-05:00',
  },
  {
    id: 'expense-taxi',
    description: 'Taxi al alojamiento',
    payerName: 'Diego',
    amountCents: 6000,
    participantCount: 2,
    createdByName: 'Diego',
    createdAt: '2026-12-08T21:15:00-05:00',
  },
  {
    id: 'expense-breakfast',
    description: 'Desayuno',
    payerName: 'Lucía',
    amountCents: 6000,
    participantCount: 3,
    createdByName: 'Camila',
    createdAt: '2026-12-09T08:00:00-05:00',
  },
]

const balances = [
  {
    participantId: 'camila',
    participantName: 'Camila',
    amountPaidCents: 18000,
    amountConsumedCents: 6000,
  },
  {
    participantId: 'diego',
    participantName: 'Diego',
    amountPaidCents: 6000,
    amountConsumedCents: 14000,
  },
  {
    participantId: 'lucia',
    participantName: 'Lucía',
    amountPaidCents: 6000,
    amountConsumedCents: 10000,
  },
]

const transfers = [
  { id: 'transfer-diego', debtorName: 'Diego', creditorName: 'Camila', amountCents: 8000 },
  { id: 'transfer-lucia', debtorName: 'Lucía', creditorName: 'Camila', amountCents: 4000 },
]

function Showcase() {
  const [activeTab, setActiveTab] = useState<GroupTab>('expenses')
  const [dialogOpen, setDialogOpen] = useState(false)

  return (
    <div className="showcase">
      <header className="showcase__intro">
        <p>Vista previa de componentes</p>
        <h1>Saldamos</h1>
      </header>

      <section className="showcase__section">
        <h2 className="showcase__title">Inicio</h2>
        <HomeScreen
          recentGroups={[
            { code: 'VIAJE26', name: 'Viaje a Cusco' },
            { code: 'CENA123', name: 'Cena de equipo' },
          ]}
          creating={false}
          joining={false}
          onCreateGroup={() => undefined}
          onJoinGroup={() => undefined}
          onOpenRecentGroup={() => undefined}
        />
      </section>

      <section className="showcase__section">
        <h2 className="showcase__title">Encabezado del grupo</h2>
        <GroupHeader
          groupName="Viaje a Cusco"
          groupCode="VIAJE26"
          activeTab={activeTab}
          canManageGroup
          onTabChange={setActiveTab}
          onCopyCode={() => undefined}
          onRegenerateCode={() => undefined}
          onDelegateLeadership={() => undefined}
        />
      </section>

      <section className="showcase__section">
        <h2 className="showcase__title">Lista de gastos</h2>
        <ExpenseList
          expenses={expenses}
          state="ready"
          onRetry={() => undefined}
          onDelete={async () => undefined}
          onAddExpense={() => setDialogOpen(true)}
        />
        <button
          className="showcase__dialog-trigger"
          onClick={() => setDialogOpen(true)}
          type="button"
        >
          Ver formulario para agregar gasto
        </button>
      </section>

      <section className="showcase__section">
        <h2 className="showcase__title">Gasto individual</h2>
        <ExpenseItem
          expense={expenses[0]}
          onDelete={async () => undefined}
        />
      </section>

      <section className="showcase__section">
        <h2 className="showcase__title">Saldos</h2>
        <BalanceSummary balances={balances} state="ready" onRetry={() => undefined} />
      </section>

      <section className="showcase__section">
        <h2 className="showcase__title">Liquidación</h2>
        <SettlementList transfers={transfers} state="ready" onRetry={() => undefined} />
      </section>

      <section className="showcase__section">
        <h2 className="showcase__title">Grupo no encontrado</h2>
        <GroupNotFound />
      </section>

      <AddExpenseDialog
        open={dialogOpen}
        participants={participants}
        saving={false}
        onClose={() => setDialogOpen(false)}
        onSave={() => setDialogOpen(false)}
      />
    </div>
  )
}

export default Showcase
