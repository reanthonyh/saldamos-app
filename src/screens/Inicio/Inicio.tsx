import { useCallback, useState } from 'react'
import HomeScreen from '../../components/groups/HomeScreen/HomeScreen'
import './Inicio.css'
import type { RecentGroup } from '../../domain/models'
import { GroupController } from '../../domain/controllers/group-controller'
import { SupabaseEdgeFunctionClient } from '../../domain/controllers/supabase-client'
import { supabaseConfig } from '../../domain/config/supabase'

interface InicioProps {
  navigate: (to: string) => void
}

const RECENT_KEY = 'saldamos.recentGroups'
const MAX_RECENT = 10

const groupClient = new SupabaseEdgeFunctionClient(supabaseConfig)
const groupController = new GroupController(groupClient)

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
    async (input: { name: string; participants: string[] }) => {
      console.log('[Inicio] handleCreateGroup start', { name: input.name, participants: input.participants })
      setCreateError(undefined)
      if (creating) return
      setCreating(true)
      try {
        const group = await groupController.createGroup({
          name: input.name.trim(),
          participants: input.participants,
        })
        console.log('[Inicio] handleCreateGroup success', { code: group.code, name: group.name })
        setRecentGroups(addRecent(group.code, group.name))
        navigate(`/g/${group.code}`)
      } catch (error) {
        console.error('[Inicio] handleCreateGroup error', error)
        setCreateError('No pudimos crear el grupo. Inténtalo de nuevo.')
      } finally {
        setCreating(false)
      }
    },
    [creating, navigate],
  )

  const handleJoinGroup = useCallback(
    async (code: string) => {
      console.log('[Inicio] handleJoinGroup start', { code })
      setJoinError(undefined)
      if (joining) return
      setJoining(true)
      try {
        const group = await groupController.joinGroup(code.trim())
        console.log('[Inicio] handleJoinGroup success', { code: group.code, name: group.name })
        setRecentGroups(addRecent(group.code, group.name))
        navigate(`/g/${group.code}`)
      } catch (error) {
        console.error('[Inicio] handleJoinGroup error', error)
        setJoinError('No existe un grupo con ese código.')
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
