import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

export const numberedInsetListActionClass = "max-sm:size-11 pointer-coarse:size-11 [&_svg]:text-tertiary-foreground";

export function InsetList({ className, numbered, ...props }: ComponentProps<"ul"> & { numbered?: boolean }) {
  return (
    <ul
      role="list"
      className={cn("m-0 list-none divide-y divide-border rounded-lg bg-card-subtle-surface px-3", numbered && "border border-border bg-card px-0", className)}
      {...props}
    />
  );
}

export function InsetListItem({
  children,
  action,
  number,
  className,
  ...props
}: ComponentProps<"li"> & { action?: ReactNode; number?: number }) {
  return (
    <li className={cn(
      "flex min-w-0 items-center justify-between gap-3 py-2",
      number != null && "min-h-11 items-start gap-2 px-2 py-1.5 sm:gap-3 sm:px-3",
      className,
    )} {...props}>
      {number != null ? (
        <div className="flex min-w-0 flex-1 items-baseline gap-2 pt-1 max-sm:pt-3 pointer-coarse:pt-3 sm:gap-3">
          <span aria-hidden="true" className="w-5 shrink-0 text-center text-xs tabular-nums text-muted-foreground">
            {number}
          </span>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      ) : <div className="min-w-0 flex-1">{children}</div>}
      {action ? <div className="shrink-0">{action}</div> : null}
    </li>
  );
}
