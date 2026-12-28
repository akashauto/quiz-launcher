import { createClient } from "@supabase/supabase-js";

export function makeClient(hostKey) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    hostKey ? { global: { headers: { "x-host-key": hostKey } } } : undefined
  );
}
