import { createClient } from "npm:@supabase/supabase-js@^2";
import { createGroupHandler } from "./handler.ts";
import { SupabaseGroupRepository } from "./repository.ts";

const repository = new SupabaseGroupRepository(
  createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  ),
);

export default { fetch: createGroupHandler(repository) };
