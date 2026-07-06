import { ChevronRight } from "lucide-react";
import Link from "next/link";

// Card-section header with a title and an optional "see all" link, used
// wherever a page embeds a truncated list of another entity's items.
export function SectionHeader({
  title,
  href,
  allLabel,
}: {
  title: string;
  href?: string;
  allLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {href && allLabel && (
        <Link
          href={href}
          className="inline-flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground"
        >
          {allLabel}
          <ChevronRight className="size-3.5" strokeWidth={2} />
        </Link>
      )}
    </div>
  );
}
