import { getTranslations } from "next-intl/server";
import { getSessionCompanyId } from "@/lib/auth/session";
import { deadlinesToCsv } from "@/lib/deadlines/csv";
import { listDeadlines } from "@/lib/deadlines/queries";

// CSV export of the deadlines table. Served as an attachment so the browser
// downloads it; the filename carries the export date.
export async function GET() {
  const [companyId, t] = await Promise.all([getSessionCompanyId(), getTranslations()]);
  const rows = await listDeadlines(companyId);
  const csv = deadlinesToCsv(t, rows);
  const filename = `${t("nav.deadlines").toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
