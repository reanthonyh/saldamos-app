import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateGroupInput, Group, RecentGroup } from '../models'
import { GroupController } from '../controllers/group-controller'
import type { SupabaseEdgeFunctionClient } from '../controllers/supabase-client'

function buildClientMock(): SupabaseEdgeFunctionClient {
  return {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  } as unknown as SupabaseEdgeFunctionClient
}

const group: Group = {
  code: 'ABC123',
  name: 'Amigos',
  participants: ['u1', 'u2'],
}

const recent: RecentGroup = { code: 'ABC123', name: 'Amigos' }

describe('GroupController', () => {
  let client: SupabaseEdgeFunctionClient
  let controller: GroupController
  let getMock: ReturnType<typeof vi.fn>
  let postMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    client = buildClientMock()
    controller = new GroupController(client)
    getMock = vi.mocked(client.get)
    postMock = vi.mocked(client.post)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('createGroup POSTs to /functions/v1/groups and returns the created group', async () => {
    const input: CreateGroupInput = { name: 'Amigos', participants: ['u1', 'u2'] }
    postMock.mockResolvedValue({ group })

    const result = await controller.createGroup(input)

    expect(postMock).toHaveBeenCalledTimes(1)
    expect(postMock).toHaveBeenCalledWith('/functions/v1/groups', {
      name: 'Amigos',
      participants: ['u1', 'u2'],
    })
    expect(result).toEqual(group)
  })

  it('listRecentGroups calls GET /functions/v1/groups/recent', async () => {
    getMock.mockResolvedValue([recent])

    const result = await controller.listRecentGroups()

    expect(getMock).toHaveBeenCalledTimes(1)
    expect(getMock).toHaveBeenCalledWith('/functions/v1/groups/recent')
    expect(result).toEqual([recent])
  })

  it('joinGroup POSTs to /functions/v1/groups/{code}/join with empty body', async () => {
    postMock.mockResolvedValue({ group })

    const result = await controller.joinGroup('ABC123')

    expect(postMock).toHaveBeenCalledTimes(1)
    expect(postMock).toHaveBeenCalledWith('/functions/v1/groups/ABC123/join', {})
    expect(result).toEqual(group)
  })
})
