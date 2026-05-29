import type { ReactNode } from "react";
import { AppRail } from "@/components/shell/AppRail";
import { getSessionRole } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const role = await getSessionRole();

  return (
    <div className="flex h-dvh min-h-0">
      <AppRail role={role} />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
