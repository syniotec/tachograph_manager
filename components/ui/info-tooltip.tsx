"use client";

import { Popover } from "@base-ui/react/popover";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

// An info affordance: a small "i" button that reveals an explanatory bubble.
// Built on Popover (click) rather than a hover tooltip so it works on touch and
// with the keyboard — the explanations should be reachable on every device.
export function InfoTooltip({
  text,
  label,
  side = "bottom",
  align = "start",
  className,
}: {
  text: string;
  label?: string;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  className?: string;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={label ?? text}
        className={cn(
          "inline-grid size-5 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <Info className="size-3.5" strokeWidth={2} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side={side} align={align} sideOffset={6} className="z-50">
          <Popover.Popup className="max-w-sm origin-[var(--transform-origin)] rounded-lg border border-border bg-popover px-3 py-2 text-xs leading-relaxed whitespace-pre-line text-popover-foreground shadow-lg outline-none">
            {text}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
