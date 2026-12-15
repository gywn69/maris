import * as React from "react";
import { AlertCircle, CheckCircle2, Clock, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export type EvidenceGateTone =
  | "technical_pass"
  | "hold"
  | "pending"
  | "not_authorized"
  | "asset_priority"
  | "habitat_priority";

export interface EvidenceStatusProps {
  tone: EvidenceGateTone;
  label: string;
  detail?: string;
  className?: string;
}

const toneConfig: Record<
  EvidenceGateTone,
  { bg: string; border: string; text: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  technical_pass: {
    bg: "bg-[#EEF7F4]",
    border: "border-[#2D806C]/45",
    text: "text-[#195446]",
    Icon: CheckCircle2,
  },
  hold: {
    bg: "bg-[#FCF7EC]",
    border: "border-[#C99A43]/55",
    text: "text-[#6E4E12]",
    Icon: Clock,
  },
  pending: {
    bg: "bg-[#F2F4F6]",
    border: "border-[#858C95]/55",
    text: "text-[#3D444D]",
    Icon: Clock,
  },
  not_authorized: {
    bg: "bg-[#FCF1F1]",
    border: "border-[#A94343]/45",
    text: "text-[#732424]",
    Icon: ShieldAlert,
  },
  asset_priority: {
    bg: "bg-[#FCF1F1]",
    border: "border-l-[3px] border-l-[#A94343] border-[#A94343]/35",
    text: "text-[#732424]",
    Icon: AlertCircle,
  },
  habitat_priority: {
    bg: "bg-[#EEF7F4]",
    border: "border-l-[3px] border-l-[#2D806C] border-[#2D806C]/35",
    text: "text-[#195446]",
    Icon: AlertCircle,
  },
};

export function EvidenceStatus({ tone, label, detail, className }: EvidenceStatusProps) {
  const cfg = toneConfig[tone];
  const Icon = cfg.Icon;

  if (detail) {
    return (
      <div
        className={cn(
          "rounded-2xl border px-4 py-3.5",
          cfg.bg,
          cfg.border,
          className
        )}
      >
        <div className={cn("flex items-center gap-2 text-support font-semibold", cfg.text)}>
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </div>
        <p className="mt-1 text-support font-normal leading-relaxed text-ink">{detail}</p>
      </div>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-caption font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]",
        cfg.bg,
        cfg.border,
        cfg.text,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
