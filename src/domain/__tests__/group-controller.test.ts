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
  let deleteMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    client = buildClientMock()
    controller = new GroupController(client)
    getMock = vi.mocked(client.get)
    postMock = vi.mocked(client.post)
    deleteMock = vi.mocked(client.delete)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('createGroup POSTs to /groups and returns the created group', async () => {
    const input: CreateGroupInput = { name: 'Amigos', participants: ['u1', 'u2'] }
    postMock.mockResolvedValue({ group })

    const result = await controller.createGroup(input)

    expect(postMock).toHaveBeenCalledTimes(1)
    expect(postMock).toHaveBeenCalledWith('/groups', {
      name: 'Amigos',
      participants: ['u1', 'u2'],
    })
    expect(result).toEqual(group)
  })

  it('listRecentGroups calls GET /groups/recent', async () => {
    getMock.mockResolvedValue([recent])

    const result = await controller.listRecentGroups()

    expect(getMock).toHaveBeenCalledTimes(1)
    expect(getMock).toHaveBeenCalledWith('/groups/recent')
    expect(result).toEqual([recent])
  })

  it('deleteGroup sends the encoded code and x-group-code header', async () => {
    deleteMock.mockResolvedValue(undefined)

    await controller.deleteGroup('ABC 123')

    expect(deleteMock).toHaveBeenCalledWith('/groups/ABC%20123', {
      headers: { 'x-group-code': 'ABC 123' },
    })
  })

  it('joinGroup POSTs to /groups/{code}/join with empty body', async () => {
    postMock.mockResolvedValue({ group })

    const result = await controller.joinGroup('ABC123')

    expect(postMock).toHaveBeenCalledTimes(1)
    expect(postMock).toHaveBeenCalledWith('/groups/ABC123/join', {})
    expect(result).toEqual(group)
  })

  it('createGroup throws when the Edge Function returns a business error with a 2xx status', async () => {
    postMock.mockResolvedValue({ error: 'El grupo ya existe' })

    await expect(controller.createGroup({ name: 'Amigos', participants: ['u1', 'u2'] })).rejects.toThrow(
      'El grupo ya existe',
    )
  })

  it('createGroup returns null when the Edge Function answers a 2xx with an empty body', async () => {
    postMock.mockResolvedValue(undefined)

    const result = await controller.createGroup({ name: 'Amigos', participants: ['u1', 'u2'] })

    expect(result).toBeNull()
  })

  it('joinGroup returns a minimal group when the Edge Function answers a 2xx with an empty body', async () => {
    postMock.mockResolvedValue(undefined)

    const result = await controller.joinGroup('ABC123')

    expect(result).toEqual({ code: 'ABC123', name: 'ABC123', participants: [] })
  })

  it('createGroup throws when the response does not contain a group', async () => {
    postMock.mockResolvedValue({})

    await expect(controller.createGroup({ name: 'Amigos', participants: ['u1', 'u2'] })).rejects.toThrow(
      'No se pudo crear el grupo: respuesta inválida del servidor.',
    )
  })

  it('joinGroup throws when the Edge Function returns a business error with a 2xx status', async () => {
    postMock.mockResolvedValue({ error: 'No existe un grupo con ese código' })

    await expect(controller.joinGroup('ABC123')).rejects.toThrow('No existe un grupo con ese código')
  })

  it('getGroup calls GET /groups/{code} and returns the group with participants', async () => {
    const details = {
      code: 'ABC123',
      name: 'Amigos',
      participants: [
        { id: 'p1', name: 'Ana' },
        { id: 'p2', name: 'Beto' },
      ],
    }
    getMock.mockResolvedValue({ group: details })

    const result = await controller.getGroup('ABC 123')

    expect(getMock).toHaveBeenCalledWith('/groups/ABC%20123')
    expect(result).toEqual(details)
  })

  it('getGroup throws when the Edge Function returns a business error with a 2xx status', async () => {
    getMock.mockResolvedValue({ error: 'Group not found' })

    await expect(controller.getGroup('ABC123')).rejects.toThrow('Group not found')
  })

  it('getGroup throws when the Edge Function answers a 2xx with an empty body', async () => {
    getMock.mockResolvedValue(undefined)

    await expect(controller.getGroup('ABC123')).rejects.toThrow(
      'No se pudo leer el grupo: respuesta inválida del servidor.',
    )
  })
})
