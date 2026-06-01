import { cn } from "@/lib/utils";

// Pulsing placeholder block. Pauses for users who prefer reduced motion.
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-muted-foreground/15 motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}
