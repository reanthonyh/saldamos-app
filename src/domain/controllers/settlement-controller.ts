import type { SettlementTransfer } from '../models'
import type { SupabaseEdgeFunctionClient } from './supabase-client'

const SETTLEMENTS_PATH = '/functions/v1/settlements'

export class SettlementController {
  private readonly client: SupabaseEdgeFunctionClient

  constructor(client: SupabaseEdgeFunctionClient) {
    this.client = client
  }

  async calculateSettlements(groupCode: string): Promise<SettlementTransfer[]> {
    return this.client.get<SettlementTransfer[]>(
      `${SETTLEMENTS_PATH}?groupCode=${encodeURIComponent(groupCode)}`,
    )
  }
}
