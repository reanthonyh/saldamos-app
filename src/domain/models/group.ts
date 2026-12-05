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

export type GroupTab = 'expenses' | 'balances' | 'settlement'
