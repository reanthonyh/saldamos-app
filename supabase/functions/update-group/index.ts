import { createClient } from "npm:@supabase/supabase-js@2";
import { createUpdateGroupHandler } from "./handler.ts";
import { SupabaseGroupUpdateRepository } from "./repository.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
}

const client = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

Deno.serve(createUpdateGroupHandler(new SupabaseGroupUpdateRepository(client)));
