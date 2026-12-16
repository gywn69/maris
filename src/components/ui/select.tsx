"use client";

import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface SelectProps {
  id?: string;
  label: string;
  hideLabel?: boolean;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function Select({
  id,
  label,
  hideLabel = false,
  value,
  onValueChange,
  options,
  placeholder = "Pilih opsi",
  disabled = false,
  className,
}: SelectProps) {
  const generatedId = React.useId();
  const selectId = id ?? generatedId;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={selectId}
        className={cn(
          "text-support font-medium text-ink-muted",
          hideLabel && "sr-only"
        )}
      >
        {label}
      </label>
      <SelectPrimitive.Root value={value} onValueChange={onValueChange} disabled={disabled}>
        <SelectPrimitive.Trigger
          id={selectId}
          aria-label={label}
          className="smr-glass-control inline-flex min-h-[44px] w-full min-w-0 items-center justify-between gap-2 rounded-sm px-3.5 py-2 text-body font-medium text-ink hover:bg-white/85 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal disabled:opacity-55 [&>span]:min-w-0 [&>span]:truncate [&>span]:text-left"
        >
          <SelectPrimitive.Value placeholder={placeholder} />
          <SelectPrimitive.Icon asChild>
            <ChevronDown className="h-4 w-4 shrink-0 text-ink-secondary" aria-hidden="true" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            className="smr-glass-inspector z-50 max-h-80 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-md bg-white/95 p-1.5 text-ink shadow-glass-lg"
          >
            <SelectPrimitive.Viewport className="space-y-0.5">
              {options.map((opt) => (
                <SelectPrimitive.Item
                  key={opt.value}
                  value={opt.value}
                  disabled={opt.disabled}
                  className="relative flex min-h-[40px] cursor-pointer select-none items-center rounded-xs py-2 pl-8 pr-3 text-body text-ink outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-tidal/12 data-[highlighted]:text-tidal-deep data-[disabled]:opacity-50"
                >
                  <span className="absolute left-2.5 flex h-4 w-4 items-center justify-center">
                    <SelectPrimitive.ItemIndicator>
                      <Check className="h-4 w-4 text-tidal" aria-hidden="true" />
                    </SelectPrimitive.ItemIndicator>
                  </span>
                  <div className="flex flex-col">
                    <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                    {opt.description ? (
                      <span className="text-support text-ink-secondary">{opt.description}</span>
                    ) : null}
                  </div>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </div>
  );
}
