import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "ok" | "error";

const toneClass: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  ok: "bg-status-ok/12 text-status-ok",
  error: "bg-status-overdue/12 text-status-overdue",
};

// Centered illustrated placeholder for empty lists, "all clear" states, and the
// no-results case after filtering. `tone` colors the icon badge.
export function EmptyState({
  icon: Icon,
  tone = "neutral",
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  tone?: Tone;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-background px-6 py-12 text-center",
        className,
      )}
    >
      <span className={cn("grid size-12 place-items-center rounded-full", toneClass[tone])}>
        <Icon className="size-6" strokeWidth={2} />
      </span>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-foreground">{title}</span>
        {description && (
          <span className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            {description}
          </span>
        )}
      </div>
      {action}
    </div>
  );
}
