"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  mono?: boolean;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  label: string;
  hideLabel?: boolean;
  value: T;
  onValueChange: (value: T) => void;
  options: ReadonlyArray<SegmentedOption<T>>;
  className?: string;
}

export function SegmentedControl<T extends string>({
  label,
  hideLabel = false,
  value,
  onValueChange,
  options,
  className,
}: SegmentedControlProps<T>) {
  const groupId = React.useId();

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const enabled = options.filter((o) => !o.disabled);
    const currentIdx = enabled.findIndex((o) => o.value === value);
    if (currentIdx === -1) return;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      const next = enabled[(currentIdx + 1) % enabled.length];
      if (next) onValueChange(next.value);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      const prev = enabled[(currentIdx - 1 + enabled.length) % enabled.length];
      if (prev) onValueChange(prev.value);
    }
  };

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <span
        id={groupId}
        className={cn(
          "text-support font-medium text-ink-muted",
          hideLabel && "sr-only"
        )}
      >
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={groupId}
        onKeyDown={handleKeyDown}
        className="flex w-full flex-wrap items-stretch gap-1 rounded-2xl border border-ocean/10 bg-[#ECE4D3]/80 p-1 sm:inline-flex sm:w-auto sm:items-center sm:rounded-full"
      >
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={opt.disabled}
              tabIndex={active ? 0 : -1}
              onClick={() => onValueChange(opt.value)}
              className={cn(
                "inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-xl px-3.5 py-1.5 text-center text-ui transition-all focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial sm:rounded-full sm:px-4",
                opt.mono && "font-mono smr-tabular",
                active
                  ? "bg-[image:var(--g-estuary)] font-semibold text-white shadow-sm"
                  : "bg-transparent font-medium text-ink-secondary hover:bg-[#FFFDF8]/70 hover:text-ink"
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
