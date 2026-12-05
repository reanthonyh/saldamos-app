import type { SupabaseClient } from "npm:@supabase/supabase-js@^2";
import { ValidationError, generateGroupCode } from "./domain.ts";
import type { CreateGroupInput, Group, Participant } from "./domain.ts";

export interface CreateGroupResult {
  group: Group;
  participants: Participant[];
}

export interface GroupRepository {
  create(input: CreateGroupInput): Promise<CreateGroupResult>;
}

const MAX_CODE_ATTEMPTS = 5;
const UNIQUE_VIOLATION = "23505";

export class SupabaseGroupRepository implements GroupRepository {
  private readonly client: SupabaseClient;
  private readonly generateCode: () => string;

  constructor(client: SupabaseClient, generateCode: () => string = generateGroupCode) {
    this.client = client;
    this.generateCode = generateCode;
  }

  async create(input: CreateGroupInput): Promise<CreateGroupResult> {
    const group = await this.insertGroup(input.name);

    try {
      const participants = await this.insertParticipants(group.id, input.participants);
      return { group, participants };
    } catch (error) {
      const { error: cleanupError } = await this.client
        .from("groups")
        .delete()
        .eq("id", group.id);

      if (cleanupError) {
        throw new Error(`${describeError(error)} Limpieza fallida: ${cleanupError.message}`);
      }

      throw error;
    }
  }

  private async insertGroup(name: string): Promise<Group> {
    let lastMessage = "sin detalle";

    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
      const { data, error } = await this.client
        .from("groups")
        .insert({ code: this.generateCode(), name })
        .select()
        .single();

      if (!error) {
        return data as Group;
      }

      if (error.code !== UNIQUE_VIOLATION) {
        throw new Error(error.message);
      }

      lastMessage = error.message;
    }

    throw new Error(`No se pudo asignar un código único al grupo: ${lastMessage}`);
  }

  private async insertParticipants(groupId: string, names: string[]): Promise<Participant[]> {
    const rows = names.map((name) => ({ group_id: groupId, name }));
    const { data, error } = await this.client.from("participants").insert(rows).select();

    if (error) {
      // The unique index on (group_id, lower(btrim(name))) is the last line of
      // defence when another writer skips validation. It is a user-fixable
      // problem, not a server failure, so it must surface as a 400.
      if (error.code === UNIQUE_VIOLATION) {
        throw new ValidationError("Ya hay un participante con ese nombre.");
      }

      throw new Error(error.message);
    }

    return data as Participant[];
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
