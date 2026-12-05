import './GroupHeader.css'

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
  return (
    <div className="group-header-container">
      <header className="group-header">
        <div className="group-header__identity">
          <h1>{groupName}</h1>
          <div className="group-header__code">
            <span>{groupCode}</span>
            <button type="button" onClick={() => onCopyCode(groupCode)}>
              Copiar código
            </button>
          </div>
        </div>
        {canManageGroup && onRegenerateCode && onDelegateLeadership && (
          <div className="group-header__admin-actions">
            <button type="button" onClick={onRegenerateCode}>
              Regenerar código
            </button>
            <button type="button" onClick={onDelegateLeadership}>
              Delegar liderazgo
            </button>
          </div>
        )}
        <nav className="group-header__tabs" aria-label="Secciones del grupo" role="tablist">
          {tabs.map((tab) => (
            <button
              aria-selected={activeTab === tab.id}
              className="group-header__tab"
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              role="tab"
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
