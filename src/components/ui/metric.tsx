import * as React from "react";
import { UNKNOWN_VALUE_LABEL } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface MetricProps {
  label: string;
  value: string | null | undefined;
  unit?: string;
  qualifier?: string;
  nullFallback?: string;
  compact?: boolean;
  className?: string;
}

export function Metric({
  label,
  value,
  unit,
  qualifier,
  nullFallback = UNKNOWN_VALUE_LABEL,
  compact = false,
  className,
}: MetricProps) {
  const isMissing = value === null || value === undefined || value.trim() === "";

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <span className="text-support font-semibold text-ink-secondary">{label}</span>
      {isMissing ? (
        <span className="min-h-[2.25rem] py-1 font-sans text-section font-semibold text-ink-secondary">
          {nullFallback}
        </span>
      ) : (
        <div className="flex min-h-[2.25rem] flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <strong
            className={cn(
              "font-mono font-medium text-ink smr-tabular",
              compact
                ? "whitespace-nowrap text-[clamp(1.125rem,1.35vw,1.5rem)] leading-[1.25]"
                : "text-metric leading-[1.2]"
            )}
          >
            {value}
          </strong>
          {unit ? (
            <span className="font-mono text-support font-medium text-ink-secondary">
              {unit}
            </span>
          ) : null}
        </div>
      )}
      {qualifier ? (
        <span className="text-support leading-snug text-ink-secondary">{qualifier}</span>
      ) : null}
    </div>
  );
}
