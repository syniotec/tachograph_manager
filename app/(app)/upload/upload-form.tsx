"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { StatusChip, type StatusChipProps } from "@/components/domain/StatusChip";
import { Button } from "@/components/ui/button";
import {
  uploadTachoFiles,
  type UploadFileResult,
  type UploadState,
} from "./actions";

const initialState: UploadState = {};

// Map an ingest outcome to a chip. A duplicate is a data-quality flag, so it
// takes amber (incomplete) rather than honey; a clean skip (already on file)
// is neutral; a parse failure is vermilion (overdue).
function outcome(r: UploadFileResult): {
  status: StatusChipProps["status"];
  label: string;
} {
  if (r.parseStatus === "ERROR") return { status: "overdue", label: "Fehler" };
  if (!r.created) return { status: "neutral", label: "Bereits vorhanden" };
  if (r.isProbableDuplicate)
    return { status: "incomplete", label: "Mögliches Duplikat" };
  return { status: "ok", label: "Importiert" };
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Wird verarbeitet…" : "Hochladen"}
    </Button>
  );
}

export function UploadForm() {
  const [state, formAction] = useActionState(uploadTachoFiles, initialState);

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <form action={formAction} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="files" className="text-sm font-medium text-foreground">
            Tachograph-Dateien (.ddd)
          </label>
          <input
            id="files"
            name="files"
            type="file"
            accept=".ddd"
            multiple
            required
            className="block w-full cursor-pointer rounded-lg border border-border bg-background text-sm text-foreground file:mr-3 file:cursor-pointer file:border-0 file:bg-muted file:px-3 file:py-2 file:text-sm file:font-medium file:text-foreground hover:file:bg-muted/70"
          />
          <p className="text-xs text-muted-foreground">
            Mehrere Dateien möglich. Identische Downloads werden übersprungen.
          </p>
        </div>

        {state.error && (
          <p role="alert" className="text-xs text-destructive">
            {state.error}
          </p>
        )}

        <SubmitButton />
      </form>

      {state.results && state.results.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-foreground">Ergebnis</h2>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {state.results.map((r, i) => {
              const o = outcome(r);
              return (
                <li
                  key={`${r.originalName}-${i}`}
                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm text-foreground">
                      {r.originalName}
                    </span>
                    {r.parseStatus !== "ERROR" && (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {r.episodeCount} Fahrten
                      </span>
                    )}
                  </div>
                  <StatusChip status={o.status}>{o.label}</StatusChip>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
