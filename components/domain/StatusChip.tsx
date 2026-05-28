import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// SAM status palette (resolved from live Figma tokens). The amber rule is the
// load-bearing distinction: a *missing basis* (no §57b date, an unlinked stub
// driver) is NOT the same as ordinary "in progress" and must read differently.
//
//   incomplete → Amber  #fe7d00  data is missing; a human must supply it
//   pending    → Honey  #ffb30f  in progress / due soon, nothing wrong
//   ok         → Mantis #71c562  compliant
//   overdue    → Vermilion #ec0808  past due / violation
//   neutral    → Gray X #b9b9b9  far-future, hollow dot (not yet actionable)
const statusChip = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-2xs font-medium whitespace-nowrap",
  {
    variants: {
      status: {
        ok: "bg-status-ok/12 text-status-ok",
        pending: "bg-status-pending/15 text-status-pending",
        incomplete: "bg-status-incomplete/12 text-status-incomplete",
        overdue: "bg-status-overdue/12 text-status-overdue",
        neutral: "bg-transparent text-status-neutral ring-1 ring-inset ring-border",
      },
    },
    defaultVariants: { status: "neutral" },
  },
);

type StatusVariant = NonNullable<VariantProps<typeof statusChip>["status"]>;

export interface StatusChipProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof statusChip> {
  /** Renders a leading status dot. Neutral uses a hollow ring. */
  dot?: boolean;
}

export function StatusChip({
  status = "neutral",
  dot = true,
  className,
  children,
  ...props
}: StatusChipProps) {
  const hollow = status === "neutral";
  return (
    <span className={cn(statusChip({ status }), className)} {...props}>
      {dot && (
        <span
          aria-hidden
          className={cn(
            "size-1.5 rounded-full",
            hollow ? "border border-status-neutral bg-transparent" : "bg-current",
          )}
        />
      )}
      {children}
    </span>
  );
}

// Prisma DeadlineStatus enum (OK/WARNING/OVERDUE/INCOMPLETE) → chip variant.
// WARNING (due soon) maps to honey "pending"; INCOMPLETE keeps its own amber.
const DEADLINE_STATUS_VARIANT: Record<string, StatusVariant> = {
  OK: "ok",
  WARNING: "pending",
  OVERDUE: "overdue",
  INCOMPLETE: "incomplete",
};

export function deadlineStatusToVariant(status: string): StatusVariant {
  return DEADLINE_STATUS_VARIANT[status] ?? "neutral";
}
