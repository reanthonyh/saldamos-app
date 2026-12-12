import { useCallback, useEffect, useState } from 'react'
import GroupHeader, { type GroupTab } from '../components/groups/GroupHeader/GroupHeader'
import GroupNotFound from '../components/groups/GroupNotFound/GroupNotFound'
import ExpenseList from '../components/expenses/ExpenseList/ExpenseList'
import AddExpenseDialog from '../components/expenses/AddExpenseDialog/AddExpenseDialog'
import BalanceSummary from '../components/balances/BalanceSummary/BalanceSummary'
import SettlementList from '../components/settlements/SettlementList/SettlementList'
import RecordSettlementDialog from '../components/settlements/RecordSettlementDialog/RecordSettlementDialog'
import type {
  AddExpenseInput,
  ExpenseItemData,
  GroupDetails,
  ParticipantBalance,
  SettlementTransfer,
} from '../domain/models'
import { GroupController } from '../domain/controllers/group-controller'
import { ExpenseController } from '../domain/controllers/expense-controller'
import { BalanceController } from '../domain/controllers/balance-controller'
import { SettlementController } from '../domain/controllers/settlement-controller'
import { SupabaseEdgeFunctionClient, SupabaseError } from '../domain/controllers/supabase-client'
import { supabaseConfig } from '../domain/config/supabase'
import { computeParticipantBalanceViews } from '../domain/utils/participant-balance'

interface GroupPageProps {
  code: string
  navigate: (to: string) => void
}

type LoadState = 'loading' | 'error' | 'ready'

const client = new SupabaseEdgeFunctionClient(supabaseConfig)
const groupController = new GroupController(client)
const expenseController = new ExpenseController(client)
const balanceController = new BalanceController(client)
const settlementController = new SettlementController(client)

const SAVE_ERROR = 'No se pudo guardar el gasto. Tus datos siguen aquí, inténtalo de nuevo.'

