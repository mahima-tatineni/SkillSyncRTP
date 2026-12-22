import { createBrowserClient } from '@supabase/ssr';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './env';

let client;

/** Browser-side Supabase client (singleton). Session lives in cookies, not localStorage. */
export function getSupabase() {
  if (!client) client = createBrowserClient(SUPABASE_URL || 'http://localhost:54321', SUPABASE_ANON_KEY || 'not-configured');
  return client;
}
