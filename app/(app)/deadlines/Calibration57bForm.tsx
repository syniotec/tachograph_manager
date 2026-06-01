"use client";

import { Calculator, Check, ClipboardCheck } from "lucide-react";
import { useActionState, useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { MS_PER_DAY } from "@/lib/deadlines/compute";
import { formatDate } from "@/lib/format";
import { type Calibration57bState, setCalibration57b } from "./actions";

// 730 days → "alle 24 Monate (2 Jahre)". The interval is fixed per deadline type
// in the recompute engine, so it's shown read-only rather than as a live control.
function intervalLabel(intervalDays: number): string {
  const months = Math.round(intervalDays / 30.4375);
  if (months % 12 === 0) {
    const years = months / 12;
    return `alle ${months} Monate (${years} ${years === 1 ? "Jahr" : "Jahre"})`;
  }
  return `alle ${months} Monate`;
}

const DATE_INPUT_CLASS =
  "h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm tabular-nums outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

// Inline §57b safety-inspection editor. The calibration date is the one deadline
// basis a human must enter (everything else is read from the .ddd). Saving runs
// the server action, which recomputes the clock and revalidates the page so the
// row flips from INCOMPLETE to its OK/WARNING/OVERDUE countdown.
export function Calibration57bEditor({
  vehicleId,
  subject,
  lastCompletedAt,
  intervalDays,
  nowMs,
  onClose,
}: {
  vehicleId: string;
  subject: string;
  lastCompletedAt: Date | null;
  intervalDays: number;
  nowMs: number;
  onClose: () => void;
}) {
  const [state, formAction, isPending] = useActionState<Calibration57bState, FormData>(
    setCalibration57b,
    {},
  );
  const [dateStr, setDateStr] = useState(
    lastCompletedAt ? lastCompletedAt.toISOString().slice(0, 10) : "",
  );
  const fieldId = useId();

  // Live preview of the resulting due date, recomputed as the user edits — the
  // same basis + interval math the server applies, so what they see is what saves.
  const preview = useMemo(() => {
    if (!dateStr) return null;
    const base = new Date(`${dateStr}T00:00:00Z`);
    if (Number.isNaN(base.getTime())) return null;
    const due = new Date(base.getTime() + intervalDays * MS_PER_DAY);
    const days = Math.floor((due.getTime() - nowMs) / MS_PER_DAY);
    return { due, days };
  }, [dateStr, intervalDays, nowMs]);

  return (
    <form action={formAction} className="rounded-lg border border-border bg-background p-4">
      <input type="hidden" name="vehicleId" value={vehicleId} />

      <div className="mb-3 flex items-start gap-2">
        <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-status-incomplete" strokeWidth={2} />
        <div className="flex flex-col">
          <span className="text-sm font-semibold">§57b-Prüfung erfassen · {subject}</span>
          <span className="text-xs text-muted-foreground">
            Tragen Sie das Datum der letzten Sicherheitsprüfung ein – die nächste Frist wird
            daraus berechnet.
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label htmlFor={fieldId} className="flex flex-col gap-1">
          <span className="text-xs font-medium">
            Datum der letzten §57b-Prüfung <span className="text-brand">*</span>
          </span>
          <input
            id={fieldId}
            type="date"
            name="date"
            required
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className={DATE_INPUT_CLASS}
          />
        </label>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium">Prüfintervall</span>
          <span className="flex h-9 items-center rounded-lg border border-border bg-muted/40 px-3 text-sm text-muted-foreground">
            {intervalLabel(intervalDays)}
          </span>
        </div>
      </div>

      {preview && (
        <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-info/30 bg-info/[0.06] px-3 py-2.5 text-sm">
          <Calculator className="size-4 shrink-0 text-info" strokeWidth={2} />
          <span>
            Nächste Frist:{" "}
            <span className="font-semibold tabular-nums">{formatDate(preview.due)}</span>{" "}
            <span className="text-muted-foreground">
              ·{" "}
              {preview.days < 0
                ? `seit ${-preview.days} ${-preview.days === 1 ? "Tag" : "Tagen"} überfällig`
                : preview.days === 0
                  ? "heute fällig"
                  : `in ${preview.days} ${preview.days === 1 ? "Tag" : "Tagen"}`}
            </span>
          </span>
        </div>
      )}

      <div className="mt-3 flex items-center justify-end gap-2">
        {state.ok && (
          <span className="mr-auto flex items-center gap-1 text-xs text-status-ok">
            <Check className="size-3.5" strokeWidth={2.5} /> Gespeichert
          </span>
        )}
        {state.error && (
          <span className="mr-auto text-xs text-status-overdue">{state.error}</span>
        )}
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          Schließen
        </Button>
        <Button type="submit" size="sm" disabled={isPending || !dateStr}>
          <Check className="size-4" /> {isPending ? "Speichern…" : "Speichern"}
        </Button>
      </div>
    </form>
  );
}
