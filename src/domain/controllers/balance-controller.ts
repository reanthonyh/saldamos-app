import type { ParticipantBalance } from '../models'
import { groupCodeHeaders, type SupabaseEdgeFunctionClient } from './supabase-client'

const BALANCES_PATH = '/balances'

export class BalanceController {
  private readonly client: SupabaseEdgeFunctionClient

  constructor(client: SupabaseEdgeFunctionClient) {
    this.client = client
  }

  async calculateBalances(groupCode: string): Promise<ParticipantBalance[]> {
    return (
      (await this.client.get<ParticipantBalance[] | undefined>(
        `${BALANCES_PATH}?groupCode=${encodeURIComponent(groupCode)}`,
        groupCodeHeaders(groupCode),
      )) ?? []
    )
  }
}
