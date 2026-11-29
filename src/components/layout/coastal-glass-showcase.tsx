"use client";

import * as React from "react";
import Link from "next/link";
import {
  Download,
  Info,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  SlidersHorizontal,
} from "lucide-react";
import {
  AccessibleTabs,
  AccessibleTabsContent,
  AccessibleTabsList,
  AccessibleTabsTrigger,
} from "@/components/ui/accessible-tabs";
import { Button, IconButton } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { GlassSurface } from "@/components/ui/glass-surface";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { MapLegendItem } from "@/components/ui/map-legend-item";
import { Metric } from "@/components/ui/metric";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { SourceMetadata } from "@/components/ui/source-metadata";
import {
  EmptyState,
  ErrorState,
  UnavailableDataState,
} from "@/components/ui/states";
import { Tooltip } from "@/components/ui/tooltip";
import {
  formatAreaHa,
  formatCurrencyIdr,
  formatNumberId,
} from "@/lib/formatters";
import {
  MODEL_LABELS_ID,
  SCREENING_CATEGORIES,
  type ScreeningCategory,
  type ScreeningModel,
  type VillageFilter,
} from "@/lib/schemas";

export interface ShowcaseInitialData {
  datasetVersion: string;
  releaseDate: string;
  totalAreaHa: number;
  unitsByScale: Record<"150" | "300" | "600", number>;
  modelCounts300m: Record<ScreeningModel, Record<ScreeningCategory, number>>;
  unavailableLayers: Array<{
    id: string;
    label_id: string;
    reason_id: string;
  }>;
  demoUnit: {
    unit_id: string;
    review_id: string;
    desa: string;
    area_ha: number;
    verification_priority: string;
    priority_label_id: string;
    decision_reason_id: string;
    verification_needed_id: string;
    mang_gmw23_ha: number;
    mang_cgmd23_ha: number;
    perkebunan_rbi_ha: number;
    perkebunan_rbi_mang_conflict23_ha: number;
    mangrove_valid30_px: number;
    grid_30m_px: number;
    lbs_big_ha: number;
    gross_idr_50: number | null;
    ndvi_median_2025: number;
    ndvi_median_2026: number;
    ndvi_median_diff: number;
  };
}

const SCALE_OPTIONS = [
  { value: "150", label: "150 m", mono: true },
  { value: "300", label: "300 m", mono: true },
  { value: "600", label: "600 m", mono: true },
] as const;

const MODEL_OPTIONS = [
  { value: "SMR23", label: "SMR (Gabungan)" },
  { value: "GMW23", label: "Model GMW 2023" },
  { value: "CGMD23", label: "Model CGMD 2023" },
] as const;

const VILLAGE_OPTIONS = [
  { value: "ALL", label: "Semua Desa Pilot (2 Desa)" },
  { value: "Kuala Karang", label: "Desa Kuala Karang" },
  { value: "Tanjung Bunga", label: "Desa Tanjung Bunga" },
] as const;

const CATEGORY_ORDER: readonly ScreeningCategory[] = [
  "ASSET_REVIEW",
  "HABITAT_REVIEW",
  "WEAK_REVIEW",
  "INSUFFICIENT",
  "NO_SIGNAL",
];

