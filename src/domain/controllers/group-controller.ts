import type { CreateGroupInput, Group, GroupDetails, RecentGroup } from '../models'
import { groupCodeHeaders, type SupabaseEdgeFunctionClient } from './supabase-client'

const GROUPS_PATH = '/groups'

export interface CreateGroupRequest {
  name: string
  participants: string[]
}

export interface CreateGroupResponse {
  group: Group
}

export interface JoinGroupResponse {
  group: Group
}

export interface GroupDetailsResponse {
  group: GroupDetails
}

/**
 * Business-level error the Edge Function may return with a 2xx status.
 * The transport layer (client) only throws on non-2xx HTTP statuses, so the
 * domain layer owns interpreting this response contract.
 */
export interface GroupErrorResponse {
  error: string
}

function isGroupErrorResponse(value: unknown): value is GroupErrorResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof (value as GroupErrorResponse).error === 'string'
  )
}

export class GroupController {
  private readonly client: SupabaseEdgeFunctionClient

  constructor(client: SupabaseEdgeFunctionClient) {
    this.client = client
  }

  /**
   * Creates a group. Returns `null` when the Edge Function confirms the creation
   * (2xx) with an empty body — a success without payload, not an error.
   */
  async createGroup(input: CreateGroupInput): Promise<Group | null> {
    console.log('[GroupController] createGroup', { name: input.name, participants: input.participants })
    const response = await this.client.post<CreateGroupResponse | GroupErrorResponse | undefined>(
      GROUPS_PATH,
      {
        name: input.name,
        participants: input.participants,
      },
    )

    // A 2xx with no body (e.g. 201 Created) means the group exists server-side.
    if (response === undefined) {
      console.warn('[GroupController] createGroup succeeded with an empty response body')
      return null
    }

    if (isGroupErrorResponse(response) || !response.group) {
      const message = isGroupErrorResponse(response)
        ? response.error
        : 'No se pudo crear el grupo: respuesta inválida del servidor.'
      console.error('[GroupController] createGroup failed', { message, response })
      throw new Error(message)
    }

    console.log('[GroupController] createGroup OK', { code: response.group.code, name: response.group.name })
    return response.group
  }

  async listRecentGroups(): Promise<RecentGroup[]> {
    console.log('[GroupController] listRecentGroups')
    const groups = (await this.client.get<RecentGroup[] | undefined>(`${GROUPS_PATH}/recent`)) ?? []
    console.log('[GroupController] listRecentGroups OK', { count: groups.length })
    return groups
  }

  async deleteGroup(code: string): Promise<void> {
    console.log('[GroupController] deleteGroup', { code })
    await this.client.delete(
      `${GROUPS_PATH}/${encodeURIComponent(code)}`,
      groupCodeHeaders(code),
    )
    console.log('[GroupController] deleteGroup OK', { code })
  }

  /**
   * Reads a group with its participants (ids + names) from `GET /groups/{code}`.
   * Participant ids are required to split an expense. A missing group surfaces as
   * `SupabaseError` with status 404 so the screen can render "grupo no encontrado".
   */
  async getGroup(code: string): Promise<GroupDetails> {
    console.log('[GroupController] getGroup', { code })
    const response = await this.client.get<GroupDetailsResponse | GroupErrorResponse | undefined>(
      `${GROUPS_PATH}/${encodeURIComponent(code)}`,
    )

    if (response === undefined || isGroupErrorResponse(response) || !response.group) {
      const message = isGroupErrorResponse(response)
        ? response.error
        : 'No se pudo leer el grupo: respuesta inválida del servidor.'
      console.error('[GroupController] getGroup failed', { message, response })
      throw new Error(message)
    }

    console.log('[GroupController] getGroup OK', {
      code: response.group.code,
      participants: response.group.participants.length,
    })
    return response.group
  }

  async joinGroup(code: string): Promise<Group | null> {
    console.log('[GroupController] joinGroup', { code })
    const response = await this.client.post<JoinGroupResponse | GroupErrorResponse | undefined>(
      `${GROUPS_PATH}/${encodeURIComponent(code)}/join`,
      {},
    )

    // Empty 2xx body: the join succeeded but without payload. The code is known
    // (the user typed it), so a minimal group keeps navigation working.
    if (response === undefined) {
      console.warn('[GroupController] joinGroup succeeded with an empty response body')
      return { code, name: code, participants: [] }
    }

    if (isGroupErrorResponse(response) || !response.group) {
      const message = isGroupErrorResponse(response)
        ? response.error
        : 'No se pudo entrar al grupo: respuesta inválida del servidor.'
      console.error('[GroupController] joinGroup failed', { message, response })
      throw new Error(message)
    }

    console.log('[GroupController] joinGroup OK', { code: response.group.code, name: response.group.name })
    return response.group
  }
}
