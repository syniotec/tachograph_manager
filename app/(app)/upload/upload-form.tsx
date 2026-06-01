"use client";

import {
  Copy,
  File as FileIcon,
  FileCheck,
  FileDigit,
  FileX,
  UploadCloud,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useRef, useState } from "react";
import { StatusChip, type StatusChipProps } from "@/components/domain/StatusChip";
import { Button } from "@/components/ui/button";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import type { Translate } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";
import {
  uploadTachoFiles,
  type UploadFileResult,
  type UploadState,
} from "./actions";

const initialState: UploadState = {};

interface OutcomeMeta {
  status: StatusChipProps["status"];
  label: string;
  Icon: typeof FileCheck;
  iconClass: string;
  subtitle: string;
}

// Map an ingest outcome to its row presentation. A duplicate is a data-quality
// flag, so it takes amber (incomplete) rather than honey; a clean skip (already
// on file) is neutral; a parse failure is vermilion (overdue).
function outcomeMeta(t: Translate, r: UploadFileResult): OutcomeMeta {
  if (r.parseStatus === "ERROR")
    return {
      status: "overdue",
      label: t("upload.outcome.errorTitle"),
      Icon: FileX,
      iconClass: "text-status-overdue",
      subtitle: t("upload.outcome.errorDescription"),
    };
  if (!r.created)
    return {
      status: "neutral",
      label: t("upload.outcome.duplicateTitle"),
      Icon: FileIcon,
      iconClass: "text-muted-foreground",
      subtitle: t("upload.outcome.duplicateDescription"),
    };
  if (r.isProbableDuplicate)
    return {
      status: "incomplete",
      label: t("upload.outcome.probableDuplicateTitle"),
      Icon: Copy,
      iconClass: "text-status-incomplete",
      subtitle: t("upload.outcome.probableDuplicateDescription"),
    };
  return {
    status: "ok",
    label: t("upload.outcome.importedTitle"),
    Icon: FileCheck,
    iconClass: "text-status-ok",
    subtitle: t("upload.outcome.importedDescription", { count: r.episodeCount }),
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface Picked {
  name: string;
  size: number;
}

export function UploadForm() {
  const t = useTranslations();
  const [state, formAction, isPending] = useActionState(
    uploadTachoFiles,
    initialState,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [dragActive, setDragActive] = useState(false);

  function syncFromInput() {
    const files = inputRef.current?.files;
    setPicked(files ? [...files].map((f) => ({ name: f.name, size: f.size })) : []);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    const dropped = [...e.dataTransfer.files].filter((f) =>
      f.name.toLowerCase().endsWith(".ddd"),
    );
    if (dropped.length === 0 || !inputRef.current) return;
    // Assign the dropped files onto the real input so the form submits them.
    const dt = new DataTransfer();
    for (const f of dropped) dt.items.add(f);
    inputRef.current.files = dt.files;
    syncFromInput();
  }

  function clearPicked() {
    if (inputRef.current) inputRef.current.value = "";
    setPicked([]);
  }

  const showResults = !!state.results && !isPending;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <form action={formAction} className="flex flex-col gap-4">
        <div>
          <span className="mb-1.5 block text-sm font-medium text-foreground">
            {t("upload.dropTitle")}
          </span>
          {/* Whole zone is a label, so a click anywhere opens the picker. */}
          <label
            htmlFor="files"
            onDragEnter={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node))
                setDragActive(false);
            }}
            onDrop={onDrop}
            className={cn(
              "group flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors",
              "has-[:focus-visible]:border-brand has-[:focus-visible]:outline-none",
              dragActive
                ? "border-brand bg-misty/50 ring-4 ring-brand/10"
                : "border-border bg-background hover:border-brand/50 hover:bg-misty/30",
            )}
          >
            <input
              id="files"
              name="files"
              ref={inputRef}
              type="file"
              accept=".ddd"
              multiple
              required
              onChange={syncFromInput}
              className="sr-only"
            />
            <span
              className={cn(
                "grid size-12 place-items-center rounded-full transition-colors",
                dragActive
                  ? "bg-brand text-white"
                  : "bg-muted text-muted-foreground group-hover:bg-brand/10 group-hover:text-brand",
              )}
            >
              <UploadCloud className="size-6" strokeWidth={2} />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-foreground">
                {dragActive ? (
                  <span className="text-brand">{t("upload.dropActive")}</span>
                ) : (
                  t.rich("upload.dropIdle", {
                    browse: (chunks) => (
                      <span className="text-brand underline-offset-2 group-hover:underline">
                        {chunks}
                      </span>
                    ),
                  })
                )}
              </span>
              <span className="text-xs text-muted-foreground">{t("upload.dropHint")}</span>
            </div>
          </label>
          <p className="mt-2 text-xs text-muted-foreground">{t("upload.fileHint")}</p>
        </div>

        {/* Selected, pre-submit. */}
        {picked.length > 0 && !isPending && !showResults && (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
            {picked.map((f) => (
              <li
                key={f.name}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileDigit className="size-4 shrink-0 text-muted-foreground" strokeWidth={2} />
                  <span className="truncate text-sm text-foreground">{f.name}</span>
                </div>
                <span className="shrink-0 text-2xs text-muted-foreground tabular-nums">
                  {formatBytes(f.size)}
                </span>
              </li>
            ))}
          </ul>
        )}

        {state.error && (
          <p role="alert" className="text-xs text-destructive">
            {t(state.error)}
          </p>
        )}

        <div className="flex items-center gap-2">
          <Button type="submit" disabled={isPending || picked.length === 0}>
            {isPending
              ? t("upload.submitBusy")
              : picked.length > 1
                ? t("upload.submitMany", { count: picked.length })
                : t("upload.submitIdle")}
          </Button>
          {picked.length > 0 && !isPending && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearPicked}
              className="text-muted-foreground"
            >
              <X className="size-4" strokeWidth={2} />
              {t("upload.reset")}
            </Button>
          )}
        </div>
      </form>

      {/* Processing — server actions give no byte progress, so this is an
          indeterminate state rather than a fabricated percentage. */}
      {isPending && picked.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-foreground">{t("upload.processing")}</h2>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
            {picked.map((f) => (
              <li key={f.name} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileDigit className="size-4 shrink-0 text-muted-foreground" strokeWidth={2} />
                    <span className="truncate text-sm text-foreground">{f.name}</span>
                  </div>
                  <span className="shrink-0 text-2xs text-muted-foreground">
                    {t("upload.processingActive")}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full w-1/3 animate-pulse rounded-full bg-brand" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Final outcomes. */}
      {showResults && state.results!.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-semibold text-foreground">{t("upload.result")}</h2>
            <InfoTooltip text={t("upload.duplicateTooltip")} />
          </div>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
            {state.results!.map((r, i) => {
              const o = outcomeMeta(t, r);
              return (
                <li
                  key={`${r.originalName}-${i}`}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex min-w-0 flex-col">
                    <div className="flex items-center gap-2.5">
                      <o.Icon className={cn("size-4 shrink-0", o.iconClass)} strokeWidth={2} />
                      <span className="truncate text-sm text-foreground">
                        {r.originalName}
                      </span>
                    </div>
                    <span className="ml-[26px] text-xs text-muted-foreground tabular-nums">
                      {o.subtitle}
                    </span>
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
