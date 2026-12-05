import type { SupabaseConfig } from './supabase-types'

const REQUIRED = ['VITE_SUPABASE_EDGE_FUNCTIONS_BASE_URL', 'VITE_SUPABASE_ANON_KEY']

function readEnv(): SupabaseConfig {
  const missing = REQUIRED.filter((key) => !import.meta.env[key])
  if (missing.length > 0) {
    throw new Error(
      `Missing Supabase Edge Function environment variables: ${missing.join(
        ', ',
      )}. Define them in .env (prefixed with VITE_) so the domain controllers can call the Edge Functions.`,
    )
  }

  return {
    baseUrl: import.meta.env.VITE_SUPABASE_EDGE_FUNCTIONS_BASE_URL.replace(/\/$/, ''),
    anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
  }
}

export const supabaseConfig = readEnv()
