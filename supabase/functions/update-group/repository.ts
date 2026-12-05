import { NotFoundError, ValidationError, type GroupRecord, type UpdateGroupInput } from "./domain.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

export interface GroupUpdateRepository {
  update(input: UpdateGroupInput): Promise<GroupRecord>;
}

export class SupabaseGroupUpdateRepository implements GroupUpdateRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async update(input: UpdateGroupInput): Promise<GroupRecord> {
    const { data: existingGroup, error: findError } = await this.client
      .from("groups")
      .select("id")
      .eq("id", input.id)
      .maybeSingle();

    if (findError) {
      throw findError;
    }

    if (!existingGroup) {
      throw new NotFoundError("El grupo no existe.");
    }

    const { data: group, error: updateError } = await this.client
      .from("groups")
      .update({
        code: input.code,
        name: input.name,
        created_at: input.created_at,
      })
      .eq("id", input.id)
      .select("id, code, name, created_at")
      .single();

    if (updateError?.code === "23505") {
      throw new ValidationError("El código del grupo ya está en uso.");
    }

    if (updateError) {
      throw updateError;
    }

    return group;
  }
}
