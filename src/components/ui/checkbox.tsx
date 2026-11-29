"use client";

import * as React from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CheckboxProps {
  id?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({
  id,
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  className,
}: CheckboxProps) {
  const generatedId = React.useId();
  const checkboxId = id ?? generatedId;

  return (
    <div
      className={cn(
        "flex min-h-[44px] items-start gap-3 py-1.5",
        disabled && "opacity-65",
        className
      )}
    >
      <CheckboxPrimitive.Root
        id={checkboxId}
        checked={checked}
        onCheckedChange={(state) => onCheckedChange(state === true)}
        disabled={disabled}
        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-xs border border-ocean/40 bg-white/90 text-white transition-colors data-[state=checked]:border-tidal data-[state=checked]:bg-tidal focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal disabled:cursor-not-allowed"
      >
        <CheckboxPrimitive.Indicator className="flex items-center justify-center">
          <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
      <div className="flex flex-col leading-snug">
        <label
          htmlFor={checkboxId}
          className={cn(
            "text-body font-medium text-ink select-none",
            disabled && "cursor-not-allowed"
          )}
        >
          {label}
        </label>
        {description ? (
          <span className="mt-0.5 text-support text-ink-secondary">{description}</span>
        ) : null}
      </div>
    </div>
  );
}
