import { useState, type FormEvent } from 'react'
import type { RecentGroup, CreateGroupInput } from '../../../domain/models'

export type { RecentGroup, CreateGroupInput } from '../../../domain/models'

interface HomeScreenProps {
  recentGroups: RecentGroup[]
  creating: boolean
  joining: boolean
  createError?: string
  joinError?: string
  deleteGroupError?: string
  deletingGroupCode?: string
  onCreateGroup: (input: CreateGroupInput) => void
  onJoinGroup: (code: string) => void
  onOpenRecentGroup: (code: string) => void
  onDeleteRecentGroup: (code: string) => void
  onClearCreateError?: () => void
  onClearJoinError?: () => void
}

function HomeScreen({
  recentGroups,
  creating,
  joining,
  createError,
  joinError,
  deleteGroupError,
  deletingGroupCode,
  onCreateGroup,
  onJoinGroup,
  onOpenRecentGroup,
  onDeleteRecentGroup,
  onClearCreateError,
  onClearJoinError,
}: HomeScreenProps) {
  const [groupName, setGroupName] = useState('')
  const [participants, setParticipants] = useState(['', ''])
  const [groupCode, setGroupCode] = useState('')
  const [createAttempted, setCreateAttempted] = useState(false)
  const [joinAttempted, setJoinAttempted] = useState(false)

  const cleanedParticipants = participants.map((name) => name.trim()).filter(Boolean)
  const nameError = !groupName.trim() && (createAttempted || groupName.length > 0)
  const participantError =
    cleanedParticipants.length < 2 && (createAttempted || cleanedParticipants.length > 0)
  const codeError = !groupCode.trim() && (joinAttempted || groupCode.length > 0)
  const joinDescribedBy =
    [codeError ? 'join-code-error' : null, joinError ? 'join-server-error' : null]
      .filter((id): id is string => id !== null)
      .join(' ') || undefined

  function updateParticipant(index: number, name: string) {
    setParticipants((current) =>
      current.map((participant, participantIndex) =>
        participantIndex === index ? name : participant,
      ),
    )
  }

  function handleCreateGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (creating) return

    setCreateAttempted(true)
    onClearCreateError?.()
    if (!groupName.trim() || cleanedParticipants.length < 2) return

    onCreateGroup({ name: groupName.trim(), participants: cleanedParticipants })
  }

  function handleJoinGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (joining) return

    setJoinAttempted(true)
    onClearJoinError?.()
    if (!groupCode.trim()) return

    onJoinGroup(groupCode.trim())
  }

  function handleDeleteRecentGroup(group: RecentGroup) {
    const confirmed = window.confirm(
      `¿Eliminar permanentemente el grupo "${group.name}"? Se borrarán sus participantes, gastos, divisiones y liquidaciones. Los comprobantes adjuntos permanecerán en Storage. Esta acción no se puede deshacer.`,
    )
    if (confirmed) onDeleteRecentGroup(group.code)
  }

  return (
    <main className="mx-auto w-full max-w-[72rem] @container p-[clamp(var(--space-4),5vw,var(--space-7))]">
      <header className="mb-[var(--space-6)] text-center">
        <h1>Saldamos</h1>
      </header>

      <div className="flex flex-wrap gap-[var(--space-4)] @[48rem]:gap-[var(--space-5)]">
        <section className="min-w-0 flex-[1_1_20rem] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-[clamp(var(--space-4),3cqi,var(--space-6))]" aria-labelledby="create-group-title">
          <h2 id="create-group-title">Crear grupo</h2>
          <form className="mt-[var(--space-4)] flex flex-col gap-[var(--space-3)]" onSubmit={handleCreateGroup} noValidate>
            <label className="flex flex-col gap-[var(--space-1)] font-semibold text-[var(--text-h)]">
              <span>Nombre del grupo</span>
              <input
                autoComplete="off"
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
                className="min-h-11 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] px-[var(--space-3)] py-[var(--space-2)] text-[var(--text-h)]"
                aria-invalid={nameError}
                aria-describedby={
                  [nameError ? 'create-name-error' : null, createError ? 'create-server-error' : null]
                    .filter((id): id is string => id !== null)
                    .join(' ') || undefined
                }
              />
            </label>
            {nameError && (
              <p className="m-0 text-[var(--danger)]" id="create-name-error" role="alert">
                Ponle un nombre al grupo.
              </p>
            )}

            <fieldset className="flex min-w-0 flex-col gap-[var(--space-3)] border-0 p-0">
              <legend className="mb-[var(--space-2)] font-bold text-[var(--text-h)]">Participantes</legend>
              {participants.map((participant, index) => (
                <label className="flex flex-col gap-[var(--space-1)] font-semibold text-[var(--text-h)]" key={index}>
                  <span>Participante {index + 1}</span>
                  <input
                    autoComplete="off"
                    className="min-h-11 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] px-[var(--space-3)] py-[var(--space-2)] text-[var(--text-h)]"
                    value={participant}
                    onChange={(event) => updateParticipant(index, event.target.value)}
                    aria-invalid={participantError}
                    aria-describedby={participantError ? 'create-participants-error' : undefined}
                  />
                </label>
              ))}
              {participantError && (
                <p className="m-0 text-[var(--danger)]" id="create-participants-error" role="alert">
                  Agrega al menos dos participantes.
                </p>
              )}
              <button
                className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--accent-bg)] px-[var(--space-4)] py-[var(--space-2)] font-bold text-[var(--text-h)] transition-[background-color,border-color] duration-150 hover:border-[var(--accent-border)] hover:shadow-[var(--shadow)] disabled:cursor-not-allowed disabled:opacity-60"
                type="button"
                onClick={() => setParticipants((current) => [...current, ''])}
              >
                Agregar participante
              </button>
            </fieldset>

            {createError && (
              <p className="m-0 text-[var(--danger)]" id="create-server-error" role="alert">
                {createError}
              </p>
            )}
            <button className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--accent)] px-[var(--space-4)] py-[var(--space-2)] font-bold text-[var(--bg)] transition-[background-color,border-color] duration-150 hover:border-[var(--accent-border)] hover:shadow-[var(--shadow)] disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={creating} aria-busy={creating}>
              {creating ? 'Creando…' : 'Crear grupo'}
            </button>
          </form>
        </section>

        <section className="min-w-0 flex-[1_1_20rem] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-[clamp(var(--space-4),3cqi,var(--space-6))]" aria-labelledby="join-group-title">
          <h2 id="join-group-title">Entrar a un grupo</h2>
          <form className="mt-[var(--space-4)] flex flex-col gap-[var(--space-3)]" onSubmit={handleJoinGroup} noValidate>
            <label className="flex flex-col gap-[var(--space-1)] font-semibold text-[var(--text-h)]">
              <span>Código del grupo</span>
              <input
                autoComplete="off"
                value={groupCode}
                onChange={(event) => setGroupCode(event.target.value)}
                className="min-h-11 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] px-[var(--space-3)] py-[var(--space-2)] text-[var(--text-h)]"
                aria-invalid={codeError}
                aria-describedby={joinDescribedBy}
              />
            </label>
            {codeError && (
              <p className="m-0 text-[var(--danger)]" id="join-code-error" role="alert">
                Escribe el código del grupo.
              </p>
            )}
            {joinError && (
              <p className="m-0 text-[var(--danger)]" id="join-server-error" role="alert">
                {joinError}
              </p>
            )}
            <button className="min-h-11 rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--accent)] px-[var(--space-4)] py-[var(--space-2)] font-bold text-[var(--bg)] transition-[background-color,border-color] duration-150 hover:border-[var(--accent-border)] hover:shadow-[var(--shadow)] disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={joining} aria-busy={joining}>
              Entrar
            </button>
          </form>
        </section>
      </div>

      {recentGroups.length > 0 && (
        <section className="mt-[var(--space-5)] min-w-0 flex-[1_1_20rem] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-[clamp(var(--space-4),3cqi,var(--space-6))]" aria-labelledby="recent-groups-title">
          <h2 id="recent-groups-title">Grupos recientes</h2>
          {deleteGroupError && (
            <p className="m-0 text-[var(--danger)]" role="alert">
              {deleteGroupError}
            </p>
          )}
          <ul className="mt-[var(--space-4)] max-h-80 overflow-y-auto overscroll-contain flex list-none flex-col gap-[var(--space-2)] p-0">
            {recentGroups.map((group) => (
              <li className="flex min-w-0 items-center gap-[var(--space-2)]" key={group.code}>
                <button
                  type="button"
                  className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-[var(--space-3)] py-[var(--space-2)] text-start text-[var(--text-h)] hover:border-[var(--accent-border)]"
                  onClick={() => onOpenRecentGroup(group.code)}
                >
                  <span className="min-w-0 flex-1 break-words">{group.name}</span>
                  <span className="min-w-0 max-w-[55%] break-all text-right font-[family-name:var(--mono)] text-[var(--text)]">
                    {group.code}
                  </span>
                </button>
                <button
                  aria-label={`Eliminar grupo ${group.name}`}
                  aria-busy={deletingGroupCode === group.code}
                  className="min-h-11 shrink-0 rounded-[var(--radius-sm)] border border-[var(--danger)] bg-[var(--surface)] px-[var(--space-3)] font-semibold text-[var(--danger)] hover:shadow-[var(--shadow)] disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={deletingGroupCode !== undefined}
                  onClick={() => handleDeleteRecentGroup(group)}
                  type="button"
                >
                  {deletingGroupCode === group.code ? 'Eliminando…' : 'Eliminar'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

export default HomeScreen
