import { getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/shell/AppHeader";
import { UploadForm } from "./upload-form";

export default async function UploadPage() {
  const t = await getTranslations();

  return (
    <>
      <AppHeader title={t("nav.upload")} tooltip={t("upload.tooltip")} />
      <main className="min-h-0 flex-1 overflow-auto bg-muted/30 p-4 md:p-6">
        <UploadForm />
      </main>
    </>
  );
}
