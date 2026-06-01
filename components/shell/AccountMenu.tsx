"use client";

import { Menu } from "@base-ui/react/menu";
import { LogOut } from "lucide-react";
import { logout } from "@/lib/auth/actions";
import type { Role } from "@/lib/auth/roles";

const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Administrator",
  FLEET_MANAGER: "Fuhrparkleiter",
  DISPATCHER: "Disponent",
};

// Account avatar in the header. Click opens a dropdown (Base UI Menu, portalled)
// with the signed-in identity and the logout action. Visible on every breakpoint,
// so it's the single home for logout — the rail and mobile drawer no longer carry it.
export function AccountMenu({
  initials,
  role,
}: {
  initials: string;
  role: Role;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Konto"
        className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-ink text-2xs font-semibold text-white outline-none transition-opacity hover:opacity-90 focus-visible:ring-3 focus-visible:ring-ring/50 data-[popup-open]:ring-3 data-[popup-open]:ring-ring/50"
      >
        {initials}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
          <Menu.Popup className="min-w-48 origin-[var(--transform-origin)] rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md outline-none">
            <div className="flex items-center gap-2.5 px-2 py-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-2xs font-semibold text-white">
                {initials}
              </span>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-medium text-foreground">
                  {initials}
                </p>
                <p className="text-2xs text-muted-foreground">
                  {ROLE_LABEL[role]}
                </p>
              </div>
            </div>

            <Menu.Separator className="my-1 h-px bg-border" />

            <Menu.Item
              onClick={() => logout()}
              className="flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm text-foreground outline-none data-[highlighted]:bg-muted"
            >
              <LogOut className="size-4 shrink-0" strokeWidth={2} />
              Abmelden
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
