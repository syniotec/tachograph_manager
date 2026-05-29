import { formatDate } from "../format";
import { driverLabel, vehicleLabel } from "../sessions/labels";
import { DEADLINE_STATUS_LABEL, DEADLINE_TYPE_LABEL } from "./labels";
import type { DeadlineRow } from "./queries";

// German Excel reads `;`-separated, UTF-8-with-BOM, CRLF files cleanly — using a
// comma here would land every row in one cell on a German locale.
const SEP = ";";
const HEADER = ["Typ", "Bezug", "Basis", "Fällig am", "Status"];
// UTF-8 byte-order mark; prefixed so Excel detects the encoding.
const BOM = "﻿";

function subject(d: DeadlineRow): string {
  if (d.driverId && d.driver) return driverLabel(d.driver);
  return vehicleLabel(d.vehicle);
}

// Quote a field when it contains the separator, a quote, or a line break, and
// double any embedded quotes (RFC 4180).
export function escapeCsv(value: string): string {
  if (/[";\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function deadlinesToCsv(rows: DeadlineRow[]): string {
  const lines = [HEADER.join(SEP)];
  for (const d of rows) {
    const cells = [
      DEADLINE_TYPE_LABEL[d.type],
      subject(d),
      d.lastCompletedAt ? formatDate(d.lastCompletedAt) : "",
      d.nextDueAt ? formatDate(d.nextDueAt) : "",
      DEADLINE_STATUS_LABEL[d.status],
    ];
    lines.push(cells.map(escapeCsv).join(SEP));
  }
  // Leading BOM so Excel detects UTF-8; CRLF line endings per RFC 4180.
  return `${BOM}${lines.join("\r\n")}\r\n`;
}
