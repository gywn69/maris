import * as React from "react";
import { AlertTriangle, FileX2, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassSurface } from "@/components/ui/glass-surface";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <GlassSurface
      variant="panel"
      radius="md"
      padded
      className={cn("flex flex-col items-start gap-3", className)}
    >
      <div className="flex items-center gap-2.5 text-ink">
        <SearchX className="h-5 w-5 shrink-0 text-tidal" aria-hidden="true" />
        <h3 className="text-section font-bold">{title}</h3>
      </div>
      <p className="text-body text-ink-secondary">{description}</p>
      {actionLabel && onAction ? (
        <Button variant="outline" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </GlassSurface>
  );
}

export interface ErrorStateProps {
  title?: string;
  code?: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = "Gagal memuat data penelitian",
  code,
  message,
  retryLabel = "Coba muat ulang",
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-md border border-[#A94343]/40 bg-[#FCF1F1] p-4 text-ink shadow-sm",
        className
      )}
    >
      <div className="flex items-center gap-2.5 text-[#732424]">
        <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
        <h3 className="text-section font-bold">{title}</h3>
        {code ? (
          <span className="ml-auto rounded-xs bg-white/80 px-2 py-0.5 font-mono text-support font-medium text-[#732424]">
            {code}
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-body text-ink">{message}</p>
      {onRetry ? (
        <div className="mt-3">
          <Button variant="outline" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export interface UnavailableDataStateProps {
  layerName: string;
  reason: string;
  alternativeNote?: string;
  className?: string;
}

export function UnavailableDataState({
  layerName,
  reason,
  alternativeNote,
  className,
}: UnavailableDataStateProps) {
  return (
    <div
      className={cn(
        "rounded-md border border-ocean/20 bg-cloud/90 p-3.5 text-ink",
        className
      )}
    >
      <div className="flex items-center gap-2 text-ink">
        <FileX2 className="h-4 w-4 shrink-0 text-ink-secondary" aria-hidden="true" />
        <span className="text-support font-bold">{layerName}</span>
        <span className="ml-auto rounded-xs border border-ocean/20 bg-white px-2 py-0.5 font-mono text-[12px] font-medium text-ink-secondary">
          Belum tersedia
        </span>
      </div>
      <p className="mt-1.5 text-support leading-relaxed text-ink-secondary">{reason}</p>
      {alternativeNote ? (
        <p className="mt-1.5 text-support font-medium text-tidal-deep">{alternativeNote}</p>
      ) : null}
    </div>
  );
}
