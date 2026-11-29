import * as React from "react";
import { formatNumberId } from "@/lib/formatters";
import { SCREENING_CATEGORIES, type ScreeningCategory } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export interface MapLegendItemProps {
  category: ScreeningCategory;
  count: number;
  areaSharePct?: number;
  active?: boolean;
  onSelect?: (category: ScreeningCategory) => void;
  className?: string;
}

/**
 * Accessible legend row pairing color swatch + distinct inner geometry mark (never color alone)
 * + Indonesian plain-language label + tabular unit count.
 */
export function MapLegendItem({
  category,
  count,
  areaSharePct,
  active = false,
  onSelect,
  className,
}: MapLegendItemProps) {
  const meta = SCREENING_CATEGORIES[category];

  const swatchInnerSymbol: Record<ScreeningCategory, React.ReactNode> = {
    ASSET_REVIEW: <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />,
    HABITAT_REVIEW: <span className="h-2 w-0.5 bg-white" aria-hidden="true" />,
    WEAK_REVIEW: <span className="h-0.5 w-2 bg-white" aria-hidden="true" />,
    INSUFFICIENT: <span className="h-1.5 w-1.5 rotate-45 border border-white" aria-hidden="true" />,
    NO_SIGNAL: null,
  };

  const content = (
    <>
      <span
        aria-hidden="true"
        style={{
          backgroundColor: meta.swatchHex,
          borderColor: meta.borderHex ?? "rgba(16, 47, 58, 0.28)",
        }}
        className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border"
      >
        {swatchInnerSymbol[category]}
      </span>
      <span className="flex-1 text-left text-support font-medium text-ink">
        {meta.labelId}
      </span>
      <span className="font-mono text-support font-medium text-ink smr-tabular">
        {formatNumberId(count)}
        {areaSharePct !== undefined ? (
          <span className="ml-1 text-ink-secondary">
            ({formatNumberId(areaSharePct, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%)
          </span>
        ) : null}
      </span>
    </>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        aria-pressed={active}
        onClick={() => onSelect(category)}
        className={cn(
          "flex min-h-[40px] w-full items-center gap-2.5 rounded-sm px-2.5 py-1.5 transition-colors hover:bg-white/70 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal",
          active && "bg-white/90 ring-1 ring-tidal",
          className
        )}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={cn("flex min-h-[34px] items-center gap-2.5 px-1 py-1", className)}>
      {content}
    </div>
  );
}
