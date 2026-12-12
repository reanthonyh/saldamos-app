import { useCallback, useEffect, useRef, useState } from 'react'
import HomeScreen from '../components/groups/HomeScreen/HomeScreen'
import type { CreateGroupInput, RecentGroup } from '../domain/models'
import { GroupController } from '../domain/controllers/group-controller'
import { SupabaseEdgeFunctionClient, SupabaseError } from '../domain/controllers/supabase-client'
import { supabaseConfig } from '../domain/config/supabase'

interface HomePageProps {
  navigate: (to: string) => void
}

const groupController = new GroupController(
  new SupabaseEdgeFunctionClient(supabaseConfig),
)

const CREATE_ERROR = 'No pudimos crear el grupo. Inténtalo de nuevo.'
const JOIN_NOT_FOUND_ERROR = 'No existe un grupo con ese código.'
const DELETE_GROUP_ERROR = 'No se pudo eliminar el grupo. Inténtalo de nuevo.'

function groupRoute(code: string): string {
  return `/g/${encodeURIComponent(code)}`
}

export default function HomePage({ navigate }: HomePageProps) {
  const [recentGroups, setRecentGroups] = useState<RecentGroup[]>([])
  const [creating, setCreating] = useState(false)
  const [joining, setJoining] = useState(false)
  const [createError, setCreateError] = useState<string>()
  const [joinError, setJoinError] = useState<string>()
  const [deleteGroupError, setDeleteGroupError] = useState<string>()
  const [deletingGroupCode, setDeletingGroupCode] = useState<string>()
  const creatingRef = useRef(false)
  const joiningRef = useRef(false)
  const deletingGroupRef = useRef(false)

  const loadRecentGroups = useCallback(async () => {
    try {
      const groups = await groupController.listRecentGroups()
      setRecentGroups(groups)
      return groups
    } catch (error) {
      console.error('[HomePage] loadRecentGroups error', error)
      return null
    }
  }, [])

  useEffect(() => {
    let active = true
    void groupController
      .listRecentGroups()
      .then((groups) => {
        if (active) setRecentGroups(groups)
      })
      .catch((error: unknown) => {
        console.error('[HomePage] loadRecentGroups error', error)
      })

    return () => {
      active = false
    }
  }, [])

  const handleCreateGroup = useCallback(
    async (input: CreateGroupInput) => {
      if (creatingRef.current) return

      const name = input.name.trim()
      const participants = input.participants
        .map((participant) => participant.trim())
        .filter(Boolean)
      if (!name || participants.length < 2) return

      creatingRef.current = true
      setCreating(true)
      setCreateError(undefined)
      try {
        const group = await groupController.createGroup({ name, participants })
        if (group) {
          navigate(groupRoute(group.code))
          return
        }

        const groups = await loadRecentGroups()
        const createdGroup = groups?.find((recent) => recent.name.trim() === name)
        if (!createdGroup) {
          setCreateError(CREATE_ERROR)
          return
        }
        navigate(groupRoute(createdGroup.code))
      } catch (error) {
        console.error('[HomePage] handleCreateGroup error', error)
        setCreateError(CREATE_ERROR)
      } finally {
        creatingRef.current = false
        setCreating(false)
      }
    },
    [loadRecentGroups, navigate],
  )

  const handleJoinGroup = useCallback(
    async (code: string) => {
      if (joiningRef.current) return

      const trimmedCode = code.trim()
      if (!trimmedCode) return

      joiningRef.current = true
      setJoining(true)
      setJoinError(undefined)
      try {
        const group = await groupController.joinGroup(trimmedCode)
        const joinedCode = group?.code || trimmedCode
        navigate(groupRoute(joinedCode))
      } catch (error) {
        console.error('[HomePage] handleJoinGroup error', error)
        setJoinError(
          error instanceof SupabaseError && error.status === 404
            ? JOIN_NOT_FOUND_ERROR
            : error instanceof Error
              ? error.message
              : JOIN_NOT_FOUND_ERROR,
        )
      } finally {
        joiningRef.current = false
        setJoining(false)
      }
    },
    [navigate],
  )

  const handleOpenRecentGroup = useCallback(
    (code: string) => navigate(groupRoute(code)),
    [navigate],
  )

  const handleDeleteRecentGroup = useCallback(async (code: string) => {
    if (deletingGroupRef.current) return

    deletingGroupRef.current = true
    setDeletingGroupCode(code)
    setDeleteGroupError(undefined)
    try {
      await groupController.deleteGroup(code)
      setRecentGroups((groups) => groups.filter((group) => group.code !== code))
    } catch (error) {
      console.error('[HomePage] handleDeleteRecentGroup error', error)
      setDeleteGroupError(DELETE_GROUP_ERROR)
    } finally {
      deletingGroupRef.current = false
      setDeletingGroupCode(undefined)
    }
  }, [])

  return (
    <section className="flex flex-col items-center @container p-[clamp(var(--space-4),5vw,var(--space-6))]">
      <HomeScreen
        recentGroups={recentGroups}
        creating={creating}
        joining={joining}
        createError={createError}
        joinError={joinError}
        deleteGroupError={deleteGroupError}
        deletingGroupCode={deletingGroupCode}
        onCreateGroup={handleCreateGroup}
        onJoinGroup={handleJoinGroup}
        onOpenRecentGroup={handleOpenRecentGroup}
        onDeleteRecentGroup={(code) => void handleDeleteRecentGroup(code)}
        onClearCreateError={() => setCreateError(undefined)}
        onClearJoinError={() => setJoinError(undefined)}
      />
    </section>
  )
}
