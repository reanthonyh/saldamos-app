import { createClient } from "npm:@supabase/supabase-js@^2";
import { ValidationError, validateCreateGroup } from "./domain.ts";
import { SupabaseGroupRepository } from "./repository.ts";
import type { GroupRepository } from "./repository.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export type GroupHandler = (request: Request) => Promise<Response>;

export function createGroupHandler(repository: GroupRepository): GroupHandler {
  return async (request) => {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return respond({ error: "Método no permitido." }, 405);
    }

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return respond({ error: "El cuerpo de la petición no es JSON válido." }, 400);
    }

    try {
      const input = validateCreateGroup(payload);
      const result = await repository.create(input);
      return respond(result, 201);
    } catch (error) {
      if (error instanceof ValidationError) {
        return respond({ error: error.message }, 400);
      }

      console.error(error);
      return respond({ error: "No se pudo crear el grupo." }, 500);
    }
  };
}

function respond(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const repository = new SupabaseGroupRepository(
  createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  ),
);

export default { fetch: createGroupHandler(repository) };
