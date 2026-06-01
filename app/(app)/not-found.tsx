import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

// Shown by notFound() (e.g. an unknown session id) and unmatched (app) routes.
export default function NotFound() {
  return (
    <main className="flex min-h-0 flex-1 items-center justify-center bg-muted/30 p-6">
      <div className="flex max-w-sm flex-col items-center gap-3 rounded-xl border border-border bg-background px-6 py-12 text-center">
        <span className="text-4xl font-bold tracking-tight text-brand tabular-nums">404</span>
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-foreground">Seite nicht gefunden</span>
          <span className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            Diese Fahrt oder Seite existiert nicht oder wurde verschoben.
          </span>
        </div>
        <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
          <ArrowLeft className="size-4" strokeWidth={2} />
          Zum Dashboard
        </Link>
      </div>
    </main>
  );
}
