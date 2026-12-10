import type { SettlementTransfer } from '../models'
import { groupCodeHeaders, type SupabaseEdgeFunctionClient } from './supabase-client'

const SETTLEMENTS_PATH = '/settlements'

export class SettlementController {
  private readonly client: SupabaseEdgeFunctionClient

  constructor(client: SupabaseEdgeFunctionClient) {
    this.client = client
  }

  async calculateSettlements(groupCode: string): Promise<SettlementTransfer[]> {
    return (
      (await this.client.get<SettlementTransfer[] | undefined>(
        `${SETTLEMENTS_PATH}?groupCode=${encodeURIComponent(groupCode)}`,
        groupCodeHeaders(groupCode),
      )) ?? []
    )
  }
}