export function CoastalGlassShowcase({ data }: { data: ShowcaseInitialData }) {
  const [scale, setScale] = React.useState<"150" | "300" | "600">("300");
  const [model, setModel] = React.useState<ScreeningModel>("SMR23");
  const [village, setVillage] = React.useState<VillageFilter>("ALL");
  const [selectedCategory, setSelectedCategory] = React.useState<ScreeningCategory | null>(null);

  const [showScreeningLayer, setShowScreeningLayer] = React.useState(true);
  const [showImageryLayer, setShowImageryLayer] = React.useState(true);
  const [showProductiveLayer, setShowProductiveLayer] = React.useState(false);

  const [leftOpen, setLeftOpen] = React.useState(true);
  const [rightOpen, setRightOpen] = React.useState(true);
  const [uiStatePreview, setUiStatePreview] = React.useState<"normal" | "loading" | "empty" | "error">("normal");

  const activeCounts = data.modelCounts300m[model];
  const activeUnitTotal = data.unitsByScale[scale];

  const exportHref = React.useMemo(() => {
    const params = new URLSearchParams({
      source: "units",
      scale,
      protocol: "absolute",
      desa: village,
      model,
    });
    if (selectedCategory) {
      params.set("category", selectedCategory);
    }
    return `/api/v1/export?${params.toString()}`;
  }, [scale, village, model, selectedCategory]);

  const handleToggleCategory = (cat: ScreeningCategory) => {
    setSelectedCategory((prev) => (prev === cat ? null : cat));
  };

  const layerControlsContent = (
    <div className="space-y-4">
      <div>
        <span className="text-support font-semibold text-tidal-deep">
          Lapisan Peta &amp; Legenda
        </span>
        <h2 className="mt-0.5 text-panel font-bold text-ink">
          Kontrol Skrining Pesisir
        </h2>
      </div>

      <Select
        label="Cakupan Wilayah Desa"
        value={village}
        onValueChange={(v) => setVillage(v as VillageFilter)}
        options={VILLAGE_OPTIONS}
      />

      <div className="space-y-1 border-t border-ocean/12 pt-3">
        <span className="text-support font-semibold text-ink-secondary">
          Lapisan Data Aktif
        </span>
        <Checkbox
          checked={showScreeningLayer}
          onCheckedChange={setShowScreeningLayer}
          label={`Grid skrining ${scale} m (${formatNumberId(activeUnitTotal)} unit)`}
          description={MODEL_LABELS_ID[model].label}
        />
        <Checkbox
          checked={showImageryLayer}
          onCheckedChange={setShowImageryLayer}
          label="Citra Sentinel-2 · Komposit 2026"
          description="Resolusi 10 m, dipotong pada batas wilayah kajian"
        />
        <Checkbox
          checked={showProductiveLayer}
          onCheckedChange={setShowProductiveLayer}
          label="Referensi aset produktif (BIG/RBI)"
          description="LBS sawah, tambak, dan perkebunan terpetakan"
        />
      </div>

      {/* Explicit Unavailable Stage 5 Notice (Preserved Requirement) */}
      <div className="space-y-2 border-t border-ocean/12 pt-3">
        {data.unavailableLayers.slice(0, 1).map((u) => (
          <UnavailableDataState
            key={u.id}
            layerName={u.label_id}
            reason={u.reason_id}
          />
        ))}
      </div>

      <div className="space-y-1.5 border-t border-ocean/12 pt-3">
        <div className="flex items-center justify-between">
          <span className="text-support font-bold text-ink">
            Legenda Kategori (300 m)
          </span>
          {selectedCategory ? (
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className="text-support font-semibold text-tidal-deep underline"
            >
              Reset filter
            </button>
          ) : null}
        </div>
        {CATEGORY_ORDER.map((cat) => (
          <MapLegendItem
            key={cat}
            category={cat}
            count={activeCounts[cat]}
            active={selectedCategory === cat}
            onSelect={handleToggleCategory}
          />
        ))}
      </div>

      <div className="rounded-sm bg-white/65 p-3 text-support leading-relaxed text-ink-secondary">
        <strong className="font-mono text-ink">
          {formatNumberId(activeUnitTotal)} unit
        </strong>{" "}
        · {formatAreaHa(data.totalAreaHa)} pada wilayah studi.{" "}
        <strong className="font-semibold text-ink">
          Tidak ada indikasi bukan berarti aman.
        </strong>{" "}
        Kategori menunjukkan urutan pemeriksaan lapangan, bukan persetujuan intervensi.
      </div>
    </div>
  );

  const inspectorContent = (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-support font-semibold text-tidal-deep">
            Contoh Unit Terverifikasi · Stage 6E
          </span>
          <h2 className="mt-0.5 text-panel font-bold text-ink">
            Detail Lokasi Skrining
          </h2>
        </div>
        <EvidenceStatus tone="not_authorized" label="Belum Diizinkan" />
      </div>

      <div className="rounded-sm border border-ocean/15 bg-white/75 px-3.5 py-2.5">
        <div className="font-mono text-section font-medium text-ink">
          {data.demoUnit.unit_id}
        </div>
        <div className="mt-0.5 text-support text-ink-secondary">
          Desa {data.demoUnit.desa} · Skala 300 m ·{" "}
          {formatAreaHa(data.demoUnit.area_ha, { areaType: "unit" })}
        </div>
      </div>

      {scale !== "300" ? (
        <div className="rounded-sm border border-tidal/35 bg-white/85 p-3 text-support text-ink">
          Anda sedang meninjau resolusi <strong className="font-mono">{scale} m</strong> (
          {formatNumberId(activeUnitTotal)} unit). Pengenal unit tidak digabungkan diam-diam lintas resolusi; pada Fase 3 pemilihan unit akan dipetakan ulang secara eksplisit ke induk/anaknya.
        </div>
      ) : null}

      <EvidenceStatus
        tone="asset_priority"
        label={data.demoUnit.priority_label_id}
        detail="Tunda intervensi fisik hingga pemeriksaan penggunaan lahan aktif dan hak tenurial selesai dilakukan."
      />

      <AccessibleTabs defaultValue="bukti">
        <AccessibleTabsList aria-label="Rincian unit spasial">
          <AccessibleTabsTrigger value="bukti">Bukti Spasial</AccessibleTabsTrigger>
          <AccessibleTabsTrigger value="ekonomi">Konteks Ekonomi</AccessibleTabsTrigger>
          <AccessibleTabsTrigger value="states">Uji Komponen UI</AccessibleTabsTrigger>
        </AccessibleTabsList>

        <AccessibleTabsContent value="bukti" className="space-y-4">
          <div>
            <h3 className="text-section font-bold text-ink">
              Alasan Prioritas Pemeriksaan
            </h3>
            <p className="mt-1 text-body leading-relaxed text-ink-secondary">
              {data.demoUnit.decision_reason_id}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-md border border-ocean/12 bg-white/70 p-3.5">
            <Metric
              label="Median NDVI 2025 (6E.5)"
              value={formatNumberId(data.demoUnit.ndvi_median_2025, {
                minimumFractionDigits: 3,
                maximumFractionDigits: 3,
              })}
              qualifier="Komposit tahunan 10 m"
            />
            <Metric
              label="Median NDVI 2026 (6E.5)"
              value={formatNumberId(data.demoUnit.ndvi_median_2026, {
                minimumFractionDigits: 3,
                maximumFractionDigits: 3,
              })}
              qualifier={`Selisih ${formatNumberId(data.demoUnit.ndvi_median_diff, {
                minimumFractionDigits: 3,
                maximumFractionDigits: 3,
              })} (sebab belum terverifikasi)`}
            />
          </div>

          <dl className="space-y-2 border-t border-ocean/12 pt-3 text-support">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-secondary">Sinyal GMW 2023 (nominal)</dt>
              <dd className="font-mono font-medium text-ink">
                {formatAreaHa(data.demoUnit.mang_gmw23_ha, { areaType: "nominal" })}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-secondary">Sinyal CGMD 2023 (nominal)</dt>
              <dd className="font-mono font-medium text-ink">
                {formatAreaHa(data.demoUnit.mang_cgmd23_ha, { areaType: "nominal" })}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-secondary">Irisan konflik pada perkebunan</dt>
              <dd className="font-mono font-medium text-ink">
                {formatAreaHa(data.demoUnit.perkebunan_rbi_mang_conflict23_ha, {
                  areaType: "nominal",
                })}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-secondary">Piksel valid 30 m</dt>
              <dd className="font-mono font-medium text-ink">
                {data.demoUnit.mangrove_valid30_px} / {data.demoUnit.grid_30m_px}
              </dd>
            </div>
          </dl>

          <div className="rounded-sm bg-cloud p-3 text-support">
            <span className="font-bold text-ink">Langkah pemeriksaan berikutnya: </span>
            <span className="text-ink-secondary">
              {data.demoUnit.verification_needed_id}
            </span>
          </div>
        </AccessibleTabsContent>

        <AccessibleTabsContent value="ekonomi" className="space-y-3">
          <Metric
            label="Luas LBS Sawah Terpetakan (BIG)"
            value={formatNumberId(data.demoUnit.lbs_big_ha, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
            unit="ha"
            qualifier="Nol luas LBS terpetakan bukan bukti ketiadaan produksi di lapangan."
          />
          <Metric
            label="Proksi Nilai Bruto Padi (Asumsi 50% Aktif)"
            value={
              data.demoUnit.gross_idr_50 !== null
                ? formatCurrencyIdr(data.demoUnit.gross_idr_50)
                : null
            }
            nullFallback="Tidak dihitung (tanpa LBS terpetakan)"
            qualifier="Semantik null dipertahankan untuk unit tanpa poligon LBS."
          />
          <div className="flex flex-wrap gap-2 pt-1">
            <EvidenceStatus tone="hold" label="NPV Lokal: HOLD" />
            <EvidenceStatus tone="hold" label="Kerugian Dihindari: HOLD" />
          </div>
        </AccessibleTabsContent>

        <AccessibleTabsContent value="states" className="space-y-3">
          <p className="text-support text-ink-secondary">
            Pratinjau ketahanan antarmuka untuk keadaan pemuatan, kosong, dan galat pada sistem komponen Fase 2:
          </p>
          <SegmentedControl
            label="Simulasi Keadaan Komponen"
            value={uiStatePreview}
            onValueChange={setUiStatePreview}
            options={[
              { value: "normal", label: "Normal" },
              { value: "loading", label: "Memuat" },
              { value: "empty", label: "Kosong" },
              { value: "error", label: "Galat" },
            ]}
          />
          {uiStatePreview === "loading" ? <LoadingSkeleton lines={4} /> : null}
          {uiStatePreview === "empty" ? (
            <EmptyState
              title="Tidak ada unit sesuai filter"
              description="Ubah pilihan desa atau kategori skrining untuk menampilkan kembali unit keputusan."
              actionLabel="Kembalikan ke semula"
              onAction={() => setUiStatePreview("normal")}
            />
          ) : null}
          {uiStatePreview === "error" ? (
            <ErrorState
              code="DATASET_UNAVAILABLE"
              message="Berkas subset publik belum ditemukan. Jalankan skrip ETL sesuai panduan bootstrap."
              onRetry={() => setUiStatePreview("normal")}
            />
          ) : null}
          {uiStatePreview === "normal" ? (
            <div className="rounded-sm border border-ocean/15 bg-white/80 p-3 text-support text-ink-secondary">
              Seluruh komponen memiliki indikator fokus keyboard yang jelas, target sentuh minimal 44 px, dan fallback permukaan padat <span className="font-mono text-ink">#F4F7F6</span>.
            </div>
          ) : null}
        </AccessibleTabsContent>
      </AccessibleTabs>

      <div className="flex flex-wrap items-center gap-2 border-t border-ocean/12 pt-3">
        <Button variant="primary" size="sm" asChild>
          <a href={exportHref} download>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Unduh CSV Terfilter</span>
          </a>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/verifikasi">Buka Antrean 28 Unit Aset</Link>
        </Button>
      </div>

      <SourceMetadata
        datasetVersion={data.datasetVersion}
        releaseDate={data.releaseDate}
      />
    </div>
  );

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Top Floating Control Bar (62% white, 18px blur) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <GlassSurface
          variant="control"
          radius="md"
          className="flex flex-wrap items-center gap-3 px-3.5 py-2.5"
        >
          <div className="hidden lg:block">
            <IconButton
              ariaLabel={leftOpen ? "Sembunyikan panel lapisan kiri" : "Tampilkan panel lapisan kiri"}
              variant="ghost"
              onClick={() => setLeftOpen((o) => !o)}
            >
              {leftOpen ? (
                <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
              ) : (
                <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
              )}
            </IconButton>
          </div>

          <SegmentedControl
            label="Model Skrining"
            hideLabel
            value={model}
            onValueChange={setModel}
            options={MODEL_OPTIONS}
          />

          <SegmentedControl
            label="Skala Resolusi"
            hideLabel
            value={scale}
            onValueChange={setScale}
            options={SCALE_OPTIONS}
          />

          <Tooltip content={MODEL_LABELS_ID[model].note}>
            <IconButton
              ariaLabel="Penjelasan dukungan temporal bersama GMW 2025"
              variant="outline"
            >
              <Info className="h-4 w-4 text-tidal-deep" aria-hidden="true" />
            </IconButton>
          </Tooltip>
        </GlassSurface>

        {/* Mobile / Tablet Bottom-Sheet Triggers (< 1024px) */}
        <div className="flex items-center gap-2 lg:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="secondary" size="sm">
                <Layers className="h-4 w-4 text-tidal" aria-hidden="true" />
                <span>Lapisan &amp; Legenda</span>
              </Button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              title="Lapisan Peta & Legenda"
              description="Pengaturan cakupan desa, lapisan citra, dan legenda skrining"
            >
              {layerControlsContent}
            </SheetContent>
          </Sheet>

          <Sheet>
            <SheetTrigger asChild>
              <Button variant="primary" size="sm">
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Detail Lokasi ({data.demoUnit.review_id})</span>
              </Button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              title={`Detail Unit ${data.demoUnit.unit_id}`}
              description={`Desa ${data.demoUnit.desa} · Skala 300 m`}
            >
              {inspectorContent}
            </SheetContent>
          </Sheet>
        </div>

        <div className="hidden lg:block">
          <IconButton
            ariaLabel={rightOpen ? "Sembunyikan panel inspektor kanan" : "Tampilkan panel inspektor kanan"}
            variant="glass"
            onClick={() => setRightOpen((o) => !o)}
          >
            {rightOpen ? (
              <PanelRightClose className="h-5 w-5" aria-hidden="true" />
            ) : (
              <PanelRightOpen className="h-5 w-5" aria-hidden="true" />
            )}
          </IconButton>
        </div>
      </div>

      {/* Three-Zone Spatial Layout over Real Sentinel-2 2026 Backdrop */}
      <div className="grid flex-1 grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {leftOpen ? (
          <GlassSurface
            as="aside"
            aria-label="Panel lapisan peta dan legenda"
            variant="panel"
            radius="lg"
            padded
            className="hidden lg:col-span-4 lg:block xl:col-span-3"
          >
            {layerControlsContent}
          </GlassSurface>
        ) : null}

        {/* Center Spatial Viewport Frame */}
        <div
          className={
            leftOpen && rightOpen
              ? "lg:col-span-4 xl:col-span-5"
              : leftOpen || rightOpen
                ? "lg:col-span-8 xl:col-span-8"
                : "lg:col-span-12"
          }
        >
          <div className="flex min-h-[340px] flex-col justify-end sm:min-h-[440px] lg:min-h-[560px]">
            <GlassSurface
              variant="control"
              radius="md"
              className="max-w-md p-3.5"
            >
              <div className="flex items-center gap-2">
                <EvidenceStatus tone="technical_pass" label="Fondasi Fase 2 Aktif" />
                <span className="font-mono text-support text-ink-secondary">
                  EPSG:4326 / 32749
                </span>
              </div>
              <p className="mt-2 text-support leading-relaxed text-ink">
                Kanvas menampilkan komposit asli <strong>Sentinel-2 2026</strong> wilayah kajian Kuala Karang dan Tanjung Bunga di belakang material <em>True Coastal Glass</em>. Mesin interaksi WebGL <strong>MapLibre GL JS</strong> penuh diaktifkan pada Fase 3.
              </p>
              {selectedCategory ? (
                <p className="mt-1.5 text-support font-semibold text-tidal-deep">
                  Filter aktif: {SCREENING_CATEGORIES[selectedCategory].labelId} (
                  {formatNumberId(activeCounts[selectedCategory])} unit pada {MODEL_LABELS_ID[model].label})
                </p>
              ) : null}
            </GlassSurface>
          </div>
        </div>

        {rightOpen ? (
          <GlassSurface
            as="aside"
            aria-label="Panel detail lokasi dan bukti"
            variant="inspector"
            radius="lg"
            padded
            className="hidden lg:col-span-4 lg:block xl:col-span-4"
          >
            {inspectorContent}
          </GlassSurface>
        ) : null}
      </div>
    </div>
  );
}
