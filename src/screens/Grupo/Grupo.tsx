import { useCallback, useEffect, useState } from 'react'
import GroupHeader, { type GroupTab } from '../../components/groups/GroupHeader/GroupHeader'
import GroupNotFound from '../../components/groups/GroupNotFound/GroupNotFound'
import ExpenseList from '../../components/expenses/ExpenseList/ExpenseList'
import AddExpenseDialog from '../../components/expenses/AddExpenseDialog/AddExpenseDialog'
import BalanceSummary from '../../components/balances/BalanceSummary/BalanceSummary'
import SettlementList from '../../components/settlements/SettlementList/SettlementList'
import RecordSettlementDialog from '../../components/settlements/RecordSettlementDialog/RecordSettlementDialog'
import type {
  AddExpenseInput,
  ExpenseItemData,
  GroupDetails,
  ParticipantBalance,
  SettlementTransfer,
} from '../../domain/models'
import { GroupController } from '../../domain/controllers/group-controller'
import { ExpenseController } from '../../domain/controllers/expense-controller'
import { BalanceController } from '../../domain/controllers/balance-controller'
import { SettlementController } from '../../domain/controllers/settlement-controller'
import { SupabaseEdgeFunctionClient, SupabaseError } from '../../domain/controllers/supabase-client'
import { supabaseConfig } from '../../domain/config/supabase'
import './Grupo.css'

interface GrupoProps {
  code: string
  navigate: (to: string) => void
}

type LoadState = 'loading' | 'error' | 'ready'

// One client per domain layer, shared by the four controllers of the screen.
const client = new SupabaseEdgeFunctionClient(supabaseConfig)
const groupController = new GroupController(client)
const expenseController = new ExpenseController(client)
const balanceController = new BalanceController(client)
const settlementController = new SettlementController(client)