export default function GroupPage({ code, navigate }: GroupPageProps) {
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
  const [participantsPanelOpen, setParticipantsPanelOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  const [settlementTransfer, setSettlementTransfer] = useState<SettlementTransfer | null>(null)
  const [savingSettlement, setSavingSettlement] = useState(false)
  const [settlementSaveError, setSettlementSaveError] = useState<string>()

  const loadGroup = useCallback(async () => {
    try {
      setGroup(await groupController.getGroup(code))
      setGroupState('ready')
    } catch (error) {
      if (error instanceof SupabaseError && error.status === 404) {
        setNotFound(true)
        return
      }
      console.error('[GroupPage] loadGroup error', error)
      setGroupState('error')
    }
  }, [code])

  const loadExpenses = useCallback(async () => {
    try {
      setExpenses(await expenseController.listExpenses(code))
      setExpensesState('ready')
    } catch (error) {
      console.error('[GroupPage] loadExpenses error', error)
      setExpensesState('error')
    }
  }, [code])

  const loadBalances = useCallback(async () => {
    try {
      setBalances(await balanceController.calculateBalances(code))
      setBalancesState('ready')
    } catch (error) {
      console.error('[GroupPage] loadBalances error', error)
      setBalancesState('error')
    }
  }, [code])

  const loadSettlements = useCallback(async () => {
    try {
      setSettlements(await settlementController.calculateSettlements(code))
      setSettlementsState('ready')
    } catch (error) {
      console.error('[GroupPage] loadSettlements error', error)
      setSettlementsState('error')
    }
  }, [code])

  useEffect(() => {
    let active = true

    void groupController.getGroup(code).then((details) => {
      if (!active) return
      setGroup(details)
      setGroupState('ready')
    }).catch((error: unknown) => {
      if (!active) return
      if (error instanceof SupabaseError && error.status === 404) {
        setNotFound(true)
        return
      }
      console.error('[GroupPage] loadGroup error', error)
      setGroupState('error')
    })

    void expenseController.listExpenses(code).then((items) => {
      if (!active) return
      setExpenses(items)
      setExpensesState('ready')
    }).catch((error: unknown) => {
      if (!active) return
      console.error('[GroupPage] loadExpenses error', error)
      setExpensesState('error')
    })

    void balanceController.calculateBalances(code).then((items) => {
      if (!active) return
      setBalances(items)
      setBalancesState('ready')
    }).catch((error: unknown) => {
      if (!active) return
      console.error('[GroupPage] loadBalances error', error)
      setBalancesState('error')
    })

    void settlementController.calculateSettlements(code).then((items) => {
      if (!active) return
      setSettlements(items)
      setSettlementsState('ready')
    }).catch((error: unknown) => {
      if (!active) return
      console.error('[GroupPage] loadSettlements error', error)
      setSettlementsState('error')
    })

    return () => {
      active = false
    }
  }, [code])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setParticipantsPanelOpen(false)
    }

    if (participantsPanelOpen) {
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }
  }, [participantsPanelOpen])

  const handleSaveExpense = useCallback(
    async (input: AddExpenseInput) => {
      if (saving) return

      setSaving(true)
      setSaveError(undefined)
      try {
        await expenseController.addExpense(input, code)
        setDialogOpen(false)
        await Promise.all([loadExpenses(), loadBalances(), loadSettlements()])
      } catch (error) {
        console.error('[GroupPage] handleSaveExpense error', error)
        setSaveError(SAVE_ERROR)
      } finally {
        setSaving(false)
      }
    },
    [code, loadBalances, loadExpenses, loadSettlements, saving],
  )

  const handleRecordSettlementPayment = useCallback(
    async (imageFile: File | null) => {
      if (savingSettlement || !settlementTransfer) return

      setSavingSettlement(true)
      setSettlementSaveError(undefined)
      try {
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
        console.error('[GroupPage] handleRecordSettlementPayment error', error)
        setSettlementSaveError(
          error instanceof Error
            ? error.message
            : 'No se pudo registrar el pago. Inténtalo de nuevo.',
        )
      } finally {
        setSavingSettlement(false)
      }
    },
    [code, loadSettlements, savingSettlement, settlementTransfer],
  )

  const handleDeleteExpense = useCallback(
    async (expenseId: string) => {
      try {
        await expenseController.deleteExpense(expenseId, code)
        await Promise.all([loadExpenses(), loadBalances(), loadSettlements()])
      } catch (error) {
        console.error('[GroupPage] handleDeleteExpense error', error)
        throw error
      }
    },
    [code, loadBalances, loadExpenses, loadSettlements],
  )

  const handleCopyCode = useCallback((value: string) => {
    if (!navigator.clipboard) {
      console.warn('[GroupPage] Clipboard API is unavailable')
      return
    }

    void navigator.clipboard.writeText(value).catch((error: unknown) => {
      console.error('[GroupPage] copy code error', error)
    })
  }, [])

  if (notFound) {
    return (
      <section className="mx-auto w-full max-w-[60rem]">
        <GroupNotFound />
      </section>
    )
  }

  if (groupState === 'error') {
    return (
      <section className="mx-auto flex w-full max-w-[60rem] flex-col gap-[var(--space-5)] p-[clamp(var(--space-4),5vw,var(--space-6))]">
        <div
          className="flex flex-col items-start gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--danger)] bg-[var(--surface)] p-[var(--space-5)]"
          role="alert"
        >
          <p className="m-0">No se pudo cargar el grupo.</p>
          <button
            className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-4)] text-[var(--text-h)]"
            onClick={() => {
              setNotFound(false)
              setGroupState('loading')
              void loadGroup()
            }}
            type="button"
          >
            Reintentar
          </button>
        </div>
      </section>
    )
  }

  if (groupState === 'loading' || !group) {
    return (
      <section className="mx-auto w-full max-w-[60rem] p-[clamp(var(--space-4),5vw,var(--space-6))]">
        <div
          aria-busy="true"
          aria-label="Cargando grupo"
          className="h-48 animate-pulse rounded-[var(--radius-md)] bg-[var(--surface-muted)] motion-reduce:animate-none"
        />
      </section>
    )
  }

  return (
    <section className="mx-auto flex w-full max-w-[60rem] flex-col gap-[var(--space-5)] p-[clamp(var(--space-4),5vw,var(--space-6))]">
      <GroupHeader
        activeTab={activeTab}
        groupCode={group.code}
        groupName={group.name}
        onCopyCode={handleCopyCode}
        onTabChange={setActiveTab}
      />

      <button
        className="min-h-11 self-start rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-4)] text-[var(--text-h)] hover:border-[var(--accent-border)]"
        onClick={() => setParticipantsPanelOpen(true)}
        type="button"
      >
        Participantes
      </button>

      <div
        aria-labelledby={`group-tab-${activeTab}`}
        id="group-tab-panel"
        role="tabpanel"
        tabIndex={0}
      >
        {activeTab === 'expenses' && (
          <ExpenseList
            expenses={expenses}
            onAddExpense={() => {
              setSaveError(undefined)
              setDialogOpen(true)
            }}
            onDelete={handleDeleteExpense}
            onRetry={() => {
              setExpensesState('loading')
              void loadExpenses()
            }}
            state={expensesState}
          />
        )}

        {activeTab === 'balances' && (
          <BalanceSummary
            balances={computeParticipantBalanceViews(balances, settlements)}
            onRetry={() => {
              setBalancesState('loading')
              void loadBalances()
            }}
            state={balancesState}
          />
        )}

        {activeTab === 'settlement' && (
          <SettlementList
            onRecordPayment={(transfer) => {
              setSettlementSaveError(undefined)
              setSettlementTransfer(transfer)
            }}
            onRetry={() => {
              setSettlementsState('loading')
              void loadSettlements()
            }}
            state={settlementsState}
            transfers={settlements}
          />
        )}
      </div>

      <button
        className="min-h-11 self-start rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-4)] text-[var(--text-h)] hover:border-[var(--accent-border)]"
        onClick={() => navigate('/')}
        type="button"
      >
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

      {participantsPanelOpen && (
        <>
          <div
            className="fixed inset-0 z-[20] bg-[var(--overlay)]"
            onClick={() => setParticipantsPanelOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="fixed right-0 top-0 bottom-0 z-[30] w-[min(100%,28rem)] border-l border-[var(--border)] bg-[var(--surface)] p-[var(--space-6)] shadow-[var(--shadow)]"
            role="region"
            aria-labelledby="group-participants-title"
          >
            <h2 id="group-participants-title" className="mt-0 mb-[var(--space-4)] text-[var(--text-h)]">
              Participantes
            </h2>
            <ul className="mt-[var(--space-4)] flex list-none flex-col gap-[var(--space-2)] p-0">
              {group.participants.map((participant) => (
                <li
                  key={participant.id}
                  className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] p-[var(--space-3)]"
                >
                  <p className="m-0 text-[var(--text-h)]">{participant.name}</p>
                </li>
              ))}
            </ul>
            <button
              className="mt-[var(--space-5)] min-h-11 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-4)] text-[var(--text-h)] hover:border-[var(--accent-border)]"
              onClick={() => setParticipantsPanelOpen(false)}
              type="button"
            >
              Cerrar
            </button>
          </aside>
        </>
      )}
    </section>
  )
}
