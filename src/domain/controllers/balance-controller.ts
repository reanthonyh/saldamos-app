import type { ParticipantBalance } from '../models'
import type { SupabaseEdgeFunctionClient } from './supabase-client'

const BALANCES_PATH = '/functions/v1/balances'

export class BalanceController {
  private readonly client: SupabaseEdgeFunctionClient

  constructor(client: SupabaseEdgeFunctionClient) {
    this.client = client
  }

  async calculateBalances(groupCode: string): Promise<ParticipantBalance[]> {
    return this.client.get<ParticipantBalance[]>(
      `${BALANCES_PATH}?groupCode=${encodeURIComponent(groupCode)}`,
    )
  }
}
