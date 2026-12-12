export interface RecentGroup {
  code: string
  name: string
}

export interface CreateGroupInput {
  name: string
  participants: string[]
}

export interface Group {
  code: string
  name: string
  participants: string[]
}

/** Participant with its server id, required to split an expense. */
export interface GroupParticipant {
  id: string
  name: string
}

/** Group read from `GET /groups/{code}` (name + participants with ids). */
export interface GroupDetails {
  code: string
  name: string
  participants: GroupParticipant[]
}

export type GroupTab = 'expenses' | 'balances' | 'settlement'
