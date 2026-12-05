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
    const response = await this.client.post<CreateGroupResponse>(GROUPS_PATH, {
      name: input.name,
      participants: input.participants,
    })
    return response.group
  }

  async listRecentGroups(): Promise<RecentGroup[]> {
    return this.client.get<RecentGroup[]>(`${GROUPS_PATH}/recent`)
  }

  async joinGroup(code: string): Promise<Group> {
    const response = await this.client.post<JoinGroupResponse>(
      `${GROUPS_PATH}/${encodeURIComponent(code)}/join`,
      {},
    )
    return response.group
  }
}
