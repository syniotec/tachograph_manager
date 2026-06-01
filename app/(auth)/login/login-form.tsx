import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Test-mode login: Supabase isn't wired yet, so credentials would have no
// backend to validate against. The route guard is inert (lib/supabase/middleware.ts)
// and the session stub renders everyone as ADMIN / company 1, so a single button
// straight to /dashboard is the whole login. The real email+password form and the
// `login` server action (actions.ts) are kept for go-live — restore them here once
// Supabase credentials are in place.
export async function LoginForm() {
  const t = await getTranslations("auth");

  return (
    <Link
      href="/dashboard"
      className={cn(buttonVariants({ size: "lg" }), "h-11 w-full")}
    >
      {t("submit")}
    </Link>
  );
}
