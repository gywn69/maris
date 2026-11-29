import * as React from "react";
import { cn } from "@/lib/utils";

export type GlassVariant =
  | "nav"
  | "control"
  | "panel"
  | "inspector"
  | "coachmark"
  | "opaque";

export type GlassRadius = "xs" | "sm" | "md" | "lg";

const variantClassMap: Record<GlassVariant, string> = {
  nav: "smr-glass-nav",
  control: "smr-glass-control",
  panel: "smr-glass-panel",
  inspector: "smr-glass-inspector",
  coachmark: "smr-glass-coachmark",
  opaque: "smr-surface-opaque",
};

const radiusClassMap: Record<GlassRadius, string> = {
  xs: "rounded-xs",
  sm: "rounded-sm",
  md: "rounded-md",
  lg: "rounded-lg",
};

export interface GlassSurfaceProps extends React.HTMLAttributes<HTMLElement> {
  as?: "div" | "section" | "aside" | "header" | "nav" | "article";
  variant?: GlassVariant;
  radius?: GlassRadius;
  padded?: boolean;
}

export const GlassSurface = React.forwardRef<HTMLElement, GlassSurfaceProps>(
  (
    {
      as: Component = "div",
      variant = "panel",
      radius = "lg",
      padded = false,
      className,
      children,
      ...props
    },
    ref
  ) => {
    return React.createElement(
      Component,
      {
        ref,
        "data-glass-variant": variant,
        className: cn(
          variantClassMap[variant],
          radiusClassMap[radius],
          padded && "p-5",
          "text-ink transition-colors duration-150",
          className
        ),
        ...props,
      },
      children
    );
  }
);

GlassSurface.displayName = "GlassSurface";
