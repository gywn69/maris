import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap font-sans font-semibold transition-all focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal disabled:pointer-events-none disabled:opacity-55 select-none",
  {
    variants: {
      variant: {
        primary:
          "bg-[image:var(--g-estuary)] text-white shadow-[0_6px_16px_rgba(16,47,58,0.18),inset_0_1px_0_rgba(255,255,255,0.2)] hover:brightness-110 active:translate-y-[0.5px] border border-ocean/80",
        secondary:
          "bg-[image:var(--g-sand)] text-ink border border-ocean/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] hover:brightness-[0.98]",
        outline:
          "bg-[#FFFDF8] text-ink border border-ocean/20 shadow-[0_2px_6px_rgba(16,47,58,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] hover:border-tidal hover:bg-white",
        ghost:
          "bg-transparent text-ink-secondary hover:bg-ocean/8 hover:text-ink active:bg-ocean/12",
        danger:
          "bg-screening-asset text-white hover:opacity-95 active:opacity-90 border border-transparent shadow-sm",
      },
      size: {
        sm: "min-h-[44px] px-4 py-2 text-support rounded-full",
        md: "min-h-[46px] px-5 py-2.5 text-ui rounded-full",
        lg: "min-h-[52px] px-6 py-3 text-[15.5px] tracking-[-0.01em] rounded-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type = "button", ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

export interface IconButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  ariaLabel: string;
  variant?: "glass" | "ghost" | "primary" | "outline";
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ ariaLabel, variant = "glass", className, type = "button", children, ...props }, ref) => {
    const variantClasses: Record<NonNullable<IconButtonProps["variant"]>, string> = {
      glass: "smr-glass-control text-ink hover:bg-white/85",
      ghost: "bg-transparent text-ink-secondary hover:bg-ocean/10 hover:text-ink",
      primary: "bg-tidal text-white hover:bg-tidal-hover",
      outline: "bg-white/80 text-ink border border-ocean/25 hover:border-tidal",
    };

    return (
      <button
        ref={ref}
        type={type}
        aria-label={ariaLabel}
        className={cn(
          "inline-flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal disabled:opacity-55",
          variantClasses[variant],
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

IconButton.displayName = "IconButton";
