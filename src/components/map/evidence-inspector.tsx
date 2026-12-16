"use client";

import * as React from "react";
import Link from "next/link";
import * as Collapsible from "@radix-ui/react-collapsible";
import {
  ChevronDown,
  Crosshair,
  Download,
  ExternalLink,
  MapPin,
  Share2,
  X,
} from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { Metric } from "@/components/ui/metric";
import { SourceMetadata } from "@/components/ui/source-metadata";
import { ErrorState } from "@/components/ui/states";
import {
  formatAreaHa,
  formatCurrencyIdr,
  formatNumberId,
  formatPercentId,
  UNVERIFIED_STATUS_LABEL,
} from "@/lib/formatters";
import {
  MAP_CATEGORY_LABELS_ID,
  MAPPED_ASSET_NON_OWNERSHIP_NOTE,
  NO_SIGNAL_SAFETY_WARNING,
  SHARED_TEMPORAL_SUPPORT_NOTE,
} from "@/lib/geo/map-labels";
import {
  MODEL_LABELS_ID,
  SCREENING_CATEGORIES,
  type ProtocolType,
  type ScaleMeters,
  type ScreeningCategory,
  type ScreeningModel,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

export interface ActiveUnitScenarioContext {
  id: string;
  GMW23: ScreeningCategory;
  CGMD23: ScreeningCategory;
  SMR23: ScreeningCategory;
  adequate: boolean;
  changedVsBase: boolean;
}

export interface EvidenceInspectorProps {
  datasetVersion: string;
  releaseDate: string;
  selectedUnitId: string | null;
  scale: ScaleMeters;
  protocol: ProtocolType;
  activeModel: ScreeningModel;
  activeScenario?: ActiveUnitScenarioContext | null;
  unitDetail: Record<string, unknown> | null;
  loading: boolean;
  status?: "idle" | "loading" | "ready" | "not_found" | "error";
  error: string | null;
  filteredExportHref: string;
  technicalOpen?: boolean;
  compactHeader?: boolean;
  onTechnicalOpenChange?: (open: boolean) => void;
  onRetry: () => void;
  onSelectUnit: (unitId: string) => void;
  onFocusUnit?: () => void;
  onClearSelection: () => void;
}

function buildMultiscalePlainGuidance(
  cat: ScreeningCategory,
  adequate: boolean
): { reason: string; needed: string } {
  if (cat === "ASSET_REVIEW") {
    return {
      reason:
        "Terdapat irisan antara poligon aset produktif terpetakan (BIG/RBI) dan sinyal atau ketidaksepakatan produk mangrove 2023 pada skala ini.",
      needed:
        "Periksa penggunaan lahan aktif, batas persil aktual, kondisi vegetasi, dan hak tenurial sebelum tindakan apa pun.",
    };
  }
  if (!adequate || cat === "INSUFFICIENT") {
    return {
      reason:
        "Dukungan jumlah pusat piksel valid 30 m atau persentase cakupan belum memenuhi ambang skrining pada skala ini.",
      needed:
        "Tinjau citra resolusi lebih tinggi dan periksa konteks unit bersebelahan pada fragmen batas desa.",
    };
  }
  if (cat === "HABITAT_REVIEW") {
    return {
      reason:
        "Kesesuaian sumber mangrove 2023 kuat disertai keberadaan sinyal GMW 2025 tingkat unit tanpa poligon aset produktif terpetakan.",
      needed:
        "Lakukan verifikasi lapangan independen terhadap kondisi habitat mangrove, hidrologi, dan status kawasan.",
    };
  }
  if (cat === "NO_SIGNAL") {
    return {
      reason:
        "Belum ditemukan sinyal mangrove 2023, keberadaan GMW 2025, maupun referensi tambak terpetakan pada cakupan skrining ini.",
      needed:
        "Belum ditemukan indikasi dalam skrining bukan berarti aman; konfirmasi kondisi hidrologi atau pesisir bila diperlukan.",
    };
  }
  return {
    reason:
      "Bukti pemetaan lemah atau berbeda antarsumber mangrove, ketidakkonsistenan temporal, atau terdapat poligon aset di dalam unit.",
    needed:
      "Tinjau citra musiman bertanggal, periksa area ketidaksepakatan produk mangrove, dan verifikasi penggunaan lahan bila ada.",
  };
}

function formatAtlasUrl(datasetVersion: string, atlasPage: unknown): string | null {
  const num = Number(atlasPage);
  if (!Number.isFinite(num) || num <= 0) return null;
  const padded = String(Math.trunc(num)).padStart(2, "0");
  return `/datasets/${datasetVersion}/verification/atlas/atlas_${padded}.png`;
}

export function EvidenceInspector({
  datasetVersion,
  releaseDate,
  selectedUnitId,
  scale,
  protocol,
  activeModel,
  activeScenario = null,
  unitDetail,
  loading,
  status,
  error,
  filteredExportHref,
  technicalOpen,
  compactHeader = false,
  onTechnicalOpenChange,
  onRetry,
  onSelectUnit,
  onFocusUnit,
  onClearSelection,
}: EvidenceInspectorProps) {
  const [internalTechOpen, setInternalTechOpen] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState(false);
  const techOpen = technicalOpen ?? internalTechOpen;
  const techTriggerRef = React.useRef<HTMLButtonElement | null>(null);

  const handleTechOpenChange = React.useCallback(
    (next: boolean) => {
      if (onTechnicalOpenChange) {
        onTechnicalOpenChange(next);
      } else {
        setInternalTechOpen(next);
      }
      if (next) {
        requestAnimationFrame(() => {
          techTriggerRef.current?.scrollIntoView?.({
            behavior: "auto",
            block: "start",
          });
        });
      }
    },
    [onTechnicalOpenChange]
  );

  const handleCopyLink = () => {
    if (typeof window !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  if (!selectedUnitId) {
    return (
      <div className="space-y-4">
        <div>
          <span className="text-support font-semibold text-tidal-deep">
            Inspektor Bukti Spasial
          </span>
          <h2 className="mt-0.5 text-panel font-bold text-ink">
            Pilih Lokasi pada Peta
          </h2>
          <p className="mt-1.5 text-body leading-relaxed text-ink-secondary">
            Klik salah satu petak unit keputusan pada peta atau cari ID unit untuk membaca alasan prioritas pemeriksaan, bukti mangrove, NDVI, dan konteks penghidupan.
          </p>
        </div>

        <div className="rounded-md border border-ocean/15 bg-white/85 p-3.5 text-support leading-relaxed text-ink-secondary">
          <strong className="text-ink">Contoh lokasi:</strong>{" "}
          {scale === 300 ? (
            <>
              Buka unit <span className="font-mono text-ink">TB_300_980_33197</span> di Desa Tanjung Bunga (9,00 ha) untuk melihat tumpang tindih referensi perkebunan dan ketidaksepakatan produk mangrove.
            </>
          ) : (
            <>
              Anda berada pada resolusi <span className="font-mono text-ink">{scale} m</span>. Pilih petak pada peta untuk membuka rekam unit skala {scale} m.
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {scale === 300 ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => onSelectUnit("TB_300_980_33197")}
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>Buka Contoh TB_300_980_33197</span>
            </Button>
          ) : null}
          <Button variant="outline" size="sm" asChild>
            <a href={filteredExportHref} download>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh Daftar Terfilter (CSV)</span>
            </a>
          </Button>
        </div>

        <SourceMetadata
          datasetVersion={datasetVersion}
          releaseDate={releaseDate}
        />
      </div>
    );
  }

  const matchesSelection = Boolean(
    unitDetail && String(unitDetail.unit_id ?? "") === selectedUnitId
  );

  const effectivelyLoading =
    loading ||
    status === "loading" ||
    (!error && status !== "not_found" && status !== "error" && !matchesSelection);

  if (effectivelyLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="flex items-center justify-between">
          <span className="font-mono text-section font-medium text-ink">
            {selectedUnitId}
          </span>
          <IconButton
            ariaLabel="Tutup pemilihan unit"
            variant="ghost"
            onClick={onClearSelection}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
        <LoadingSkeleton label={`Memuat bukti lokasi ${selectedUnitId}...`} lines={6} />
      </div>
    );
  }

  if (status === "not_found") {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-section font-medium text-ink">
            {selectedUnitId}
          </span>
          <IconButton
            ariaLabel="Tutup pemilihan unit"
            variant="ghost"
            onClick={onClearSelection}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
        <ErrorState
          title="Lokasi tidak ditemukan"
          message={
            error ??
            `Rekam petak ${selectedUnitId} tidak ditemukan pada skala atau protokol yang dipilih.`
          }
          onRetry={onRetry}
        />
      </div>
    );
  }

  if (status === "error" || error || !unitDetail) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-section font-medium text-ink">
            {selectedUnitId}
          </span>
          <IconButton
            ariaLabel="Tutup pemilihan unit"
            variant="ghost"
            onClick={onClearSelection}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
        <ErrorState
          title="Gagal memuat detail lokasi"
          message={error ?? "Permintaan detail lokasi gagal diselesaikan."}
          onRetry={onRetry}
        />
      </div>
    );
  }

  const desa = String(unitDetail.desa ?? "");
  const areaHa = Number(unitDetail.area_ha ?? 0);
  const adequate = Boolean(
    activeScenario && scale === 300 ? activeScenario.adequate : unitDetail.adequate
  );
  const gmwCat = (
    activeScenario && scale === 300 ? activeScenario.GMW23 : unitDetail.GMW23 ?? "NO_SIGNAL"
  ) as ScreeningCategory;
  const cgmdCat = (
    activeScenario && scale === 300 ? activeScenario.CGMD23 : unitDetail.CGMD23 ?? "NO_SIGNAL"
  ) as ScreeningCategory;
  const smrCat = (
    activeScenario && scale === 300 ? activeScenario.SMR23 : unitDetail.SMR23 ?? "NO_SIGNAL"
  ) as ScreeningCategory;
  const effectiveMap: Record<ScreeningModel, ScreeningCategory> = {
    GMW23: gmwCat,
    CGMD23: cgmdCat,
    SMR23: smrCat,
  };
  const selectedCat = effectiveMap[activeModel] ?? smrCat;
  const baselineSelectedCat = String(
    unitDetail[activeModel] ?? unitDetail.SMR23 ?? "NO_SIGNAL"
  ) as ScreeningCategory;
  const selectedCatMeta = SCREENING_CATEGORIES[selectedCat];
  const selectedMapLabel = MAP_CATEGORY_LABELS_ID[selectedCat];

  const stage6e = (unitDetail.stage6e ?? null) as Record<string, string> | null;
  const stage6e5 = (unitDetail.stage6e5_visual_review ?? null) as Record<
    string,
    unknown
  > | null;
  const stage6f2 = (unitDetail.stage6f2_stability ?? null) as Record<
    string,
    unknown
  > | null;
  const econ = (unitDetail.economy_proxy ?? {}) as Record<string, number | null | string>;
  const hierarchy = (unitDetail.hierarchy ?? {}) as {
    parent_300m?: string;
    parent_600m?: string;
    child_300m_ids?: string[];
    child_150m_ids?: string[];
  };
  const centroid = (unitDetail.centroid_wgs84 ?? [null, null]) as [
    number | null,
    number | null,
  ];

  const fallbackGuidance = buildMultiscalePlainGuidance(selectedCat, adequate);
  const priorityTitle = stage6e
    ? stage6e.priority_label_id ?? selectedMapLabel.label
    : `${selectedMapLabel.label} (${MODEL_LABELS_ID[activeModel].label})`;
  const plainReason = stage6e?.decision_reason_id ?? fallbackGuidance.reason;
  const plainNeeded = stage6e?.verification_needed_id ?? fallbackGuidance.needed;
  const atlasUrl = stage6e5 ? formatAtlasUrl(datasetVersion, stage6e5.atlas_page) : null;

  const lbsHa = typeof unitDetail.lbs_big_ha === "number" ? unitDetail.lbs_big_ha : null;
  const tambakHa =
    typeof unitDetail.tambak_rbi_ha === "number" ? unitDetail.tambak_rbi_ha : null;
  const perkebunanHa =
    typeof unitDetail.perkebunan_rbi_ha === "number" ? unitDetail.perkebunan_rbi_ha : null;

  const mappedAssets: Array<{ label: string; ha: number }> = [];
  if (lbsHa !== null && lbsHa > 0) mappedAssets.push({ label: "Sawah baku (LBS)", ha: lbsHa });
  if (tambakHa !== null && tambakHa > 0) mappedAssets.push({ label: "Tambak (RBI)", ha: tambakHa });
  if (perkebunanHa !== null && perkebunanHa > 0) {
    mappedAssets.push({ label: "Perkebunan (RBI)", ha: perkebunanHa });
  }

  const selectedUnitExportHref = `/api/v1/export?source=units&scale=${scale}&protocol=${protocol}&model=${activeModel}&unitId=${encodeURIComponent(
    selectedUnitId
  )}${activeScenario && scale === 300 ? `&scenario=${encodeURIComponent(activeScenario.id)}` : ""}`;

  return (
    <div data-testid="evidence-inspector" className="space-y-3.5">
      {/* Header: Human-first location title + canonical ID */}
      {!compactHeader ? (
        <div className="flex items-start justify-between gap-2 border-b border-ocean/10 pb-3">
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold tracking-[-0.015em] text-ink">
              Detail Lokasi · Desa {desa}
            </h2>
            <div className="mt-0.5 font-mono text-support font-medium text-tidal-deep">
              {selectedUnitId}
            </div>
            <p className="mt-0.5 text-caption text-ink-muted">
              Skala {scale} m ({protocol === "absolute" ? "Protokol Absolut" : "Protokol Relatif"}) ·{" "}
              {formatAreaHa(areaHa, { areaType: "unit" })}
            </p>
          </div>
          <IconButton
            ariaLabel="Tutup detail lokasi"
            variant="ghost"
            onClick={onClearSelection}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
      ) : null}

      {/* 0. Active Sensitivity Scenario Context Banner */}
      {activeScenario && scale === 300 ? (
        <div
          data-testid="inspector-scenario-banner"
          className="rounded-md border border-tidal/35 bg-cloud px-3 py-2.5 text-caption leading-snug text-ink"
        >
          <div className="font-sans text-support font-semibold text-tidal-deep">
            Skenario Sensitivitas <span className="font-mono">{activeScenario.id}</span> · {MODEL_LABELS_ID[activeModel].label}: {selectedMapLabel.label}
          </div>
          <p className="mt-1 text-ink-secondary">
            {selectedCat !== baselineSelectedCat ? (
              <>
                Berubah dari baseline S121 ({" "}
                <strong className="text-ink">
                  {MAP_CATEGORY_LABELS_ID[baselineSelectedCat].label}
                </strong>
                {" "}→{" "}
                <strong className="text-ink">{selectedMapLabel.label}</strong>).
              </>
            ) : (
              <>
                Kategori sama dengan baseline S121 ({" "}
                <strong className="text-ink">{selectedMapLabel.label}</strong>).
              </>
            )}{" "}
            Prioritas pemeriksaan dasar, tinjauan citra komposit, dan estimasi ekonomi di bawah tetap merujuk <strong>Konteks Dasar (S121)</strong> karena tidak didefinisikan ulang per skenario.
          </p>
        </div>
      ) : null}

      {/* 1. Screening verdict & safety disclosure */}
      <EvidenceStatus
        tone={
          selectedCat === "ASSET_REVIEW"
            ? "asset_priority"
            : selectedCat === "HABITAT_REVIEW"
              ? "habitat_priority"
              : "hold"
        }
        label={
          activeScenario && scale === 300 && stage6e
            ? `${priorityTitle} · Konteks Baseline (S121)`
            : priorityTitle
        }
        detail={
          selectedCat === "NO_SIGNAL"
            ? NO_SIGNAL_SAFETY_WARNING
            : `${selectedMapLabel.label}: tunda intervensi fisik hingga pemeriksaan lapangan, hidrologi, dan tenurial diselesaikan.`
        }
      />

      {/* 2. Alasan lokasi diprioritaskan */}
      <div data-tour="inspector-rationale" className="space-y-1">
        <h3 className="text-[13px] font-bold text-ink">
          Alasan Lokasi Diprioritaskan
        </h3>
        <p className="text-[13px] leading-relaxed text-ink-secondary">
          {plainReason}
        </p>
      </div>

      {/* 3. Informasi yang perlu diperiksa + NDVI visual review + Atlas link */}
      <div className="rounded-md border border-ocean/15 bg-white/85 p-3 text-[12.5px] leading-relaxed">
        <h3 className="font-bold text-ink">Informasi yang Perlu Diperiksa</h3>
        <p className="mt-1 text-ink-secondary">{plainNeeded}</p>

        {stage6e5 ? (
          <div className="mt-2.5 space-y-2 border-t border-ocean/10 pt-2.5 text-[12px] text-ink-secondary">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-ink">
                Audit Visual ({String(stage6e5.review_id)}, Atlas hlm.{" "}
                {String(stage6e5.atlas_page)})
              </strong>
              <span className="font-mono font-semibold text-ink smr-tabular">
                <span>
                  {formatNumberId(Number(stage6e5.ndvi_median_2025), {
                    minimumFractionDigits: 3,
                    maximumFractionDigits: 3,
                  })}
                </span>{" "}
                {"->"}{" "}
                <span>
                  {formatNumberId(Number(stage6e5.ndvi_median_2026), {
                    minimumFractionDigits: 3,
                    maximumFractionDigits: 3,
                  })}
                </span>
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-ocean/10">
              <div
                className="h-full rounded-full bg-mangrove"
                style={{
                  width: `${Math.max(
                    8,
                    Math.min(100, Math.round(Number(stage6e5.ndvi_median_2026) * 100))
                  )}%`,
                }}
              />
            </div>

            <p className="text-[11.5px]">
              Median NDVI tahunan Sentinel-2 (2025 ke 2026); sebab perubahan belum terverifikasi.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {atlasUrl ? (
                <a
                  href={atlasUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-sm border border-ocean/20 bg-cloud px-2.5 py-1 text-[11.5px] font-semibold text-tidal-deep hover:bg-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Buka Atlas Bukti Hlm. {String(stage6e5.atlas_page)}</span>
                </a>
              ) : null}
              <Link
                href={`/verifikasi?unit=${encodeURIComponent(selectedUnitId)}&desa=${encodeURIComponent(desa)}${
                  stage6e5 ? "&queue=crosscheck44" : ""
                }`}
                className="inline-flex min-h-[34px] items-center rounded-sm border border-ocean/15 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-ink hover:bg-cloud"
              >
                Buka di Verifikasi
              </Link>
            </div>
          </div>
        ) : null}
      </div>

      {/* 4. Full-width Model Consensus (zero truncation) & Mapped Assets */}
      <div className="space-y-2.5 rounded-md border border-ocean/15 bg-cloud/80 p-3 text-[12px]">
        <div className="font-bold text-ink">
          Perbandingan 3 Model (Dukungan GMW 2025 Bersama)
        </div>
        <div className="space-y-1.5">
          {[
            { name: "GMW 2023", cat: gmwCat },
            { name: "CGMD 2023", cat: cgmdCat },
            { name: "Gabungan SMR", cat: smrCat },
          ].map((item) => {
            const swatch = SCREENING_CATEGORIES[item.cat].swatchHex;
            return (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 rounded-xs bg-white/85 px-2.5 py-1.5"
              >
                <span className="font-medium text-ink-secondary">{item.name}</span>
                <span className="inline-flex items-center gap-1.5 text-right font-semibold text-ink">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: swatch }}
                  />
                  <span>{MAP_CATEGORY_LABELS_ID[item.cat].label}</span>
                </span>
              </div>
            );
          })}
        </div>

        <div className="border-t border-ocean/10 pt-2">
          <div className="flex items-start justify-between gap-3">
            <span className="font-medium text-ink-secondary">Aset rujukan peta</span>
            <div className="text-right font-semibold text-ink">
              {mappedAssets.length > 0 ? (
                mappedAssets.map((a) => (
                  <div key={a.label} className="smr-tabular">
                    {a.label}: {formatAreaHa(a.ha, { areaType: "unit" })}
                  </div>
                ))
              ) : (
                <span className="font-normal text-ink-secondary">
                  Tidak ada aset terpetakan
                </span>
              )}
            </div>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-ink-secondary">
            {MAPPED_ASSET_NON_OWNERSHIP_NOTE}
          </p>
        </div>
      </div>

      {/* 5. Status Verifikasi */}
      <div className="rounded-md border border-ocean/15 bg-cloud/90 p-3 text-[12px]">
        <h3 className="font-bold text-ink">Status Verifikasi</h3>
        <dl className="mt-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-secondary">Status intervensi</dt>
            <dd className="text-right font-semibold text-[#732424]">
              Tahap Pra-Intervensi (Perlu Survei)
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-secondary">Kondisi habitat &amp; lahan aktif</dt>
            <dd className="font-semibold text-ink">{UNVERIFIED_STATUS_LABEL}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-secondary">Kesesuaian hidrologi &amp; hak kelola</dt>
            <dd className="font-semibold text-ink">{UNVERIFIED_STATUS_LABEL}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-secondary">Pemeriksaan silang citra</dt>
            <dd className="text-right font-medium text-ink">
              {stage6e5
                ? `${String(stage6e5.review_id)} · Menunggu survei lapangan`
                : "Di luar sampel 44 audit visual"}
            </dd>
          </div>
        </dl>
      </div>

      {/* Quick actions */}
      <div className="flex flex-wrap items-center gap-2">
        {onFocusUnit ? (
          <Button variant="outline" size="sm" onClick={onFocusUnit}>
            <Crosshair className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
            <span>Fokus peta</span>
          </Button>
        ) : null}
        <Button variant="outline" size="sm" onClick={handleCopyLink}>
          <Share2 className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
          <span>{copiedLink ? "Tersalin" : "Salin tautan"}</span>
        </Button>
      </div>

      {/* Progressive Disclosure: Data Teknis, Bukti & Provenans */}
      <Collapsible.Root
        open={techOpen}
        onOpenChange={handleTechOpenChange}
        className="rounded-md border border-ocean/20 bg-white/90 text-ink"
      >
        <Collapsible.Trigger
          ref={techTriggerRef}
          type="button"
          data-testid="technical-disclosure-trigger"
          data-tour="inspector-technical-trigger"
          className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-[12.5px] font-bold text-ink hover:bg-white"
        >
          <span>Data Teknis, Bukti Mangrove, NDVI &amp; Ekonomi</span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "h-4 w-4 shrink-0 text-ink-secondary transition-transform",
              techOpen && "rotate-180"
            )}
          />
        </Collapsible.Trigger>

        <Collapsible.Content
          data-testid="technical-disclosure-content"
          className="space-y-4 border-t border-ocean/12 px-3.5 py-3.5 text-[12px]"
        >
          {/* Technical Definition */}
          <div className="rounded-xs bg-cloud/85 p-2.5 text-[11.5px] leading-relaxed text-ink-secondary">
            <div className="font-bold text-ink">
              Definisi Kategori Ilmiah: {selectedCatMeta.labelId}
            </div>
            <p className="mt-0.5">{selectedCatMeta.descriptionId}</p>
            <p className="mt-1">{SHARED_TEMPORAL_SUPPORT_NOTE}</p>
          </div>

          {/* A. Spatial Unit ID, Coordinates & Resolution */}
          <div>
            <h4 className="font-bold text-ink">1. Identitas Spasial &amp; Kecukupan Data</h4>
            <dl className="mt-1.5 space-y-1">
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">ID Unit</dt>
                <dd className="font-mono font-medium text-ink">{selectedUnitId}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Titik tengah (WGS84)</dt>
                <dd className="font-mono text-ink">
                  {centroid[0] !== null && centroid[1] !== null
                    ? `${centroid[1].toFixed(5)}, ${centroid[0].toFixed(5)}`
                    : "Belum tercatat"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Luas poligon unit (EPSG:32749)</dt>
                <dd className="font-mono text-ink">
                  {formatAreaHa(areaHa, { digits: 4, areaType: "unit" })}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Piksel valid mangrove 30 m (2023)</dt>
                <dd className="font-mono text-ink">
                  {String(unitDetail.mangrove_valid30_px ?? 0)} /{" "}
                  {String(unitDetail.grid_30m_px ?? 0)} (ambang min.{" "}
                  {String(unitDetail.min_pixels ?? 10)})
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Piksel valid GMW 2025 (30 m)</dt>
                <dd className="font-mono text-ink">
                  {String(unitDetail.gmw_valid25_px ?? 0)} /{" "}
                  {String(unitDetail.grid_30m_px ?? 0)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Gerbang kecukupan data</dt>
                <dd className="font-mono font-semibold text-ink">
                  {adequate ? "MEMENUHI (PASS)" : "BELUM CUKUP (FAIL)"}
                </dd>
              </div>
              {hierarchy.parent_600m ? (
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-secondary">Induk 600 m</dt>
                  <dd className="font-mono text-ink">{hierarchy.parent_600m}</dd>
                </div>
              ) : null}
              {hierarchy.parent_300m ? (
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-secondary">Induk 300 m</dt>
                  <dd className="font-mono text-ink">{hierarchy.parent_300m}</dd>
                </div>
              ) : null}
            </dl>
          </div>

          {/* B. Mangrove Source Evidence, Consensus & Disagreement */}
          <div className="border-t border-ocean/12 pt-3">
            <h4 className="font-bold text-ink">
              2. Bukti Sumber Mangrove (Luas Raster Nominal 30 m)
            </h4>
            <dl className="mt-1.5 space-y-1">
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">GMW 2023 positif</dt>
                <dd className="font-mono text-ink">
                  {formatAreaHa(unitDetail.mang_gmw23_ha as number | null, {
                    areaType: "nominal",
                  })}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">CGMD 2023 positif</dt>
                <dd className="font-mono text-ink">
                  {formatAreaHa(unitDetail.mang_cgmd23_ha as number | null, {
                    areaType: "nominal",
                  })}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Konsensus keduanya (2023)</dt>
                <dd className="font-mono text-ink">
                  {formatAreaHa(unitDetail.mang_both23_ha as number | null, {
                    areaType: "nominal",
                  })}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Ketidaksepakatan sumber (2023)</dt>
                <dd className="font-mono text-ink">
                  {formatAreaHa(unitDetail.mang_disagree23_ha as number | null, {
                    areaType: "nominal",
                  })}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Rasio irisan/gabungan (IoU 2023)</dt>
                <dd className="font-mono text-ink">
                  {unitDetail.mang_iou23 !== null && unitDetail.mang_iou23 !== undefined
                    ? formatPercentId(Number(unitDetail.mang_iou23) * 100, 1)
                    : "Belum tercatat"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Kehadiran GMW 2025 (tingkat unit)</dt>
                <dd className="font-mono text-ink">
                  {formatAreaHa(unitDetail.mang_gmw25_ha as number | null, {
                    areaType: "nominal",
                  })}
                </dd>
              </div>
            </dl>
            <div className="mt-2 rounded-xs bg-cloud p-2 text-[11.5px] text-ink-secondary">
              <strong>Stabilitas:</strong> GMW 2023:{" "}
              <span className="font-semibold text-ink">
                {SCREENING_CATEGORIES[gmwCat].shortLabelId}
              </span>{" "}
              · CGMD 2023:{" "}
              <span className="font-semibold text-ink">
                {SCREENING_CATEGORIES[cgmdCat].shortLabelId}
              </span>{" "}
              · SMR:{" "}
              <span className="font-semibold text-ink">
                {SCREENING_CATEGORIES[smrCat].shortLabelId}
              </span>
              {stage6f2
                ? ` · Stabilitas 243 skenario: ${String(stage6f2.stability_class)} (${formatPercentId(
                    Number(stage6f2.base_match_pct),
                    1
                  )} cocok baseline)`
                : ""}
            </div>
          </div>

          {/* C. NDVI & Temporal Evidence */}
          <div className="border-t border-ocean/12 pt-3">
            <h4 className="font-bold text-ink">
              3. Bukti NDVI &amp; Temporal Sentinel-2 (Median Komposit vs Rata-Rata Petak)
            </h4>
            {stage6e5 ? (
              <div className="mt-2 grid grid-cols-2 gap-2.5 rounded-sm border border-ocean/12 bg-cloud/70 p-2.5">
                <Metric
                  label="Median NDVI 2025 (Komposit)"
                  value={formatNumberId(Number(stage6e5.ndvi_median_2025), {
                    minimumFractionDigits: 3,
                    maximumFractionDigits: 3,
                  })}
                  qualifier="Audit visual 44 rekaman"
                />
                <Metric
                  label="Median NDVI 2026 (Komposit)"
                  value={formatNumberId(Number(stage6e5.ndvi_median_2026), {
                    minimumFractionDigits: 3,
                    maximumFractionDigits: 3,
                  })}
                  qualifier={`Δ median ${formatNumberId(
                    Number(stage6e5.ndvi_median_difference),
                    { minimumFractionDigits: 3, maximumFractionDigits: 3 }
                  )}`}
                />
              </div>
            ) : null}
            <dl className="mt-2 space-y-1">
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Rata-rata NDVI Petak 2026</dt>
                <dd className="font-mono text-ink">
                  {formatNumberId(unitDetail.ndvi_mean26 as number | null, {
                    minimumFractionDigits: 3,
                    maximumFractionDigits: 3,
                  })}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Selisih rata-rata NDVI 2025–2026</dt>
                <dd className="font-mono text-ink">
                  {formatNumberId(unitDetail.ndvi_delta_mean as number | null, {
                    minimumFractionDigits: 3,
                    maximumFractionDigits: 3,
                  })}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Piksel valid Sentinel-2 2026 (10 m)</dt>
                <dd className="font-mono text-ink">
                  {String(unitDetail.s2_valid26_px ?? 0)} /{" "}
                  {String(unitDetail.grid_10m_px ?? 0)}
                </dd>
              </div>
            </dl>
          </div>

          {/* D. Productive Asset Context & Conditional Economy vs Verified Loss */}
          <div className="border-t border-ocean/12 pt-3">
            <h4 className="font-bold text-ink">
              4. Konteks Aset Produktif &amp; Proksi Ekonomi Bersyarat
              {activeScenario && scale === 300 ? " · Konteks Baseline (S121)" : ""}
            </h4>
            <dl className="mt-1.5 space-y-1">
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">LBS sawah terpetakan (poligon)</dt>
                <dd className="font-mono text-ink">
                  {formatAreaHa(unitDetail.lbs_big_ha as number | null, {
                    areaType: "unit",
                  })}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Tambak terpetakan (poligon)</dt>
                <dd className="font-mono text-ink">
                  {formatAreaHa(unitDetail.tambak_rbi_ha as number | null, {
                    areaType: "unit",
                  })}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Perkebunan terpetakan (poligon)</dt>
                <dd className="font-mono text-ink">
                  {formatAreaHa(unitDetail.perkebunan_rbi_ha as number | null, {
                    areaType: "unit",
                  })}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Irisan konflik pada perkebunan</dt>
                <dd className="font-mono text-ink">
                  {formatAreaHa(
                    unitDetail.perkebunan_rbi_mang_conflict23_ha as number | null,
                    { areaType: "nominal" }
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Irisan konflik pada LBS sawah</dt>
                <dd className="font-mono text-ink">
                  {formatAreaHa(unitDetail.lbs_big_mang_conflict23_ha as number | null, {
                    areaType: "nominal",
                  })}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Proksi bruto padi (50% aktif, 1 panen)</dt>
                <dd className="font-mono text-ink">
                  {formatCurrencyIdr(econ.gross_idr_50 as number | null)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Simulasi pendapatan bersih (moderat)</dt>
                <dd className="font-semibold text-tidal-deep">
                  {typeof econ.gross_idr_50 === "number" ? (
                    <span className="font-mono text-ink">
                      {formatCurrencyIdr(econ.gross_idr_50 * 0.58)}
                    </span>
                  ) : (
                    <Link href="/ekonomi" className="underline hover:text-ocean">
                      Buka simulasi skenario →
                    </Link>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <SourceMetadata
            datasetVersion={datasetVersion}
            releaseDate={releaseDate}
            className="bg-cloud/60"
          />
        </Collapsible.Content>
      </Collapsible.Root>

      {/* Export actions */}
      <div className="flex flex-wrap items-center gap-2 border-t border-ocean/12 pt-3">
        <Button variant="primary" size="sm" asChild>
          <a href={selectedUnitExportHref} download>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Unduh Unit Ini (CSV)</span>
          </a>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <a href={filteredExportHref} download>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Unduh Daftar Terfilter</span>
          </a>
        </Button>
      </div>
    </div>
  );
}
