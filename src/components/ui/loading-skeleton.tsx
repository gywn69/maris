import * as React from "react";
import { cn } from "@/lib/utils";

export interface LoadingSkeletonProps {
  label?: string;
  lines?: number;
  className?: string;
}

export function LoadingSkeleton({
  label = "Memuat data penelitian...",
  lines = 3,
  className,
}: LoadingSkeletonProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn("space-y-2.5 py-2", className)}
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          aria-hidden="true"
          className={cn(
            "h-4 animate-pulse rounded-xs bg-ocean/12",
            idx === lines - 1 ? "w-2/3" : "w-full"
          )}
        />
      ))}
    </div>
  );
}
