"use client";

import { Check } from "lucide-react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Calibration57bState, setCalibration57b } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="xs" variant="outline" disabled={pending}>
      {pending ? "…" : "Speichern"}
    </Button>
  );
}

// Inline §57b date entry rendered on the calibration row. defaultValue prefills
// an already-set date (YYYY-MM-DD) so the field doubles as edit + first-entry.
export function Calibration57bForm({
  vehicleId,
  defaultValue,
}: {
  vehicleId: string;
  defaultValue?: string;
}) {
  const [state, formAction] = useActionState<Calibration57bState, FormData>(
    setCalibration57b,
    {},
  );

  return (
    <form action={formAction} className="flex items-center gap-1.5">
      <input type="hidden" name="vehicleId" value={vehicleId} />
      <Input
        type="date"
        name="date"
        defaultValue={defaultValue}
        aria-label="§57b-Prüfdatum"
        className="h-7 w-[8.5rem] text-xs"
      />
      <SubmitButton />
      {state.ok && (
        <span className="flex items-center gap-0.5 text-2xs text-status-ok">
          <Check className="size-3" strokeWidth={2.5} />
          Gespeichert
        </span>
      )}
      {state.error && <span className="text-2xs text-status-overdue">{state.error}</span>}
    </form>
  );
}
