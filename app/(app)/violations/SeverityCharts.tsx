import type { ViolationSeverity } from "@prisma/client";
import { getTranslations } from "next-intl/server";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { SEVERITY_CODE, severityLabel } from "@/lib/violations/labels";
import { cn } from "@/lib/utils";

// Monotonic escalation palette for the severity charts. Deliberately distinct
// from the StatusChip variants (which collapse VSI + MSI to a single red) so all
// four EU-561 categories stay visually separable inside a stacked bar. Amber is
// intentionally avoided — the design system reserves it for missing-data states.
export const SEVERITY_ORDER: ViolationSeverity[] = [
  "MINOR",
  "SERIOUS",
  "VERY_SERIOUS",
  "MOST_SERIOUS",
];

const SEVERITY_FILL: Record<ViolationSeverity, string> = {
  MINOR: "var(--color-status-neutral)",
  SERIOUS: "var(--color-status-pending)",
  VERY_SERIOUS: "var(--color-status-overdue)",
  MOST_SERIOUS: "var(--color-brand-dark)",
};

export type SeverityCounts = Record<ViolationSeverity, number>;

export async function SeverityDistribution({
  counts,
  className,
}: {
  counts: SeverityCounts;
  className?: string;
}) {
  const t = await getTranslations();
  const total = SEVERITY_ORDER.reduce((sum, key) => sum + counts[key], 0);

  return (
    <section className={cn("rounded-xl border border-border bg-background p-4", className)}>
      <div className="mb-3 flex items-center gap-1.5">
        <h2 className="text-sm font-semibold">{t("violations.charts.bySeverity")}</h2>
        <InfoTooltip text={t("violations.severityTooltip")} />
      </div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
        {SEVERITY_ORDER.map(
          (key) =>
            counts[key] > 0 && (
              <div
                key={key}
                className="h-full"
                style={{
                  width: `${total > 0 ? (counts[key] / total) * 100 : 0}%`,
                  backgroundColor: SEVERITY_FILL[key],
                }}
                title={`${severityLabel(t, key)} · ${counts[key]}`}
              />
            ),
        )}
      </div>
      <ul className="mt-4 flex flex-col gap-2.5 text-sm">
        {SEVERITY_ORDER.map((key) => (
          <li key={key} className="flex items-center gap-2">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: SEVERITY_FILL[key] }}
            />
            {severityLabel(t, key)}
            <span className="text-2xs text-muted-foreground">{SEVERITY_CODE[key]}</span>
            <span className="ml-auto font-medium tabular-nums">{counts[key]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export interface VehicleSeverityBar {
  label: string;
  total: number;
  bySeverity: SeverityCounts;
}

export async function ViolationsByVehicle({
  bars,
  className,
}: {
  bars: VehicleSeverityBar[];
  className?: string;
}) {
  const t = await getTranslations();
  const max = Math.max(1, ...bars.map((b) => b.total));

  return (
    <section className={cn("rounded-xl border border-border bg-background p-4", className)}>
      <h2 className="mb-3 text-sm font-semibold">{t("violations.charts.byVehicle")}</h2>
      <div className="flex flex-col gap-3">
        {bars.map((bar) => (
          <div key={bar.label} className="flex items-center gap-3">
            <span className="w-20 shrink-0 truncate text-xs font-medium tabular-nums">
              {bar.label}
            </span>
            <div className="h-5 flex-1 overflow-hidden rounded bg-muted">
              <div
                className="flex h-full overflow-hidden rounded"
                style={{ width: `${(bar.total / max) * 100}%` }}
              >
                {SEVERITY_ORDER.map(
                  (key) =>
                    bar.bySeverity[key] > 0 && (
                      <div
                        key={key}
                        style={{ flexGrow: bar.bySeverity[key], backgroundColor: SEVERITY_FILL[key] }}
                      />
                    ),
                )}
              </div>
            </div>
            <span className="w-6 shrink-0 text-right text-xs font-semibold tabular-nums">
              {bar.total}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-4 text-2xs text-muted-foreground">{t("violations.charts.footnote")}</p>
    </section>
  );
}
