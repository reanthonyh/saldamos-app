import type { CreateGroupInput, Group, RecentGroup } from '../models'
import type { SupabaseEdgeFunctionClient } from './supabase-client'

const GROUPS_PATH = '/functions/v1/groups'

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

export class GroupController {
  private readonly client: SupabaseEdgeFunctionClient

  constructor(client: SupabaseEdgeFunctionClient) {
    this.client = client
  }

  async createGroup(input: CreateGroupInput): Promise<Group> {
    console.log('[GroupController] createGroup', { name: input.name, participants: input.participants })
    const response = await this.client.post<CreateGroupResponse>(GROUPS_PATH, {
      name: input.name,
      participants: input.participants,
    })
    console.log('[GroupController] createGroup OK', { code: response.group.code, name: response.group.name })
    return response.group
  }

  async listRecentGroups(): Promise<RecentGroup[]> {
    console.log('[GroupController] listRecentGroups')
    const groups = await this.client.get<RecentGroup[]>(`${GROUPS_PATH}/recent`)
    console.log('[GroupController] listRecentGroups OK', { count: groups.length })
    return groups
  }

  async joinGroup(code: string): Promise<Group> {
    console.log('[GroupController] joinGroup', { code })
    const response = await this.client.post<JoinGroupResponse>(
      `${GROUPS_PATH}/${encodeURIComponent(code)}/join`,
      {},
    )
    console.log('[GroupController] joinGroup OK', { code: response.group.code, name: response.group.name })
    return response.group
  }
}
