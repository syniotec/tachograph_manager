import { ChevronRight } from "lucide-react";
import { Fragment } from "react";

export interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumb({ items }: { items: Crumb[] }) {
  if (items.length === 0) return null;
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-1.5 overflow-hidden text-xs"
    >
      {items.map((crumb, i) => {
        const last = i === items.length - 1;
        return (
          <Fragment key={`${crumb.label}-${i}`}>
            <span
              className={
                last
                  ? "truncate font-medium text-foreground"
                  : "shrink-0 text-muted-foreground"
              }
              aria-current={last ? "page" : undefined}
            >
              {crumb.label}
            </span>
            {!last && (
              <ChevronRight
                className="size-3 shrink-0 text-muted-foreground"
                strokeWidth={2}
              />
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
