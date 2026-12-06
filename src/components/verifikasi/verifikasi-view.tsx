"use client";

import * as React from "react";
import Link from "next/link";
import * as Collapsible from "@radix-ui/react-collapsible";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  ChevronDown,
  Download,
  Eye,
  FileSearch,
  RotateCcw,
  Search,
  ShieldAlert,
} from "lucide-react";
import {
  AccessibleTabs,
  AccessibleTabsContent,
  AccessibleTabsList,
  AccessibleTabsTrigger,
} from "@/components/ui/accessible-tabs";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { Metric } from "@/components/ui/metric";
import { Select, type SelectOption } from "@/components/ui/select";
import { SourceMetadata } from "@/components/ui/source-metadata";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { EvidenceAtlasDialog } from "@/components/verifikasi/evidence-atlas-dialog";
import type {
  AssetReview28Record,
  VerifikasiPageData,
  VisualCrosscheck44Record,
} from "@/lib/data/analytical";
import {
  formatAreaHa,
  formatNumberId,
  NULL_MONETARY_LABEL,
  UNKNOWN_VALUE_LABEL,
  UNVERIFIED_STATUS_LABEL,
} from "@/lib/formatters";
import {
  MODEL_LABELS_ID,
  SCREENING_CATEGORIES,
  type ScreeningCategory,
  type VerificationPriority,
  type VillageFilter,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

type QueueTab = "asset28" | "crosscheck44";
type SortDirection = "asc" | "desc";
type AssetSortField = "unit_id" | "desa" | "verification_priority" | "productive_union_ha" | "atlas_page";
type CrossSortField = "review_id" | "unit_id" | "desa" | "priority" | "ndvi_median_difference" | "atlas_page";

const CANONICAL_DEMO_UNIT_ID = "TB_300_980_33197";

const VILLAGE_OPTIONS: readonly SelectOption[] = [
  { value: "ALL", label: "Semua Desa (Kuala Karang & Tanjung Bunga)" },
  { value: "Kuala Karang", label: "Desa Kuala Karang" },
  { value: "Tanjung Bunga", label: "Desa Tanjung Bunga" },
];

const ASSET28_PRIORITY_OPTIONS: readonly SelectOption[] = [
  { value: "ALL", label: "Semua Prioritas Aset (28)" },
  { value: "P1_ASSET_DISAGREEMENT", label: "P1 · Ketidaksepakatan Sumber (27)" },
  { value: "P1B_ASSET_CONSENSUS", label: "P1B · Konsensus Mangrove (1)" },
];

const CROSSCHECK44_PRIORITY_OPTIONS: readonly SelectOption[] = [
  { value: "ALL", label: "Semua Strata Pemeriksaan (44)" },
  { value: "P1_ASSET_DISAGREEMENT", label: "P1 · Aset & Ketidaksepakatan (27)" },
  { value: "P1B_ASSET_CONSENSUS", label: "P1B · Aset Konsensus (1)" },
  { value: "P3_HABITAT_REVIEW", label: "P3 · Pembanding Habitat (4)" },
  { value: "P2_CONFLICT_OR_WEAK", label: "P2 · Pembanding Bukti Lemah (4)" },
  { value: "P2_INSUFFICIENT_DATA", label: "P2 · Pembanding Data Kurang (4)" },
  { value: "P4_NO_SCREEN_SIGNAL", label: "P4 · Pembanding Tanpa Sinyal (4)" },
];

const PRIORITY_BADGE_MAP: Record<
  VerificationPriority,
  { label: string; badgeClass: string }
> = {
  P1_ASSET_DISAGREEMENT: {
    label: "P1 · Aset & Beda Sumber",
    badgeClass: "border-[#A94343]/45 bg-[#FCF1F1] text-[#732424]",
  },
  P1B_ASSET_CONSENSUS: {
    label: "P1B · Aset Konsensus",
    badgeClass: "border-[#A94343]/45 bg-[#FCF1F1] text-[#732424]",
  },
  P3_HABITAT_REVIEW: {
    label: "P3 · Periksa Habitat",
    badgeClass: "border-[#2D806C]/45 bg-[#EEF7F4] text-[#195446]",
  },
  P2_CONFLICT_OR_WEAK: {
    label: "P2 · Bukti Lemah",
    badgeClass: "border-[#C99A43]/55 bg-[#FCF7EC] text-[#6E4E12]",
  },
  P2_INSUFFICIENT_DATA: {
    label: "P2 · Data Kurang",
    badgeClass: "border-[#858C95]/55 bg-[#F2F4F6] text-[#3D444D]",
  },
  P4_NO_SCREEN_SIGNAL: {
    label: "P4 · Tanpa Sinyal",
    badgeClass: "border-[#6E827E]/55 bg-[#F4F7F6] text-[#244854]",
  },
};

function renderModelPill(category: ScreeningCategory, modelPrefix: string) {
  const meta = SCREENING_CATEGORIES[category];
  return (
    <span
      className="inline-flex items-center gap-1 rounded-xs border px-1.5 py-0.5 font-mono text-[11px] font-semibold"
      style={{
        backgroundColor: meta.surfaceHex,
        color: meta.inkHex,
        borderColor: meta.borderHex ?? "rgba(16,47,58,0.18)",
      }}
      title={`${MODEL_LABELS_ID[modelPrefix as keyof typeof MODEL_LABELS_ID]?.label ?? modelPrefix}: ${meta.labelId}`}
    >
      <span>{modelPrefix}:</span>
      <span>{meta.shortLabelId}</span>
    </span>
  );
}

function getAtlasImageUrl(page: number, datasetVersion: string): string {
  const padded = String(Math.max(1, Math.min(11, page))).padStart(2, "0");
  return `/datasets/${datasetVersion}/verification/atlas/atlas_${padded}.png`;
}

export interface VerifikasiViewProps {
  data: VerifikasiPageData;
  initialQueue?: QueueTab;
  initialDesa?: VillageFilter;
  initialPriority?: string;
  initialUnitId?: string;
}

export function VerifikasiView({
  data,
  initialQueue = "asset28",
  initialDesa = "ALL",
  initialPriority = "ALL",
  initialUnitId = CANONICAL_DEMO_UNIT_ID,
}: VerifikasiViewProps) {
  const { manifestMeta, register, canonicalDemoDetail } = data;

  const [activeQueue, setActiveQueue] = React.useState<QueueTab>(initialQueue);
  const [searchText, setSearchText] = React.useState("");
  const [desaFilter, setDesaFilter] = React.useState<VillageFilter>(initialDesa);
  const [priorityFilter, setPriorityFilter] = React.useState<string>(initialPriority);

  const [assetSort, setAssetSort] = React.useState<{
    field: AssetSortField;
    dir: SortDirection;
  }>({ field: "verification_priority", dir: "asc" });

  const [crossSort, setCrossSort] = React.useState<{
    field: CrossSortField;
    dir: SortDirection;
  }>({ field: "review_id", dir: "asc" });

  const [selectedUnitId, setSelectedUnitId] = React.useState<string>(initialUnitId);
  const [technicalOpen, setTechnicalOpen] = React.useState(false);

  const [unitDetailCache, setUnitDetailCache] = React.useState<
    Record<string, Record<string, unknown>>
  >(() => ({
    [CANONICAL_DEMO_UNIT_ID]: canonicalDemoDetail,
  }));
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [detailError, setDetailError] = React.useState<string | null>(null);

  const [atlasDialogOpen, setAtlasDialogOpen] = React.useState(false);
  const [atlasDialogPage, setAtlasDialogPage] = React.useState(6);

  const handleQueueChange = (nextVal: string) => {
    const nextQueue = nextVal === "crosscheck44" ? "crosscheck44" : "asset28";
    setActiveQueue(nextQueue);
    if (
      nextQueue === "asset28" &&
      priorityFilter !== "ALL" &&
      priorityFilter !== "P1_ASSET_DISAGREEMENT" &&
      priorityFilter !== "P1B_ASSET_CONSENSUS"
    ) {
      setPriorityFilter("ALL");
    }
  };

  // On-demand technical unit fetch when expanding disclosure for a unit not yet cached
  const fetchUnitDetail = React.useCallback(
    async (unitId: string) => {
      if (unitDetailCache[unitId]) {
        setDetailError(null);
        return;
      }
      setDetailLoading(true);
      setDetailError(null);
      try {
        const res = await fetch(
          `/api/v1/unit/${encodeURIComponent(unitId)}?scale=300&protocol=absolute`
        );
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as { unit?: Record<string, unknown> };
        if (json.unit) {
          setUnitDetailCache((prev) => ({ ...prev, [unitId]: json.unit! }));
        }
      } catch {
        setDetailError(
          `Gagal memuat data teknis terperinci untuk unit ${unitId}. Coba ulangi beberapa saat lagi.`
        );
      } finally {
        setDetailLoading(false);
      }
    },
    [unitDetailCache]
  );

  React.useEffect(() => {
    if (technicalOpen && selectedUnitId && !unitDetailCache[selectedUnitId]) {
      void fetchUnitDetail(selectedUnitId);
    }
  }, [technicalOpen, selectedUnitId, unitDetailCache, fetchUnitDetail]);

  const filteredAsset28 = React.useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = register.baseline_asset_review_28.filter((row) => {
      if (desaFilter !== "ALL" && row.desa !== desaFilter) return false;
      if (priorityFilter !== "ALL" && row.verification_priority !== priorityFilter) return false;
      if (q) {
        const hay = `${row.unit_id} ${row.review_id} ${row.desa} ${row.decision_reason_id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dirMult = assetSort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (assetSort.field) {
        case "productive_union_ha":
          return (a.productive_union_ha - b.productive_union_ha) * dirMult;
        case "atlas_page":
          return (a.atlas_page - b.atlas_page) * dirMult;
        case "desa":
          return a.desa.localeCompare(b.desa, "id") * dirMult;
        case "verification_priority":
          return (
            a.verification_priority.localeCompare(b.verification_priority) * dirMult ||
            a.unit_id.localeCompare(b.unit_id)
          );
        case "unit_id":
        default:
          return a.unit_id.localeCompare(b.unit_id) * dirMult;
      }
    });
  }, [register.baseline_asset_review_28, desaFilter, priorityFilter, searchText, assetSort]);

  const filteredCrosscheck44 = React.useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = register.visual_crosscheck_44.filter((row) => {
      if (desaFilter !== "ALL" && row.desa !== desaFilter) return false;
      if (priorityFilter !== "ALL" && row.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${row.unit_id} ${row.review_id} ${row.desa} ${row.decision_reason_id} ${row.visual_notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dirMult = crossSort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (crossSort.field) {
        case "ndvi_median_difference":
          return (a.ndvi_median_difference - b.ndvi_median_difference) * dirMult;
        case "atlas_page":
          return (a.atlas_page - b.atlas_page) * dirMult;
        case "desa":
          return a.desa.localeCompare(b.desa, "id") * dirMult;
        case "priority":
          return a.priority.localeCompare(b.priority) * dirMult;
        case "unit_id":
          return a.unit_id.localeCompare(b.unit_id) * dirMult;
        case "review_id":
        default:
          return (
            Number(a.review_id.replace(/\D/g, "")) - Number(b.review_id.replace(/\D/g, ""))
          ) * dirMult;
      }
    });
  }, [register.visual_crosscheck_44, desaFilter, priorityFilter, searchText, crossSort]);

  const activeAssetRecord: AssetReview28Record | null =
    register.baseline_asset_review_28.find((r) => r.unit_id === selectedUnitId) ?? null;

  const activeCrossRecord: VisualCrosscheck44Record | null =
    register.visual_crosscheck_44.find((r) => r.unit_id === selectedUnitId) ?? null;

  const activeUnitDetail = unitDetailCache[selectedUnitId] ?? null;

  const toggleAssetSort = (field: AssetSortField) => {
    setAssetSort((prev) =>
      prev.field === field
        ? { field, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { field, dir: "asc" }
    );
  };

  const toggleCrossSort = (field: CrossSortField) => {
    setCrossSort((prev) =>
      prev.field === field
        ? { field, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { field, dir: "asc" }
    );
  };

  const renderSortIcon = (active: boolean, dir: SortDirection) => {
    if (!active) return <ArrowUpDown className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />;
    return dir === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 text-tidal-deep" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-tidal-deep" aria-hidden="true" />
    );
  };

  const handleResetFilters = () => {
    setSearchText("");
    setDesaFilter("ALL");
    setPriorityFilter("ALL");
  };

  const handleSelectDemo = () => {
    setSearchText("");
    setDesaFilter("ALL");
    setPriorityFilter("ALL");
    setSelectedUnitId(CANONICAL_DEMO_UNIT_ID);
  };

  const openAtlasForPage = (page: number) => {
    setAtlasDialogPage(page);
    setAtlasDialogOpen(true);
  };

  const exportSource =
    activeQueue === "asset28" ? "verification_asset28" : "verification_crosscheck44";

  const filteredExportHref = React.useMemo(() => {
    const sp = new URLSearchParams();
    sp.set("source", exportSource);
    if (desaFilter !== "ALL") sp.set("desa", desaFilter);
    if (priorityFilter !== "ALL") sp.set("priority", priorityFilter);
    return `/api/v1/export?${sp.toString()}`;
  }, [exportSource, desaFilter, priorityFilter]);

  const selectedExportHref = `/api/v1/export?source=${
    activeQueue === "crosscheck44" || !activeAssetRecord
      ? "verification_crosscheck44"
      : "verification_asset28"
  }&unitId=${encodeURIComponent(selectedUnitId)}`;

  const selectedPriority: VerificationPriority =
    activeAssetRecord?.verification_priority ??
    activeCrossRecord?.priority ??
    "P1_ASSET_DISAGREEMENT";

  const selectedDesa = activeAssetRecord?.desa ?? activeCrossRecord?.desa ?? "Tanjung Bunga";
  const selectedAtlasPage = activeCrossRecord?.atlas_page ?? activeAssetRecord?.atlas_page ?? 6;
  const selectedAtlasUrl =
    activeCrossRecord?.atlas_url ??
    getAtlasImageUrl(selectedAtlasPage, manifestMeta.datasetVersion);

  const selectedReason =
    activeAssetRecord?.decision_reason_id ??
    activeCrossRecord?.decision_reason_id ??
    UNKNOWN_VALUE_LABEL;

  const selectedVerificationNeeded =
    activeAssetRecord?.verification_needed_id ??
    activeCrossRecord?.verification_needed_id ??
    UNKNOWN_VALUE_LABEL;

  const hasActiveFilter =
    searchText.trim() !== "" || desaFilter !== "ALL" || priorityFilter !== "ALL";

  return (
    <div className="min-w-0 w-full space-y-6 py-2">
      {/* Header & Strict Queue Separation */}
      <section className="rounded-lg border border-ocean/14 bg-white p-6 shadow-glass-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceStatus tone="pending" label="Verifikasi Independen: PENDING" />
              <EvidenceStatus
                tone="not_authorized"
                label="Otorisasi Intervensi: NOT_AUTHORIZED (792/792)"
              />
            </div>
            <h1 className="text-page font-bold text-ink">
              Register Prioritas Verifikasi &amp; Atlas Bukti Visual
            </h1>
            <p className="max-w-3xl text-body leading-relaxed text-ink-secondary">
              Register baca-saja untuk menelusuri alasan prioritas dan bukti citra sebelum survei lapangan independen. Seluruh catatan bersifat penjadwalan pemeriksaan — tidak ada pengajuan verifikasi tiruan maupun pengubahan status otorisasi.
            </p>
          </div>

          <Button variant="outline" size="md" asChild>
            <a href={filteredExportHref} download>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>
                Unduh CSV {activeQueue === "asset28" ? "Prioritas Aset" : "Audit Visual"}
              </span>
            </a>
          </Button>
        </div>

        {/* Strict Separation Cards: 28 vs 44 vs 11 Atlas Sheets */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-md border border-[#A94343]/30 bg-[#FCF1F1]/70 p-4">
            <div className="text-support font-bold text-[#732424]">
              Antrian 1 · Prioritas Aset Baseline (Stage 6E)
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <Metric
                label="Unit Pemeriksaan Aset (300 m)"
                value={formatNumberId(register.counts.baseline_asset_review_total)}
                unit="unit"
                qualifier={`${formatNumberId(
                  register.counts.baseline_p1_asset_disagreement
                )} P1 ketidaksepakatan + ${formatNumberId(
                  register.counts.baseline_p1b_asset_consensus
                )} P1B konsensus`}
              />
            </div>
          </div>

          <div className="rounded-md border border-ocean/16 bg-cloud p-4">
            <div className="text-support font-bold text-tidal-deep">
              Antrian 2 · Audit Visual Komposit (Stage 6E.5)
            </div>
            <div className="mt-1">
              <Metric
                label="Rekaman Pemeriksaan Silang"
                value={formatNumberId(register.counts.visual_crosscheck_total)}
                unit="rekaman"
                qualifier={`${formatNumberId(
                  register.counts.visual_crosscheck_p1_all_mapped_disagreement
                )} P1 aset + ${formatNumberId(
                  register.counts.visual_crosscheck_descriptive_comparators
                )} pembanding deskriptif`}
              />
            </div>
          </div>

          <div className="rounded-md border border-ocean/16 bg-cloud p-4">
            <div className="text-support font-bold text-tidal-deep">
              Dokumen Visual · Atlas Stage 6E.5
            </div>
            <div className="mt-1">
              <Metric
                label="Lembar Atlas Bukti Komposit"
                value={formatNumberId(register.counts.atlas_pages)}
                unit="lembar PNG"
                qualifier="4 unit per lembar · status independen: PENDING"
              />
            </div>
          </div>
        </div>

        <div
          role="note"
          className="mt-4 flex items-start gap-2.5 rounded-md border border-ocean/18 bg-cloud px-4 py-3 text-support leading-relaxed text-ink-secondary"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-tidal-deep" aria-hidden="true" />
          <p>
            <strong className="text-ink">Pemisahan cakupan tegas (jangan dijumlahkan):</strong>{" "}
            {register.scope_separation_note_id}
          </p>
        </div>
      </section>

      {/* Tabs + Filter Toolbar */}
      <AccessibleTabs value={activeQueue} onValueChange={handleQueueChange}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AccessibleTabsList aria-label="Pilih antrian register verifikasi">
            <AccessibleTabsTrigger value="asset28">
              Prioritas Aset Baseline ({formatNumberId(register.counts.baseline_asset_review_total)} Unit)
            </AccessibleTabsTrigger>
            <AccessibleTabsTrigger value="crosscheck44">
              Pemeriksaan Silang Visual ({formatNumberId(register.counts.visual_crosscheck_total)} Rekaman ·{" "}
              {formatNumberId(register.counts.atlas_pages)} Atlas)
            </AccessibleTabsTrigger>
          </AccessibleTabsList>

          <Button type="button" variant="outline" size="sm" onClick={handleSelectDemo}>
            <FileSearch className="h-4 w-4" aria-hidden="true" />
            <span>Contoh Kanonis: {CANONICAL_DEMO_UNIT_ID}</span>
          </Button>
        </div>

        {/* Search & Filters */}
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-ocean/14 bg-white p-4 shadow-glass-sm md:grid-cols-12 md:items-end">
          <div className="flex flex-col gap-1.5 md:col-span-5">
            <label htmlFor="verifikasi-search" className="text-support font-semibold text-ink-secondary">
              Cari ID Unit, Kode Review, atau Alasan
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
                aria-hidden="true"
              />
              <input
                id="verifikasi-search"
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Mis. TB_300_980_33197 atau R22"
                className="min-h-[44px] w-full rounded-sm border border-ocean/20 bg-white pl-9 pr-3 text-body text-ink placeholder:text-ink-muted focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <Select
              label="Desa"
              value={desaFilter}
              onValueChange={(val) => setDesaFilter(val as VillageFilter)}
              options={VILLAGE_OPTIONS}
            />
          </div>

          <div className="md:col-span-3">
            <Select
              label="Prioritas"
              value={priorityFilter}
              onValueChange={setPriorityFilter}
              options={
                activeQueue === "asset28" ? ASSET28_PRIORITY_OPTIONS : CROSSCHECK44_PRIORITY_OPTIONS
              }
            />
          </div>

          <div className="flex items-center justify-end md:col-span-1">
            {hasActiveFilter ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                aria-label="Atur ulang saringan register"
                className="w-full md:w-auto"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            ) : null}
          </div>
        </div>

        {/* Main Master-Detail Layout */}
        <div className="mt-4 grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Left: Sortable Register Table */}
          <div className="min-w-0 xl:col-span-7">
            <AccessibleTabsContent value="asset28" className="mt-0">
              {filteredAsset28.length === 0 ? (
                <EmptyState
                  title="Tidak ada unit prioritas yang cocok"
                  description="Ubah kata kunci pencarian atau saringan desa dan prioritas."
                  actionLabel="Atur Ulang Saringan"
                  onAction={handleResetFilters}
                />
              ) : (
                <div className="overflow-hidden rounded-lg border border-ocean/14 bg-white shadow-glass-sm">
                  <div className="flex items-center justify-between border-b border-ocean/12 bg-cloud px-4 py-2.5 text-support">
                    <span className="font-semibold text-ink">
                      Menampilkan{" "}
                      <strong className="font-mono">{formatNumberId(filteredAsset28.length)}</strong>{" "}
                      dari {formatNumberId(register.counts.baseline_asset_review_total)} unit aset baseline 300 m
                    </span>
                    <span className="font-mono text-ink-secondary">27 P1 + 1 P1B</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left text-body">
                      <caption className="sr-only">
                        Register 28 unit prioritas pemeriksaan aset baseline 300 m Stage 6E
                      </caption>
                      <thead>
                        <tr className="border-b border-ocean/16 bg-white text-support font-semibold text-ink-secondary">
                          <th
                            scope="col"
                            aria-sort={
                              assetSort.field === "unit_id"
                                ? assetSort.dir === "asc"
                                  ? "ascending"
                                  : "descending"
                                : "none"
                            }
                            className="px-3 py-2.5"
                          >
                            <button
                              type="button"
                              onClick={() => toggleAssetSort("unit_id")}
                              className="inline-flex min-h-[36px] items-center gap-1 hover:text-ink"
                            >
                              <span>ID Unit</span>
                              {renderSortIcon(assetSort.field === "unit_id", assetSort.dir)}
                            </button>
                          </th>
                          <th
                            scope="col"
                            aria-sort={
                              assetSort.field === "desa"
                                ? assetSort.dir === "asc"
                                  ? "ascending"
                                  : "descending"
                                : "none"
                            }
                            className="px-3 py-2.5"
                          >
                            <button
                              type="button"
                              onClick={() => toggleAssetSort("desa")}
                              className="inline-flex min-h-[36px] items-center gap-1 hover:text-ink"
                            >
                              <span>Desa</span>
                              {renderSortIcon(assetSort.field === "desa", assetSort.dir)}
                            </button>
                          </th>
                          <th
                            scope="col"
                            aria-sort={
                              assetSort.field === "verification_priority"
                                ? assetSort.dir === "asc"
                                  ? "ascending"
                                  : "descending"
                                : "none"
                            }
                            className="px-3 py-2.5"
                          >
                            <button
                              type="button"
                              onClick={() => toggleAssetSort("verification_priority")}
                              className="inline-flex min-h-[36px] items-center gap-1 hover:text-ink"
                            >
                              <span>Prioritas</span>
                              {renderSortIcon(
                                assetSort.field === "verification_priority",
                                assetSort.dir
                              )}
                            </button>
                          </th>
                          <th
                            scope="col"
                            aria-sort={
                              assetSort.field === "productive_union_ha"
                                ? assetSort.dir === "asc"
                                  ? "ascending"
                                  : "descending"
                                : "none"
                            }
                            className="px-3 py-2.5 text-right"
                          >
                            <button
                              type="button"
                              onClick={() => toggleAssetSort("productive_union_ha")}
                              className="inline-flex min-h-[36px] items-center justify-end gap-1 hover:text-ink"
                            >
                              <span>Aset Terpetakan</span>
                              {renderSortIcon(
                                assetSort.field === "productive_union_ha",
                                assetSort.dir
                              )}
                            </button>
                          </th>
                          <th scope="col" className="px-3 py-2.5">
                            Model (2023)
                          </th>
                          <th
                            scope="col"
                            aria-sort={
                              assetSort.field === "atlas_page"
                                ? assetSort.dir === "asc"
                                  ? "ascending"
                                  : "descending"
                                : "none"
                            }
                            className="px-3 py-2.5 text-right"
                          >
                            <button
                              type="button"
                              onClick={() => toggleAssetSort("atlas_page")}
                              className="inline-flex min-h-[36px] items-center justify-end gap-1 hover:text-ink"
                            >
                              <span>Atlas</span>
                              {renderSortIcon(assetSort.field === "atlas_page", assetSort.dir)}
                            </button>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ocean/10">
                        {filteredAsset28.map((row) => {
                          const isSelected = row.unit_id === selectedUnitId;
                          const prioMeta = PRIORITY_BADGE_MAP[row.verification_priority];
                          return (
                            <tr
                              key={row.unit_id}
                              className={cn(
                                "transition-colors",
                                isSelected ? "bg-tidal/8" : "hover:bg-cloud/70"
                              )}
                            >
                              <td className="px-3 py-2.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedUnitId(row.unit_id)}
                                  aria-pressed={isSelected}
                                  className="min-h-[36px] text-left font-mono text-support font-bold text-tidal-deep underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
                                >
                                  {row.unit_id}
                                </button>
                                <div className="font-mono text-[11px] text-ink-muted">
                                  {row.review_id} · {formatNumberId(row.area_ha, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-support font-medium text-ink">
                                {row.desa}
                              </td>
                              <td className="px-3 py-2.5">
                                <span
                                  className={cn(
                                    "inline-block rounded-xs border px-2 py-0.5 text-[12px] font-bold",
                                    prioMeta.badgeClass
                                  )}
                                >
                                  {prioMeta.label}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono text-support smr-tabular">
                                {formatNumberId(row.productive_union_ha, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}{" "}
                                ha
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex flex-wrap gap-1">
                                  {renderModelPill(row.GMW23, "GMW")}
                                  {renderModelPill(row.CGMD23, "CGMD")}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedUnitId(row.unit_id);
                                    openAtlasForPage(row.atlas_page);
                                  }}
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xs border border-ocean/18 bg-white px-2 py-1 font-mono text-[12px] font-semibold text-tidal-deep hover:border-tidal"
                                >
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>#{row.atlas_page}</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </AccessibleTabsContent>

            <AccessibleTabsContent value="crosscheck44" className="mt-0">
              {filteredCrosscheck44.length === 0 ? (
                <EmptyState
                  title="Tidak ada rekaman audit visual yang cocok"
                  description="Ubah kata kunci pencarian atau saringan desa dan strata prioritas."
                  actionLabel="Atur Ulang Saringan"
                  onAction={handleResetFilters}
                />
              ) : (
                <div className="overflow-hidden rounded-lg border border-ocean/14 bg-white shadow-glass-sm">
                  <div className="flex items-center justify-between border-b border-ocean/12 bg-cloud px-4 py-2.5 text-support">
                    <span className="font-semibold text-ink">
                      Menampilkan{" "}
                      <strong className="font-mono">
                        {formatNumberId(filteredCrosscheck44.length)}
                      </strong>{" "}
                      dari {formatNumberId(register.counts.visual_crosscheck_total)} rekaman pemeriksaan visual Stage 6E.5
                    </span>
                    <span className="font-mono text-ink-secondary">11 lembar atlas</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] border-collapse text-left text-body">
                      <caption className="sr-only">
                        Register 44 rekaman pemeriksaan silang visual komposit Stage 6E.5
                      </caption>
                      <thead>
                        <tr className="border-b border-ocean/16 bg-white text-support font-semibold text-ink-secondary">
                          <th
                            scope="col"
                            aria-sort={
                              crossSort.field === "review_id"
                                ? crossSort.dir === "asc"
                                  ? "ascending"
                                  : "descending"
                                : "none"
                            }
                            className="px-3 py-2.5"
                          >
                            <button
                              type="button"
                              onClick={() => toggleCrossSort("review_id")}
                              className="inline-flex min-h-[36px] items-center gap-1 hover:text-ink"
                            >
                              <span>ID</span>
                              {renderSortIcon(crossSort.field === "review_id", crossSort.dir)}
                            </button>
                          </th>
                          <th
                            scope="col"
                            aria-sort={
                              crossSort.field === "unit_id"
                                ? crossSort.dir === "asc"
                                  ? "ascending"
                                  : "descending"
                                : "none"
                            }
                            className="px-3 py-2.5"
                          >
                            <button
                              type="button"
                              onClick={() => toggleCrossSort("unit_id")}
                              className="inline-flex min-h-[36px] items-center gap-1 hover:text-ink"
                            >
                              <span>ID Unit</span>
                              {renderSortIcon(crossSort.field === "unit_id", crossSort.dir)}
                            </button>
                          </th>
                          <th
                            scope="col"
                            aria-sort={
                              crossSort.field === "desa"
                                ? crossSort.dir === "asc"
                                  ? "ascending"
                                  : "descending"
                                : "none"
                            }
                            className="px-3 py-2.5"
                          >
                            <button
                              type="button"
                              onClick={() => toggleCrossSort("desa")}
                              className="inline-flex min-h-[36px] items-center gap-1 hover:text-ink"
                            >
                              <span>Desa</span>
                              {renderSortIcon(crossSort.field === "desa", crossSort.dir)}
                            </button>
                          </th>
                          <th
                            scope="col"
                            aria-sort={
                              crossSort.field === "priority"
                                ? crossSort.dir === "asc"
                                  ? "ascending"
                                  : "descending"
                                : "none"
                            }
                            className="px-3 py-2.5"
                          >
                            <button
                              type="button"
                              onClick={() => toggleCrossSort("priority")}
                              className="inline-flex min-h-[36px] items-center gap-1 hover:text-ink"
                            >
                              <span>Strata / Peran</span>
                              {renderSortIcon(crossSort.field === "priority", crossSort.dir)}
                            </button>
                          </th>
                          <th
                            scope="col"
                            aria-sort={
                              crossSort.field === "ndvi_median_difference"
                                ? crossSort.dir === "asc"
                                  ? "ascending"
                                  : "descending"
                                : "none"
                            }
                            className="px-3 py-2.5 text-right"
                          >
                            <button
                              type="button"
                              onClick={() => toggleCrossSort("ndvi_median_difference")}
                              className="inline-flex min-h-[36px] items-center justify-end gap-1 hover:text-ink"
                            >
                              <span>Median NDVI 25→26 (Δ)</span>
                              {renderSortIcon(
                                crossSort.field === "ndvi_median_difference",
                                crossSort.dir
                              )}
                            </button>
                          </th>
                          <th
                            scope="col"
                            aria-sort={
                              crossSort.field === "atlas_page"
                                ? crossSort.dir === "asc"
                                  ? "ascending"
                                  : "descending"
                                : "none"
                            }
                            className="px-3 py-2.5 text-right"
                          >
                            <button
                              type="button"
                              onClick={() => toggleCrossSort("atlas_page")}
                              className="inline-flex min-h-[36px] items-center justify-end gap-1 hover:text-ink"
                            >
                              <span>Atlas</span>
                              {renderSortIcon(crossSort.field === "atlas_page", crossSort.dir)}
                            </button>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ocean/10">
                        {filteredCrosscheck44.map((row) => {
                          const isSelected = row.unit_id === selectedUnitId;
                          const prioMeta = PRIORITY_BADGE_MAP[row.priority];
                          return (
                            <tr
                              key={row.review_id}
                              className={cn(
                                "transition-colors",
                                isSelected ? "bg-tidal/8" : "hover:bg-cloud/70"
                              )}
                            >
                              <td className="px-3 py-2.5 font-mono text-support font-bold text-ink">
                                {row.review_id}
                              </td>
                              <td className="px-3 py-2.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedUnitId(row.unit_id)}
                                  aria-pressed={isSelected}
                                  className="min-h-[36px] text-left font-mono text-support font-bold text-tidal-deep underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
                                >
                                  {row.unit_id}
                                </button>
                              </td>
                              <td className="px-3 py-2.5 text-support font-medium text-ink">
                                {row.desa}
                              </td>
                              <td className="px-3 py-2.5">
                                <span
                                  className={cn(
                                    "inline-block rounded-xs border px-2 py-0.5 text-[12px] font-bold",
                                    prioMeta.badgeClass
                                  )}
                                >
                                  {prioMeta.label}
                                </span>
                                <div className="mt-0.5 text-[11px] text-ink-muted">
                                  {row.sample_role === "ALL_MAPPED_ASSET_DISAGREEMENT"
                                    ? "Seluruh P1 aset"
                                    : "Pembanding deskriptif"}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono text-support smr-tabular">
                                <span>
                                  {formatNumberId(row.ndvi_median_2025, {
                                    minimumFractionDigits: 3,
                                    maximumFractionDigits: 3,
                                  })}{" "}
                                  →{" "}
                                  {formatNumberId(row.ndvi_median_2026, {
                                    minimumFractionDigits: 3,
                                    maximumFractionDigits: 3,
                                  })}
                                </span>
                                <div className="text-[11px] font-bold text-ink-secondary">
                                  Δ{" "}
                                  {formatNumberId(row.ndvi_median_difference, {
                                    minimumFractionDigits: 3,
                                    maximumFractionDigits: 3,
                                  })}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedUnitId(row.unit_id);
                                    openAtlasForPage(row.atlas_page);
                                  }}
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xs border border-ocean/18 bg-white px-2 py-1 font-mono text-[12px] font-semibold text-tidal-deep hover:border-tidal"
                                >
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>#{row.atlas_page}</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </AccessibleTabsContent>
          </div>

          {/* Right: Selected-Record Evidence & Atlas Preview Panel */}
          <aside
            aria-label="Panel Bukti Unit Terpilih"
            data-testid="verification-detail-panel"
            className="min-w-0 space-y-4 rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm xl:col-span-5"
          >
            <div className="space-y-2 border-b border-ocean/12 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={cn(
                    "inline-block rounded-xs border px-2.5 py-0.5 text-[12px] font-bold",
                    PRIORITY_BADGE_MAP[selectedPriority].badgeClass
                  )}
                >
                  {PRIORITY_BADGE_MAP[selectedPriority].label}
                </span>
                <span className="font-mono text-support font-semibold text-ink-secondary">
                  {activeCrossRecord?.review_id ?? activeAssetRecord?.review_id ?? "—"} · Lembar Atlas{" "}
                  {selectedAtlasPage} / {register.counts.atlas_pages}
                </span>
              </div>

              <h2 className="font-mono text-panel font-bold text-ink">{selectedUnitId}</h2>
              <p className="text-support text-ink-secondary">
                Desa <strong className="text-ink">{selectedDesa}</strong> · Grid pelaporan 300 m · Status:{" "}
                <strong className="font-mono text-ink">
                  {activeCrossRecord?.independent_verification ?? "PENDING"}
                </strong>{" "}
                · Intervensi:{" "}
                <strong className="font-mono text-[#732424]">
                  {activeAssetRecord?.intervention_status ?? "NOT_AUTHORIZED"}
                </strong>
              </p>
            </div>

            {/* Plain-language Reason & Recommended Verification (NOT Authorization) */}
            <div className="space-y-3">
              <div className="rounded-md bg-cloud p-3.5">
                <h3 className="text-support font-bold text-ink">Alasan Lokasi Diprioritaskan</h3>
                <p className="mt-1 text-body leading-relaxed text-ink-secondary">{selectedReason}</p>
              </div>

              <div className="rounded-md border border-ocean/14 bg-white p-3.5">
                <h3 className="text-support font-bold text-ink">
                  Kebutuhan Verifikasi yang Disarankan (Bukan Otorisasi Intervensi)
                </h3>
                <p className="mt-1 text-body leading-relaxed text-ink-secondary">
                  {selectedVerificationNeeded}
                </p>
                {activeCrossRecord?.followup ? (
                  <p className="mt-2 border-t border-ocean/10 pt-2 text-support text-ink-secondary">
                    <strong className="text-ink">Tindak lanjut audit visual:</strong>{" "}
                    {activeCrossRecord.followup}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Evidence Atlas Preview */}
            <div className="space-y-2 rounded-md border border-ocean/16 bg-cloud p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-support font-bold text-ink">
                  Pratinjau Atlas Bukti Komposit (Lembar {selectedAtlasPage})
                </h3>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => openAtlasForPage(selectedAtlasPage)}
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>Buka Lembar Atlas Penuh</span>
                </Button>
              </div>

              <button
                type="button"
                onClick={() => openAtlasForPage(selectedAtlasPage)}
                aria-label={`Perbesar lembar atlas ${selectedAtlasPage} untuk unit ${selectedUnitId}`}
                className="block w-full overflow-hidden rounded-xs border border-ocean/16 bg-white focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
              >
                <img
                  src={selectedAtlasUrl}
                  alt={`Pratinjau lembar atlas ${selectedAtlasPage} untuk unit ${selectedUnitId}`}
                  width={1375}
                  height={1175}
                  className="h-auto w-full object-cover"
                />
              </button>

              <p className="text-[12px] leading-snug text-ink-secondary">
                {activeCrossRecord?.imagery_period ?? "2025 and 2026 annual composites (6B V2)"} · Tanggal akuisisi tunggal:{" "}
                <strong className="text-ink">
                  {activeCrossRecord?.acquisition_dates === "UNKNOWN" || !activeCrossRecord
                    ? UNVERIFIED_STATUS_LABEL
                    : activeCrossRecord.acquisition_dates}
                </strong>
                . Perubahan rute keputusan:{" "}
                <strong className="font-mono text-ink">
                  {activeCrossRecord?.decision_route_changed ? "true" : "false"}
                </strong>
                .
              </p>
            </div>

            {/* Deep Links & Selected-Record Export */}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="sm" asChild>
                <Link
                  href={`/peta?scale=300&protocol=absolute&model=SMR23&desa=${encodeURIComponent(
                    selectedDesa
                  )}&unit=${encodeURIComponent(selectedUnitId)}`}
                >
                  <span>Lihat Unit di Peta</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a href={selectedExportHref} download>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Unduh CSV Unit Ini</span>
                </a>
              </Button>
            </div>

            {/* Progressive Technical Disclosure (On-demand detail fetch) */}
            <Collapsible.Root
              open={technicalOpen}
              onOpenChange={setTechnicalOpen}
              className="rounded-md border border-ocean/16 bg-white"
            >
              <Collapsible.Trigger
                type="button"
                data-testid="verifikasi-technical-trigger"
                className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-support font-bold text-ink hover:bg-cloud/60 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
              >
                <span>Data Teknis &amp; Bukti Lengkap (On-Demand)</span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    "h-4 w-4 shrink-0 text-ink-secondary transition-transform duration-150",
                    technicalOpen && "rotate-180"
                  )}
                />
              </Collapsible.Trigger>

              <Collapsible.Content
                data-testid="verifikasi-technical-content"
                className="space-y-3 border-t border-ocean/12 px-3.5 py-3 text-support"
              >
                {detailLoading ? (
                  <LoadingSkeleton lines={4} />
                ) : detailError ? (
                  <ErrorState
                    message={detailError}
                    onRetry={() => void fetchUnitDetail(selectedUnitId)}
                  />
                ) : (
                  <>
                    {/* Model calls */}
                    <div className="space-y-1">
                      <div className="font-semibold text-ink">Keluaran Tiga Model (300 m)</div>
                      <div className="flex flex-wrap gap-1.5">
                        {renderModelPill(
                          ((activeUnitDetail?.GMW23 ?? activeAssetRecord?.GMW23 ?? "INSUFFICIENT") as ScreeningCategory),
                          "GMW23"
                        )}
                        {renderModelPill(
                          ((activeUnitDetail?.CGMD23 ?? activeAssetRecord?.CGMD23 ?? "INSUFFICIENT") as ScreeningCategory),
                          "CGMD23"
                        )}
                        {renderModelPill(
                          ((activeUnitDetail?.SMR23 ?? activeAssetRecord?.SMR23 ?? "INSUFFICIENT") as ScreeningCategory),
                          "SMR23"
                        )}
                      </div>
                    </div>

                    {/* Clipped unit vs nominal raster area */}
                    <dl className="space-y-1.5 border-t border-ocean/10 pt-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <dt className="text-ink-secondary">Luas unit terpotong (EPSG:32749)</dt>
                        <dd className="font-mono font-semibold text-ink smr-tabular">
                          {formatAreaHa(
                            Number(
                              activeUnitDetail?.area_ha ??
                                activeAssetRecord?.area_ha ??
                                activeCrossRecord?.unit_area_ha
                            ),
                            { digits: 4, areaType: "unit" }
                          )}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <dt className="text-ink-secondary">Ketidaksepakatan mangrove 2023</dt>
                        <dd className="font-mono font-semibold text-ink smr-tabular">
                          {formatAreaHa(
                            activeUnitDetail?.mang_disagree23_ha as number | null | undefined,
                            { digits: 2, areaType: "nominal" }
                          )}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <dt className="text-ink-secondary">Perkebunan RBI / Tambak / LBS</dt>
                        <dd className="font-mono text-ink smr-tabular">
                          {formatNumberId(
                            (activeUnitDetail?.perkebunan_rbi_ha ??
                              activeAssetRecord?.perkebunan_rbi_ha) as number | null | undefined,
                            { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                          )}{" "}
                          /{" "}
                          {formatNumberId(
                            (activeUnitDetail?.tambak_rbi_ha ??
                              activeAssetRecord?.tambak_rbi_ha) as number | null | undefined,
                            { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                          )}{" "}
                          /{" "}
                          {formatNumberId(
                            (activeUnitDetail?.lbs_big_ha ??
                              activeAssetRecord?.lbs_big_ha) as number | null | undefined,
                            { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                          )}{" "}
                          ha
                        </dd>
                      </div>
                    </dl>

                    {/* Stage 6E.5 Median NDVI vs Stage 6D Mean NDVI */}
                    {activeCrossRecord ? (
                      <dl className="space-y-1.5 border-t border-ocean/10 pt-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-secondary">Median NDVI 2025 → 2026 (Stage 6E.5)</dt>
                          <dd className="font-mono font-semibold text-ink smr-tabular">
                            {formatNumberId(activeCrossRecord.ndvi_median_2025, {
                              minimumFractionDigits: 3,
                              maximumFractionDigits: 3,
                            })}{" "}
                            →{" "}
                            {formatNumberId(activeCrossRecord.ndvi_median_2026, {
                              minimumFractionDigits: 3,
                              maximumFractionDigits: 3,
                            })}{" "}
                            (Δ{" "}
                            {formatNumberId(activeCrossRecord.ndvi_median_difference, {
                              minimumFractionDigits: 3,
                              maximumFractionDigits: 3,
                            })}
                            )
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-secondary">Rata-rata NDVI 2026 (Stage 6D)</dt>
                          <dd className="font-mono text-ink smr-tabular">
                            {formatNumberId(activeCrossRecord.ndvi_mean26_stage6d, {
                              minimumFractionDigits: 3,
                              maximumFractionDigits: 3,
                            })}{" "}
                            (Δ{" "}
                            {formatNumberId(activeCrossRecord.ndvi_delta_mean_stage6d, {
                              minimumFractionDigits: 3,
                              maximumFractionDigits: 3,
                            })}
                            )
                          </dd>
                        </div>
                        <div className="leading-snug text-ink-secondary">
                          <strong className="text-ink">Catatan visual 6E.5:</strong>{" "}
                          {activeCrossRecord.visual_notes}
                        </div>
                      </dl>
                    ) : null}

                    {/* Null monetary semantics & gates */}
                    <dl className="space-y-1.5 border-t border-ocean/10 pt-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <dt className="text-ink-secondary">Proksi nilai kotor padi (50%)</dt>
                        <dd className="font-medium text-ink">
                          {((activeUnitDetail?.economy_proxy as Record<string, unknown> | undefined)
                            ?.gross_idr_50 as number | null | undefined) === null ||
                          ((activeUnitDetail?.economy_proxy as Record<string, unknown> | undefined)
                            ?.gross_idr_50 as number | null | undefined) === undefined
                            ? NULL_MONETARY_LABEL
                            : formatNumberId(
                                (activeUnitDetail?.economy_proxy as Record<string, unknown>)
                                  .gross_idr_50 as number
                              )}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <dt className="text-ink-secondary">Gerbang hidrologi / tenurial</dt>
                        <dd className="font-mono text-ink">
                          UNKNOWN (HOLD)
                        </dd>
                      </div>
                    </dl>
                  </>
                )}
              </Collapsible.Content>
            </Collapsible.Root>

            <SourceMetadata
              datasetVersion={manifestMeta.datasetVersion}
              releaseDate={manifestMeta.releaseDate}
              authoritativeCrs={manifestMeta.authoritativeCrs}
            />
          </aside>
        </div>
      </AccessibleTabs>

      <EvidenceAtlasDialog
        open={atlasDialogOpen}
        onOpenChange={setAtlasDialogOpen}
        datasetVersion={manifestMeta.datasetVersion}
        activePage={atlasDialogPage}
        totalPages={register.counts.atlas_pages}
        allCrosscheckRecords={register.visual_crosscheck_44}
        selectedUnitId={selectedUnitId}
        onChangePage={setAtlasDialogPage}
        onSelectUnit={(uid) => setSelectedUnitId(uid)}
      />
    </div>
  );
}
