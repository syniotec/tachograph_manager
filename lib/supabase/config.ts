// True once a real Supabase project is wired (anon key + https project URL).
// Before the migration checkpoint the .env holds placeholders, so this is
// false and the auth guard stays inert — local dev (the SAM shell) keeps
// rendering without a reachable Supabase. Flips on automatically once the
// user pastes real creds; no code change needed.
export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const placeholder = (v: string) => v === "" || /placeholder|<.*>/.test(v);
  if (placeholder(url) || placeholder(key)) return false;
  return /^https:\/\/[a-z0-9-]+\.supabase\.co/i.test(url) && key.length > 20;
}
