import { Skeleton } from "@/components/ui/skeleton";

// Reusable loading scaffolds that mirror the real layouts closely enough that
// content swaps in without a jump (no layout shift on hydration).

export function StatTilesSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-2 rounded-lg border border-border bg-background p-4"
        >
          <Skeleton className="h-2.5 w-16" />
          <Skeleton className="h-7 w-10" />
          <Skeleton className="h-2 w-12" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background">
      <div className="flex h-9 items-center gap-3 border-b border-border bg-muted/40 px-3">
        <Skeleton className="h-2 w-20" />
        <Skeleton className="h-2 w-16" />
        <Skeleton className="h-2 w-24" />
        <Skeleton className="ml-auto h-2 w-12" />
      </div>
      <ul className="divide-y divide-border">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="flex h-12 items-center gap-3 px-3">
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="h-2.5 w-14" />
            <Skeleton className="h-2.5 w-40" />
            <Skeleton className="ml-auto h-5 w-16 rounded-full" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="rounded-lg border border-border bg-background p-4">
        <Skeleton className="h-2.5 w-32" />
        <Skeleton className="mt-4 h-48 w-full" />
      </div>
    </div>
  );
}
