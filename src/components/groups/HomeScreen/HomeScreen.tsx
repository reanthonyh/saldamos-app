import { useState, type FormEvent } from 'react'
import './HomeScreen.css'
import type { RecentGroup, CreateGroupInput } from '../../../domain/models'

export type { RecentGroup, CreateGroupInput } from '../../../domain/models'

interface HomeScreenProps {
  recentGroups: RecentGroup[]
  creating: boolean
  joining: boolean
  createError?: string
  joinError?: string
  onCreateGroup: (input: CreateGroupInput) => void
  onJoinGroup: (code: string) => void
  onOpenRecentGroup: (code: string) => void
}

function HomeScreen({
  recentGroups,
  creating,
  joining,
  createError,
  joinError,
  onCreateGroup,
  onJoinGroup,
  onOpenRecentGroup,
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

  function updateParticipant(index: number, name: string) {
    setParticipants((current) =>
      current.map((participant, participantIndex) =>
        participantIndex === index ? name : participant,
      ),
    )
  }

  function handleCreateGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreateAttempted(true)
    if (!groupName.trim() || cleanedParticipants.length < 2 || creating) return

    onCreateGroup({ name: groupName.trim(), participants: cleanedParticipants })
  }

  function handleJoinGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setJoinAttempted(true)
    if (!groupCode.trim() || joining) return

    onJoinGroup(groupCode.trim())
  }

  return (
    <main className="home-screen">
      <header className="home-screen__intro">
        <h1>Saldamos</h1>
      </header>

      <div className="home-screen__forms">
        <section className="home-screen__card" aria-labelledby="create-group-title">
          <h2 id="create-group-title">Crear grupo</h2>
          <form className="home-screen__form" onSubmit={handleCreateGroup} noValidate>
            <label className="home-screen__field">
              <span>Nombre del grupo</span>
              <input
                autoComplete="off"
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
                aria-invalid={nameError}
                aria-describedby={nameError ? 'create-name-error' : undefined}
              />
            </label>
            {nameError && (
              <p className="home-screen__error" id="create-name-error" role="alert">
                Ponle un nombre al grupo.
              </p>
            )}

            <fieldset className="home-screen__participants">
              <legend>Participantes</legend>
              {participants.map((participant, index) => (
                <label className="home-screen__field" key={index}>
                  <span>Participante {index + 1}</span>
                  <input
                    autoComplete="off"
                    value={participant}
                    onChange={(event) => updateParticipant(index, event.target.value)}
                  />
                </label>
              ))}
              {participantError && (
                <p className="home-screen__error" role="alert">
                  Agrega al menos dos participantes.
                </p>
              )}
              <button
                className="home-screen__secondary-button"
                type="button"
                onClick={() => setParticipants((current) => [...current, ''])}
              >
                Agregar participante
              </button>
            </fieldset>

            {createError && (
              <p className="home-screen__error" role="alert">
                {createError}
              </p>
            )}
            <button className="home-screen__primary-button" type="submit" disabled={creating}>
              {creating ? 'Creando…' : 'Crear grupo'}
            </button>
          </form>
        </section>

        <section className="home-screen__card" aria-labelledby="join-group-title">
          <h2 id="join-group-title">Entrar a un grupo</h2>
          <form className="home-screen__form" onSubmit={handleJoinGroup} noValidate>
            <label className="home-screen__field">
              <span>Código del grupo</span>
              <input
                autoComplete="off"
                value={groupCode}
                onChange={(event) => setGroupCode(event.target.value)}
                aria-invalid={codeError}
                aria-describedby={codeError ? 'join-code-error' : undefined}
              />
            </label>
            {codeError && (
              <p className="home-screen__error" id="join-code-error" role="alert">
                Escribe el código del grupo.
              </p>
            )}
            {joinError && (
              <p className="home-screen__error" role="alert">
                {joinError}
              </p>
            )}
            <button className="home-screen__primary-button" type="submit" disabled={joining}>
              Entrar
            </button>
          </form>
        </section>
      </div>

      {recentGroups.length > 0 && (
        <section className="home-screen__recent" aria-labelledby="recent-groups-title">
          <h2 id="recent-groups-title">Grupos recientes</h2>
          <ul className="home-screen__recent-list">
            {recentGroups.map((group) => (
              <li key={group.code}>
                <button
                  type="button"
                  className="home-screen__recent-link"
                  onClick={() => onOpenRecentGroup(group.code)}
                >
                  <span>{group.name}</span>
                  <span className="home-screen__recent-code">{group.code}</span>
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
