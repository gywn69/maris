import * as React from "react";
import { UNKNOWN_VALUE_LABEL } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface MetricProps {
  label: string;
  value: string | null | undefined;
  unit?: string;
  qualifier?: string;
  nullFallback?: string;
  className?: string;
}

export function Metric({
  label,
  value,
  unit,
  qualifier,
  nullFallback = UNKNOWN_VALUE_LABEL,
  className,
}: MetricProps) {
  const isMissing = value === null || value === undefined || value.trim() === "";

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <span className="text-support font-semibold text-ink-secondary">{label}</span>
      {isMissing ? (
        <span className="py-1 font-sans text-section font-semibold text-ink-secondary">
          {nullFallback}
        </span>
      ) : (
        <div className="flex items-baseline gap-1.5">
          <strong className="font-mono text-metric font-medium text-ink smr-tabular">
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
