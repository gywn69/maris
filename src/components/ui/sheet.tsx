"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;

export interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  side?: "right" | "left" | "bottom";
  title: string;
  description?: string;
}

export const SheetContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  SheetContentProps
>(({ side = "right", title, description, className, children, ...props }, ref) => {
  const sideClasses: Record<NonNullable<SheetContentProps["side"]>, string> = {
    right:
      "inset-y-0 right-0 h-full w-[min(92vw,380px)] rounded-l-lg border-l",
    left:
      "inset-y-0 left-0 h-full w-[min(92vw,340px)] rounded-r-lg border-r",
    bottom:
      "inset-x-0 bottom-0 max-h-[82dvh] w-full rounded-t-lg border-t",
  };

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ocean/35 backdrop-blur-[2px]" />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          "smr-glass-coachmark fixed z-50 flex flex-col overflow-y-auto p-5 text-ink shadow-glass-lg focus:outline-none",
          sideClasses[side],
          className
        )}
        {...props}
      >
        {side === "bottom" ? (
          <div
            aria-hidden="true"
            className="mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-ocean/25"
          />
        ) : null}
        <div className="flex items-start justify-between gap-3 border-b border-ocean/12 pb-3">
          <div className="space-y-0.5">
            <DialogPrimitive.Title className="text-panel font-bold text-ink">
              {title}
            </DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="text-support text-ink-secondary">
                {description}
              </DialogPrimitive.Description>
            ) : null}
          </div>
          <DialogPrimitive.Close
            aria-label="Tutup panel"
            className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-sm text-ink-secondary hover:bg-ocean/10 hover:text-ink focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </DialogPrimitive.Close>
        </div>
        <div className="mt-4 flex-1">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
});

SheetContent.displayName = "SheetContent";
