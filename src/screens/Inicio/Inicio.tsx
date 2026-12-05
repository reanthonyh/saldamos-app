import { useCallback, useState } from 'react'
import HomeScreen from '../../components/groups/HomeScreen/HomeScreen'
import './Inicio.css'

interface Group {
  code: string
  name: string
  participants: string[]
}

type RecentGroup = {
  code: string
  name: string
}

interface InicioProps {
  navigate: (to: string) => void
}

const GROUPS_KEY = 'saldamos.groups'
const RECENT_KEY = 'saldamos.recentGroups'
const MAX_RECENT = 10

function generateGroupCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  const values = crypto.getRandomValues(new Uint8Array(6))
  return Array.from(values, (value) => chars[value % chars.length]).join('')
}

function readGroups(): Group[] {
  try {
    const raw = window.localStorage.getItem(GROUPS_KEY)
    return raw ? (JSON.parse(raw) as Group[]) : []
  } catch {
    return []
  }
}

function writeGroups(groups: Group[]): void {
  window.localStorage.setItem(GROUPS_KEY, JSON.stringify(groups))
}

function findGroup(code: string): Group | undefined {
  return readGroups().find((group) => group.code === code)
}

function readRecent(): RecentGroup[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY)
    return raw ? (JSON.parse(raw) as RecentGroup[]) : []
  } catch {
    return []
  }
}

function writeRecent(recent: RecentGroup[]): void {
  window.localStorage.setItem(RECENT_KEY, JSON.stringify(recent))
}

function addRecent(code: string, name: string): RecentGroup[] {
  const current = readRecent()
  const updated = [{ code, name }, ...current.filter((group) => group.code !== code)].slice(
    0,
    MAX_RECENT,
  )
  writeRecent(updated)
  return updated
}

export default function Inicio({ navigate }: InicioProps) {
  const [recentGroups, setRecentGroups] = useState<RecentGroup[]>(readRecent)
  const [creating, setCreating] = useState(false)
  const [joining, setJoining] = useState(false)
  const [createError, setCreateError] = useState<string | undefined>()
  const [joinError, setJoinError] = useState<string | undefined>()

  const handleCreateGroup = useCallback(
    (input: { name: string; participants: string[] }) => {
      setCreateError(undefined)
      if (creating) return
      setCreating(true)
      try {
        const group: Group = {
          code: generateGroupCode(),
          name: input.name.trim(),
          participants: input.participants,
        }
        writeGroups([...readGroups(), group])
        setRecentGroups(addRecent(group.code, group.name))
        navigate(`/g/${group.code}`)
      } catch {
        setCreateError('No pudimos crear el grupo. Inténtalo de nuevo.')
      } finally {
        setCreating(false)
      }
    },
    [creating, navigate],
  )

  const handleJoinGroup = useCallback(
    (code: string) => {
      setJoinError(undefined)
      if (joining) return
      setJoining(true)
      try {
        const group = findGroup(code.trim())
        if (!group) {
          setJoinError('No existe un grupo con ese código.')
          return
        }
        setRecentGroups(addRecent(group.code, group.name))
        navigate(`/g/${group.code}`)
      } finally {
        setJoining(false)
      }
    },
    [joining, navigate],
  )

  const handleOpenRecentGroup = useCallback(
    (code: string) => {
      const known = recentGroups.find((group) => group.code === code)
      setRecentGroups(addRecent(code, known?.name ?? code))
      navigate(`/g/${code}`)
    },
    [recentGroups, navigate],
  )

  return (
    <section className="inicio">
      <HomeScreen
        recentGroups={recentGroups}
        creating={creating}
        joining={joining}
        createError={createError}
        joinError={joinError}
        onCreateGroup={handleCreateGroup}
        onJoinGroup={handleJoinGroup}
        onOpenRecentGroup={handleOpenRecentGroup}
      />
    </section>
  )
}
