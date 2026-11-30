// src/lib/supabase.js
import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Don't crash — warn and export a null client when env is missing
export const supabase =
  url && key ? createClient(url, key) : null;

if (!supabase) {
  console.warn(
    "[FinTrack] Supabase env vars missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local"
  );
}