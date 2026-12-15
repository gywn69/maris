"use client";

import * as React from "react";
import * as Collapsible from "@radix-ui/react-collapsible";
import { ChevronDown, Database } from "lucide-react";
import { formatIsoDateId } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface SourceMetadataProps {
  datasetVersion: string;
  releaseDate: string;
  authoritativeCrs?: string;
  ruleVersion?: string;
  sources?: ReadonlyArray<{ label: string; value: string }>;
  defaultOpen?: boolean;
  className?: string;
}

export function SourceMetadata({
  datasetVersion,
  releaseDate,
  authoritativeCrs = "EPSG:32749 (UTM Zona 49S)",
  ruleVersion = "6E-v0.1-screening",
  sources = [
    { label: "Mangrove 2023", value: "GMW v4 & CGMD pada masker piksel valid bersama 30 m" },
    { label: "Gerbang temporal", value: "GMW 2025 tingkat unit (bukan bukti persistensi piksel)" },
    { label: "Citra komposit", value: "Sentinel-2 & Dynamic World 10 m tahunan 2025/2026 (Stage 6B V2)" },
    { label: "Referensi aset", value: "BIG LBS & RBI (diambil 27 Nov 2026; penggunaan aktif belum terverifikasi)" },
    { label: "Proksi ekonomi", value: "BPS Kubu Raya 2023 (2.894 kg/ha) & Bapanas Kalbar Jan 2026 (Rp7.831/kg)" },
  ],
  defaultOpen = false,
  className,
}: SourceMetadataProps) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <Collapsible.Root
      open={open}
      onOpenChange={setOpen}
      className={cn(
        "rounded-md border border-ocean/18 bg-white/70 text-ink",
        className
      )}
    >
      <Collapsible.Trigger
        type="button"
        className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-ui font-semibold text-ink hover:bg-white/80 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
      >
        <span className="flex items-center gap-2">
          <Database className="h-4 w-4 shrink-0 text-tidal" aria-hidden="true" />
          <span>Data, Provenans & Batasan Metode</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "h-4 w-4 shrink-0 text-ink-secondary transition-transform duration-150",
            open && "rotate-180"
          )}
        />
      </Collapsible.Trigger>

      <Collapsible.Content className="border-t border-ocean/12 px-3.5 py-3 text-support">
        <dl className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <dt className="text-ink-muted">Versi paket data</dt>
            <dd className="font-mono text-caption font-medium text-ink">{datasetVersion}</dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <dt className="text-ink-muted">Tanggal pembekuan data</dt>
            <dd className="font-medium text-ink">{formatIsoDateId(releaseDate)}</dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <dt className="text-ink-muted">CRS luasan otoritatif</dt>
            <dd className="font-mono text-caption font-medium text-ink">{authoritativeCrs}</dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <dt className="text-ink-muted">Versi aturan skrining</dt>
            <dd className="font-mono text-caption font-medium text-ink">{ruleVersion}</dd>
          </div>
        </dl>

        <div className="mt-3 space-y-1.5 border-t border-ocean/12 pt-2.5">
          {sources.map((item) => (
            <div key={item.label} className="leading-snug">
              <span className="font-semibold text-ink">{item.label}: </span>
              <span className="text-ink-secondary">{item.value}</span>
            </div>
          ))}
        </div>

        <p className="mt-3 rounded-xs bg-cloud px-2.5 py-2 text-support leading-relaxed text-ink-secondary">
          Status validasi independen lapangan, hidrologi, tenurial, laju garis pantai, dan NPV ekonomi lokal berstatus{" "}
          <span className="font-mono text-caption font-semibold text-ink">HOLD</span>. Kategori menunjukkan urutan pemeriksaan, bukan persetujuan intervensi.
        </p>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
