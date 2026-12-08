import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const missing = [
  !supabaseUrl && "VITE_SUPABASE_URL",
  !supabaseKey && "VITE_SUPABASE_PUBLISHABLE_KEY",
].filter(Boolean);

if (missing.length) {
  throw new Error(
    `Missing ${missing.join(" and ")}. Add to frontend/UI/.env and restart the dev server.`
  );
}

export const supabase = createClient(supabaseUrl, supabaseKey);
