"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

export const AccessibleTabs = TabsPrimitive.Root;

export const AccessibleTabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      "flex w-full flex-wrap items-stretch gap-1 rounded-md border border-ocean/14 bg-white/80 p-1 sm:inline-flex sm:w-auto sm:items-center",
      className
    )}
    {...props}
  />
));
AccessibleTabsList.displayName = "AccessibleTabsList";

export const AccessibleTabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-sm px-3 py-2 text-center text-support font-semibold text-ink-secondary transition-colors hover:text-ink data-[state=active]:bg-tidal data-[state=active]:text-white data-[state=active]:shadow-sm focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal sm:flex-initial sm:px-3.5 sm:text-body",
      className
    )}
    {...props}
  />
));
AccessibleTabsTrigger.displayName = "AccessibleTabsTrigger";

export const AccessibleTabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-4 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal",
      className
    )}
    {...props}
  />
));
AccessibleTabsContent.displayName = "AccessibleTabsContent";
