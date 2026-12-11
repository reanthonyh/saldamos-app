import { useCallback, useState } from 'react'
import HomeScreen from '../../components/groups/HomeScreen/HomeScreen'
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

        // The Edge Function may confirm the creation (2xx) with an empty body, so
        // the group code is unknown. Recover it from the server-side recents list
        // instead of reporting a false failure for a group that was created.
        if (!group) {
          console.log('[Inicio] handleCreateGroup success without body; recovering from recents')
          try {
            const recents = await groupController.listRecentGroups()
            writeRecent(recents)
            setRecentGroups(recents)
            const created = recents.find((recent) => recent.name === input.name.trim())
            if (created) {
              console.log('[Inicio] handleCreateGroup recovered', { code: created.code })
              navigate(`/g/${created.code}`)
              return
            }
          } catch (recoverError) {
            console.error('[Inicio] handleCreateGroup recovery failed', recoverError)
          }
          return
        }

        console.log('[Inicio] handleCreateGroup success', { code: group.code, name: group.name })
        setRecentGroups(addRecent(group.code, group.name))
        navigate(`/g/${group.code}`)
      } catch (error) {
        console.error('[Inicio] handleCreateGroup error', error)
        setCreateError(error instanceof Error ? error.message : 'No pudimos crear el grupo. Inténtalo de nuevo.')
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
        // An empty 2xx body still means the join succeeded; the typed code is
        // enough to navigate (the controller fills the code in as the name).
        console.log('[Inicio] handleJoinGroup success', group ? { code: group.code, name: group.name } : { code: code.trim(), emptyBody: true })
        setRecentGroups(addRecent(group?.code ?? code.trim(), group?.name ?? code.trim()))
        navigate(`/g/${group?.code ?? code.trim()}`)
      } catch (error) {
        console.error('[Inicio] handleJoinGroup error', error)
        setJoinError(error instanceof Error ? error.message : 'No existe un grupo con ese código.')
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
    <section className="flex flex-col items-center @container p-[clamp(var(--space-4),5vw,var(--space-6))]">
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
