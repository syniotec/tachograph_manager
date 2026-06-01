// German display formatters. Tachograph block timestamps are recorded in UTC,
// so we format in UTC verbatim (no local-zone shift) — this keeps the displayed
// times identical to the .ddd ground truth the operator downloaded.
const dateFmt = new Intl.DateTimeFormat("de-DE", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const timeFmt = new Intl.DateTimeFormat("de-DE", {
  timeZone: "UTC",
  hour: "2-digit",
  minute: "2-digit",
});

const dateTimeFmt = new Intl.DateTimeFormat("de-DE", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const timeSecFmt = new Intl.DateTimeFormat("de-DE", {
  timeZone: "UTC",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export const formatDate = (d: Date): string => dateFmt.format(d);
export const formatTime = (d: Date): string => timeFmt.format(d);
export const formatTimeSec = (d: Date): string => timeSecFmt.format(d);
export const formatDateTime = (d: Date): string => dateTimeFmt.format(d);

// Seconds → "1 Std. 23 Min." / "23 Min." (German fleet shorthand).
export function formatDuration(totalSec: number): string {
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.round((totalSec % 3600) / 60);
  if (hours > 0) return `${hours} Std. ${minutes} Min.`;
  return `${minutes} Min.`;
}
