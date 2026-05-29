"use server";

import { revalidatePath } from "next/cache";
import { recomputeDeadlines } from "@/lib/deadlines/recompute";
import type { ParseStatusValue } from "@/lib/ddd/types";
import { ingestTachoFile } from "@/lib/ingest/ingestTachoFile";

// Pilot tenant. Until Supabase auth surfaces the signed-in user's companyId,
// every upload is folded into company 1 (see lib/auth/session.ts).
const COMPANY_ID = 1;

export interface UploadFileResult {
  originalName: string;
  parseStatus: ParseStatusValue;
  /** false when an identical download was already on file (skipped). */
  created: boolean;
  isProbableDuplicate: boolean;
  episodeCount: number;
}

export interface UploadState {
  results?: UploadFileResult[];
  error?: string;
}

// Server action behind the /upload form. Streams each selected .ddd into the
// ingest pipeline (parse → persist), then reports a per-file outcome so the UI
// can distinguish imported / duplicate / already-on-file / parse-error.
export async function uploadTachoFiles(
  _prev: UploadState,
  formData: FormData,
): Promise<UploadState> {
  const files = formData
    .getAll("files")
    .filter((f): f is File => f instanceof File && f.size > 0);

  if (files.length === 0) {
    return { error: "Bitte mindestens eine .ddd-Datei auswählen." };
  }

  const results: UploadFileResult[] = [];
  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await ingestTachoFile({
      companyId: COMPANY_ID,
      buffer,
      originalName: file.name,
      storagePath: `upload://${file.name}`,
    });
    results.push({
      originalName: file.name,
      parseStatus: result.parseStatus,
      created: result.created,
      isProbableDuplicate: result.isProbableDuplicate,
      episodeCount: result.episodeCount,
    });
  }

  // Refresh the deadline clocks now that file last-activity dates may have moved.
  await recomputeDeadlines(COMPANY_ID);

  revalidatePath("/upload");
  revalidatePath("/deadlines");
  return { results };
}
