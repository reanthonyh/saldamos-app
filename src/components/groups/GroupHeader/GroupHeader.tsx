import { useRef, type KeyboardEvent } from 'react'

export type GroupTab = 'expenses' | 'balances' | 'settlement'

interface GroupHeaderProps {
  groupName: string
  groupCode: string
  activeTab: GroupTab
  canManageGroup?: boolean
  onTabChange: (tab: GroupTab) => void
  onCopyCode: (code: string) => void
  onRegenerateCode?: () => void
  onDelegateLeadership?: () => void
}

const tabs: { id: GroupTab; label: string }[] = [
  { id: 'expenses', label: 'Gastos' },
  { id: 'balances', label: 'Saldos' },
  { id: 'settlement', label: 'Liquidar' },
]

function GroupHeader({
  groupName,
  groupCode,
  activeTab,
  canManageGroup = false,
  onTabChange,
  onCopyCode,
  onRegenerateCode,
  onDelegateLeadership,
}: GroupHeaderProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex: number
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % tabs.length
        break
      case 'ArrowLeft':
        nextIndex = (currentIndex - 1 + tabs.length) % tabs.length
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = tabs.length - 1
        break
      default:
        return
    }

    event.preventDefault()
    tabRefs.current[nextIndex]?.focus()
    onTabChange(tabs[nextIndex].id)
  }

  return (
    <div className="@container">
      <header className="flex flex-col gap-[var(--space-4)] border-b border-[var(--border)] p-[clamp(var(--space-4),4vw,var(--space-6))] @[48rem]:flex-row @[48rem]:items-end">
        <div className="flex min-w-0 flex-col gap-[var(--space-2)] @[48rem]:flex-[1_1_auto]">
          <h1 className="break-words">{groupName}</h1>
          <div className="flex min-w-0 flex-wrap items-center gap-[var(--space-2)] font-[family-name:var(--mono)] text-[var(--text)]">
            <span className="min-w-0 max-w-full break-all">{groupCode}</span>
            <button className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-3)] font-[family-name:var(--sans)] text-[var(--text-h)] hover:border-[var(--accent-border)]" type="button" onClick={() => onCopyCode(groupCode)}>
              Copiar código
            </button>
          </div>
        </div>
        {canManageGroup && onRegenerateCode && onDelegateLeadership && (
          <div className="flex flex-wrap gap-[var(--space-2)]">
            <button className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-3)] text-[var(--text-h)] hover:border-[var(--accent-border)] hover:shadow-[var(--shadow)]" type="button" onClick={onRegenerateCode}>
              Regenerar código
            </button>
            <button className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-3)] text-[var(--text-h)] hover:border-[var(--accent-border)] hover:shadow-[var(--shadow)]" type="button" onClick={onDelegateLeadership}>
              Delegar liderazgo
            </button>
          </div>
        )}
        <nav className="flex flex-wrap gap-[var(--space-2)]" aria-label="Secciones del grupo" role="tablist">
          {tabs.map((tab, index) => (
            <button
              aria-selected={activeTab === tab.id}
              aria-controls="group-tab-panel"
              className="min-h-11 flex-[0_1_7rem] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-3)] text-[var(--text-h)] hover:border-[var(--accent-border)] aria-selected:border-[var(--accent)] aria-selected:bg-[var(--accent-bg)] aria-selected:font-bold @[48rem]:flex-[0_1_auto]"
              id={`group-tab-${tab.id}`}
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              ref={(element) => {
                tabRefs.current[index] = element
              }}
              role="tab"
              tabIndex={activeTab === tab.id ? 0 : -1}
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>
    </div>
  )
}

export default GroupHeader