export default function Grupo({ code, navigate }: GrupoProps) {
  const [group, setGroup] = useState<GroupDetails | null>(null)
  const [groupState, setGroupState] = useState<LoadState>('loading')
  const [notFound, setNotFound] = useState(false)
  const [activeTab, setActiveTab] = useState<GroupTab>('expenses')

  const [expenses, setExpenses] = useState<ExpenseItemData[]>([])
  const [expensesState, setExpensesState] = useState<LoadState>('loading')
  const [balances, setBalances] = useState<ParticipantBalance[]>([])
  const [balancesState, setBalancesState] = useState<LoadState>('loading')
  const [settlements, setSettlements] = useState<SettlementTransfer[]>([])
  const [settlementsState, setSettlementsState] = useState<LoadState>('loading')

  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | undefined>()
  const [settlementTransfer, setSettlementTransfer] = useState<SettlementTransfer | null>(null)
  const [savingSettlement, setSavingSettlement] = useState(false)
  const [settlementSaveError, setSettlementSaveError] = useState<string | undefined>()
  const [copied, setCopied] = useState(false)

  const loadGroup = useCallback(async () => {
    console.log('[Grupo] loadGroup start', { code })
    setGroupState('loading')
    setNotFound(false)
    try {
      const details = await groupController.getGroup(code)
      console.log('[Grupo] loadGroup success', { code: details.code, participants: details.participants.length })
      setGroup(details)
      setGroupState('ready')
    } catch (error) {
      if (error instanceof SupabaseError && error.status === 404) {
        console.warn('[Grupo] loadGroup not found', { code })
        setNotFound(true)
        return
      }
      console.error('[Grupo] loadGroup error', error)
      setGroupState('error')
    }
  }, [code])

  const loadExpenses = useCallback(async () => {
    setExpensesState('loading')
    try {
      const list = await expenseController.listExpenses(code)
      setExpenses(list)
      setExpensesState('ready')
    } catch (error) {
      console.error('[Grupo] loadExpenses error', error)
      setExpensesState('error')
    }
  }, [code])

  const loadBalances = useCallback(async () => {
    setBalancesState('loading')
    try {
      const list = await balanceController.calculateBalances(code)
      setBalances(list)
      setBalancesState('ready')
    } catch (error) {
      console.error('[Grupo] loadBalances error', error)
      setBalancesState('error')
    }
  }, [code])

  const loadSettlements = useCallback(async () => {
    setSettlementsState('loading')
    try {
      const list = await settlementController.calculateSettlements(code)
      setSettlements(list)
      setSettlementsState('ready')
    } catch (error) {
      console.error('[Grupo] loadSettlements error', error)
      setSettlementsState('error')
    }
  }, [code])

  useEffect(() => {
    void loadGroup()
    void loadExpenses()
    void loadBalances()
    void loadSettlements()
  }, [loadGroup, loadExpenses, loadBalances, loadSettlements])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  const handleSaveExpense = useCallback(
    async (input: AddExpenseInput) => {
      if (saving) return
      setSaving(true)
      setSaveError(undefined)
      try {
        // amountCents reaches the controller as an integer: the dialog already
        // converted "12.50" into 1250 cents.
        await expenseController.addExpense(input, code)
        setDialogOpen(false)
        await Promise.all([loadExpenses(), loadBalances(), loadSettlements()])
      } catch (error) {
        console.error('[Grupo] handleSaveExpense error', error)
        setSaveError(
          error instanceof Error ? error.message : 'No se pudo guardar el gasto. Inténtalo de nuevo.',
        )
      } finally {
        setSaving(false)
      }
    },
    [code, saving, loadExpenses, loadBalances, loadSettlements],
  )

  const handleRecordSettlementPayment = useCallback(
    async (imageFile: File | null) => {
      if (savingSettlement || !settlementTransfer) return
      setSavingSettlement(true)
      setSettlementSaveError(undefined)
      try {
        // The controller uploads the receipt (when picked) and then creates
        // or updates the persisted settlement as PAID with its public URL.
        await settlementController.recordSettlementPayment(
          {
            fromParticipantId: settlementTransfer.fromParticipantId,
            toParticipantId: settlementTransfer.toParticipantId,
            amountCents: settlementTransfer.amountCents,
            settlementId: settlementTransfer.settlementId,
            imageFile,
          },
          code,
        )
        setSettlementTransfer(null)
        await loadSettlements()
      } catch (error) {
        console.error('[Grupo] handleRecordSettlementPayment error', error)
        setSettlementSaveError(
          error instanceof Error
            ? error.message
            : 'No se pudo registrar el pago. Inténtalo de nuevo.',
        )
      } finally {
        setSavingSettlement(false)
      }
    },
    [code, savingSettlement, settlementTransfer, loadSettlements],
  )

  const handleDeleteExpense = useCallback(
    async (expenseId: string) => {
      await expenseController.deleteExpense(expenseId, code)
      await Promise.all([loadExpenses(), loadBalances(), loadSettlements()])
    },
    [code, loadExpenses, loadBalances, loadSettlements],
  )

  const handleCopyCode = useCallback((value: string) => {
    if (!navigator.clipboard) return
    void navigator.clipboard
      .writeText(value)
      .then(() => setCopied(true))
      .catch((error: unknown) => console.error('[Grupo] copy code error', error))
  }, [])

  const handleTabChange = useCallback((tab: GroupTab) => setActiveTab(tab), [])

  if (notFound) {
    return (
      <section className="grupo">
        <GroupNotFound />
      </section>
    )
  }

  if (groupState === 'error') {
    return (
      <section className="grupo">
        <div className="grupo__state" role="alert">
          <p>No se pudo cargar el grupo.</p>
          <button onClick={() => void loadGroup()} type="button">
            Reintentar
          </button>
        </div>
      </section>
    )
  }

  if (groupState === 'loading' || !group) {
    return (
      <section className="grupo">
        <div className="grupo__skeleton" aria-label="Cargando grupo" aria-busy="true" />
      </section>
    )
  }

  return (
    <section className="grupo">
      <GroupHeader
        activeTab={activeTab}
        groupCode={group.code}
        groupName={group.name}
        onCopyCode={handleCopyCode}
        onTabChange={handleTabChange}
      />
      {copied && (
        <p className="grupo__copied" role="status">
          Código copiado
        </p>
      )}

      <div className="grupo__body">
        {activeTab === 'expenses' && (
          <ExpenseList
            expenses={expenses}
            onAddExpense={() => {
              setSaveError(undefined)
              setDialogOpen(true)
            }}
            onDelete={handleDeleteExpense}
            onRetry={() => void loadExpenses()}
            state={expensesState}
          />
        )}

        {activeTab === 'balances' && (
          <BalanceSummary
            balances={balances}
            onRetry={() => void loadBalances()}
            state={balancesState}
          />
        )}

        {activeTab === 'settlement' && (
          <SettlementList
            onRecordPayment={(transfer) => {
              setSettlementSaveError(undefined)
              setSettlementTransfer(transfer)
            }}
            onRetry={() => void loadSettlements()}
            state={settlementsState}
            transfers={settlements}
          />
        )}
      </div>

      <button className="grupo__back" onClick={() => navigate('/')} type="button">
        Volver al inicio
      </button>

      <AddExpenseDialog
        onClose={() => setDialogOpen(false)}
        onSave={(input) => void handleSaveExpense(input)}
        open={dialogOpen}
        participants={group.participants}
        saving={saving}
        serverError={saveError}
      />

      <RecordSettlementDialog
        onClose={() => setSettlementTransfer(null)}
        onSave={(imageFile) => void handleRecordSettlementPayment(imageFile)}
        open={settlementTransfer !== null}
        saving={savingSettlement}
        serverError={settlementSaveError}
        transfer={settlementTransfer}
      />
    </section>
  )
}
