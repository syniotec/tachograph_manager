"use server";

import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

// Sign out and return to the login screen. While Supabase is unwired (test mode)
// there's no session to clear, so this is just a redirect — guarding on
// isSupabaseConfigured() avoids a doomed network call to the placeholder host.
// Once credentials are in place, signOut() clears the auth cookies and the
// route guard takes over from there.
export async function logout() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
