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
import { Select, type SelectOption } from "@/components/ui/select";
import { SourceMetadata } from "@/components/ui/source-metadata";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { EvidenceAtlasDialog } from "@/components/verifikasi/evidence-atlas-dialog";
import { FourImageEvidenceViewer } from "@/components/verifikasi/four-image-evidence-viewer";
import { NdviObservationCard } from "@/components/verifikasi/ndvi-observation-card";
import type {
  AssetReview28Record,
  VerifikasiPageData,
  VisualCrosscheck44Record,
} from "@/lib/data/analytical";
import {
  formatAreaHa,
  formatNumberId,
  humanizePublicCopy,
  NULL_MONETARY_LABEL,
  UNKNOWN_VALUE_LABEL,
  UNVERIFIED_STATUS_LABEL,
} from "@/lib/formatters";
import { MAP_CATEGORY_LABELS_ID } from "@/lib/geo/map-labels";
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
  { value: "ALL", label: "Semua Desa (2)" },
  { value: "Kuala Karang", label: "Desa Kuala Karang" },
  { value: "Tanjung Bunga", label: "Desa Tanjung Bunga" },
];

const ASSET28_PRIORITY_OPTIONS: readonly SelectOption[] = [
  { value: "ALL", label: "Semua Prioritas (28)" },
  { value: "P1_ASSET_DISAGREEMENT", label: "P1 · Beda Sumber (27)" },
  { value: "P1B_ASSET_CONSENSUS", label: "P1B · Konsensus (1)" },
];

const CROSSCHECK44_PRIORITY_OPTIONS: readonly SelectOption[] = [
  { value: "ALL", label: "Semua Strata (44)" },
  { value: "P1_ASSET_DISAGREEMENT", label: "P1 · Lahan & Beda Sumber (27)" },
  { value: "P1B_ASSET_CONSENSUS", label: "P1B · Lahan Konsensus (1)" },
  { value: "P3_HABITAT_REVIEW", label: "P3 · Pembanding Habitat (4)" },
  { value: "P2_CONFLICT_OR_WEAK", label: "P2 · Pembanding Bukti Lemah (4)" },
  { value: "P2_INSUFFICIENT_DATA", label: "P2 · Pembanding Data Kurang (4)" },
  { value: "P4_NO_SCREEN_SIGNAL", label: "P4 · Pembanding Tanpa Indikasi (4)" },
];

const CATEGORY_FILTER_OPTIONS: readonly SelectOption[] = [
  { value: "ALL", label: "Semua Kategori" },
  { value: "ASSET_REVIEW", label: MAP_CATEGORY_LABELS_ID.ASSET_REVIEW.label },
  { value: "HABITAT_REVIEW", label: MAP_CATEGORY_LABELS_ID.HABITAT_REVIEW.label },
  { value: "WEAK_REVIEW", label: MAP_CATEGORY_LABELS_ID.WEAK_REVIEW.label },
  { value: "INSUFFICIENT", label: MAP_CATEGORY_LABELS_ID.INSUFFICIENT.label },
  { value: "NO_SIGNAL", label: MAP_CATEGORY_LABELS_ID.NO_SIGNAL.label },
];

const STATUS_FILTER_OPTIONS: readonly SelectOption[] = [
  { value: "ALL", label: "Semua Status" },
  { value: "PENDING", label: "Menunggu survei lapangan" },
  { value: "COMPOSITE_CROSSCHECKED", label: "Pemeriksaan citra selesai" },
];

const PRIORITY_BADGE_MAP: Record<
  VerificationPriority,
  { label: string; category: ScreeningCategory; badgeClass: string }
> = {
  P1_ASSET_DISAGREEMENT: {
    label: "P1 · Lahan & Beda Sumber",
    category: "ASSET_REVIEW",
    badgeClass: "border-[#A94343]/40 bg-[#FCF1F1] text-[#732424]",
  },
  P1B_ASSET_CONSENSUS: {
    label: "P1B · Lahan Konsensus",
    category: "ASSET_REVIEW",
    badgeClass: "border-[#A94343]/40 bg-[#FCF1F1] text-[#732424]",
  },
  P3_HABITAT_REVIEW: {
    label: "P3 · Periksa Habitat",
    category: "HABITAT_REVIEW",
    badgeClass: "border-[#2D806C]/40 bg-[#EEF7F4] text-[#195446]",
  },
  P2_CONFLICT_OR_WEAK: {
    label: "P2 · Bukti Lemah",
    category: "WEAK_REVIEW",
    badgeClass: "border-[#C99A43]/60 bg-[#FCF7EC] text-[#6E4E12]",
  },
  P2_INSUFFICIENT_DATA: {
    label: "P2 · Data Kurang",
    category: "INSUFFICIENT",
    badgeClass: "border-[#858C95]/60 bg-[#F2F4F6] text-[#3D444D]",
  },
  P4_NO_SCREEN_SIGNAL: {
    label: "P4 · Belum Ditemukan Indikasi",
    category: "NO_SIGNAL",
    badgeClass: "border-[#6E827E]/60 bg-[#F4F7F6] text-[#244854]",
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
  const [categoryFilter, setCategoryFilter] = React.useState<"ALL" | ScreeningCategory>("ALL");
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");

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

  const crossByUnitMap = React.useMemo(() => {
    const map = new Map<string, VisualCrosscheck44Record>();
    for (const r of register.visual_crosscheck_44) {
      map.set(r.unit_id, r);
    }
    return map;
  }, [register.visual_crosscheck_44]);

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

  // Load detail automatically when selecting another unit so model calls & asset areas stay populated
  React.useEffect(() => {
    if (selectedUnitId && !unitDetailCache[selectedUnitId]) {
      void fetchUnitDetail(selectedUnitId);
    }
  }, [selectedUnitId, unitDetailCache, fetchUnitDetail]);

  const filteredAsset28 = React.useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = register.baseline_asset_review_28.filter((row) => {
      if (desaFilter !== "ALL" && row.desa !== desaFilter) return false;
      if (priorityFilter !== "ALL" && row.verification_priority !== priorityFilter) return false;
      if (categoryFilter !== "ALL" && row.SMR23 !== categoryFilter) return false;
      if (statusFilter === "COMPOSITE_CROSSCHECKED") {
        const c = crossByUnitMap.get(row.unit_id);
        if (!c || c.visual_review_status !== "COMPOSITE_CROSSCHECKED") return false;
      }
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
  }, [
    register.baseline_asset_review_28,
    desaFilter,
    priorityFilter,
    categoryFilter,
    statusFilter,
    crossByUnitMap,
    searchText,
    assetSort,
  ]);

  const filteredCrosscheck44 = React.useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = register.visual_crosscheck_44.filter((row) => {
      if (desaFilter !== "ALL" && row.desa !== desaFilter) return false;
      if (priorityFilter !== "ALL" && row.priority !== priorityFilter) return false;
      if (categoryFilter !== "ALL") {
        const rowCat = PRIORITY_BADGE_MAP[row.priority].category;
        if (rowCat !== categoryFilter) return false;
      }
      if (statusFilter === "PENDING" && row.independent_verification !== "PENDING") return false;
      if (
        statusFilter === "COMPOSITE_CROSSCHECKED" &&
        row.visual_review_status !== "COMPOSITE_CROSSCHECKED"
      ) {
        return false;
      }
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
            (Number(a.review_id.replace(/\D/g, "")) - Number(b.review_id.replace(/\D/g, ""))) *
            dirMult
          );
      }
    });
  }, [
    register.visual_crosscheck_44,
    desaFilter,
    priorityFilter,
    categoryFilter,
    statusFilter,
    searchText,
    crossSort,
  ]);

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
    setCategoryFilter("ALL");
    setStatusFilter("ALL");
  };

  const handleSelectDemo = () => {
    handleResetFilters();
    setSelectedUnitId(CANONICAL_DEMO_UNIT_ID);
  };

  const selectRecordAndScroll = (unitId: string) => {
    setSelectedUnitId(unitId);
    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      document.getElementById("bukti-terpilih")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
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

  const selectedCategory: ScreeningCategory =
    (activeUnitDetail?.SMR23 as ScreeningCategory | undefined) ??
    activeAssetRecord?.SMR23 ??
    PRIORITY_BADGE_MAP[selectedPriority].category;

  const gmwCat = ((activeUnitDetail?.GMW23 ?? activeAssetRecord?.GMW23 ?? selectedCategory) as ScreeningCategory);
  const cgmdCat = ((activeUnitDetail?.CGMD23 ?? activeAssetRecord?.CGMD23 ?? selectedCategory) as ScreeningCategory);
  const smrCat = ((activeUnitDetail?.SMR23 ?? activeAssetRecord?.SMR23 ?? selectedCategory) as ScreeningCategory);

  const perkebunanHa = (activeUnitDetail?.perkebunan_rbi_ha ?? activeAssetRecord?.perkebunan_rbi_ha) as
    | number
    | null
    | undefined;
  const tambakHa = (activeUnitDetail?.tambak_rbi_ha ?? activeAssetRecord?.tambak_rbi_ha) as
    | number
    | null
    | undefined;
  const lbsHa = (activeUnitDetail?.lbs_big_ha ?? activeAssetRecord?.lbs_big_ha) as
    | number
    | null
    | undefined;

  const hasActiveFilter =
    searchText.trim() !== "" ||
    desaFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    categoryFilter !== "ALL" ||
    statusFilter !== "ALL";

  return (
    <div className="min-w-0 w-full space-y-4">
      {/* ====================================================================
          1. COMPACT WORKSPACE HEADER & STRICT SCOPE SEPARATION (28 vs 44 vs 11)
         ==================================================================== */}
      <section className="smr-card-warm px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-support">
              <span className="smr-eyebrow">
                Verifikasi Lapangan · Dua Desa Pilot
              </span>
              <span aria-hidden="true" className="hidden text-ocean/25 sm:inline">•</span>
              <EvidenceStatus
                tone="pending"
                label="Belum diverifikasi secara independen (0/792 disetujui)"
              />
            </div>
            <h1 className="font-sans text-[24px] font-extrabold leading-[1.12] tracking-[-0.028em] text-ink sm:text-[30px]">
              Daftar Pemeriksaan Lapangan &amp; Bukti Citra
            </h1>
          </div>

          <Button variant="outline" size="sm" asChild className="min-h-[44px] w-full shrink-0 min-[440px]:w-auto">
            <a href={filteredExportHref} download>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>
                Unduh CSV {activeQueue === "asset28" ? "Prioritas Lahan (28)" : "Audit Visual (44)"}
              </span>
            </a>
          </Button>
        </div>

        {/* Compact Single-Row Scope Separation Strip (28 baseline / 44 visual / 11 atlas / 0 authorized) */}
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-ocean/10 pt-3 lg:grid-cols-4">
          <div className="border-l-2 border-[#A94343] pl-2.5">
            <dt className="text-caption font-medium text-ink-muted">
              Prioritas Lahan Baseline
            </dt>
            <dd className="mt-0.5 font-sans text-[18px] font-extrabold tracking-[-0.02em] text-[#732424] smr-tabular sm:text-[20px]">
              {formatNumberId(register.counts.baseline_asset_review_total)} unit{" "}
              <span className="text-caption font-normal tracking-normal text-ink-secondary">
                ({formatNumberId(register.counts.baseline_p1_asset_disagreement)} P1 +{" "}
                {formatNumberId(register.counts.baseline_p1b_asset_consensus)} P1B)
              </span>
            </dd>
          </div>

          <div className="border-l-2 border-tidal pl-2.5">
            <dt className="text-caption font-medium text-ink-muted">
              Audit Visual Deskriptif
            </dt>
            <dd className="mt-0.5 font-sans text-[18px] font-extrabold tracking-[-0.02em] text-ink smr-tabular sm:text-[20px]">
              {formatNumberId(register.counts.visual_crosscheck_total)} rekaman{" "}
              <span className="text-caption font-normal tracking-normal text-ink-secondary">
                ({formatNumberId(register.counts.visual_crosscheck_p1_all_mapped_disagreement)} P1 +{" "}
                {formatNumberId(register.counts.visual_crosscheck_descriptive_comparators)} pembanding)
              </span>
            </dd>
          </div>

          <div className="border-l-2 border-ocean/30 pl-2.5">
            <dt className="text-caption font-medium text-ink-muted">
              Lembar Atlas Komposit Asli
            </dt>
            <dd className="mt-0.5 font-sans text-[18px] font-extrabold tracking-[-0.02em] text-ink smr-tabular sm:text-[20px]">
              {formatNumberId(register.counts.atlas_pages)} lembar{" "}
              <span className="text-caption font-normal tracking-normal text-ink-secondary">
                (4 unit/lembar · 2025 &amp; 2026)
              </span>
            </dd>
          </div>

          <div className="border-l-2 border-[#C99A43] pl-2.5">
            <dt className="text-caption font-medium text-ink-muted">
              Persetujuan Intervensi
            </dt>
            <dd className="mt-0.5 font-sans text-[18px] font-extrabold tracking-[-0.02em] text-ink smr-tabular sm:text-[20px]">
              0 / 792 petak{" "}
              <span className="text-caption font-normal tracking-normal text-ink-secondary">
                Menunggu survei lapangan (tahap pra-intervensi)
              </span>
            </dd>
          </div>
        </dl>

        <p
          role="note"
          className="mt-2 flex items-start gap-2 text-[11.5px] leading-snug text-ink-secondary"
        >
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tidal-deep" aria-hidden="true" />
          <span>
            <strong className="text-ink">Pemisahan cakupan (jangan dijumlahkan):</strong>{" "}
            {humanizePublicCopy(register.scope_separation_note_id)}
          </span>
        </p>
      </section>

      {/* ====================================================================
          2. QUEUE TABS + SEARCH & REAL FILTERS
         ==================================================================== */}
      <AccessibleTabs value={activeQueue} onValueChange={handleQueueChange}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <AccessibleTabsList aria-label="Pilih antrian register verifikasi">
            <AccessibleTabsTrigger value="asset28">
              Prioritas Lahan Baseline ({formatNumberId(register.counts.baseline_asset_review_total)} Unit)
            </AccessibleTabsTrigger>
            <AccessibleTabsTrigger value="crosscheck44">
              Audit Visual ({formatNumberId(register.counts.visual_crosscheck_total)} Rekaman ·{" "}
              {formatNumberId(register.counts.atlas_pages)} Atlas)
            </AccessibleTabsTrigger>
          </AccessibleTabsList>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSelectDemo}
            className="min-h-[44px] w-full sm:w-auto"
          >
            <FileSearch className="h-4 w-4" aria-hidden="true" />
            <span>Contoh lokasi: {CANONICAL_DEMO_UNIT_ID}</span>
          </Button>
        </div>

        {/* ====================================================================
            3. MASTER REGISTER (LEFT 6) & FOCUSED 9-PART EVIDENCE VIEWER (RIGHT 6)
           ==================================================================== */}
        <div className="mt-3 grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
          {/* Left: Search/Filters + Compact Verification Register */}
          <div className="min-w-0 space-y-3 xl:col-span-6">
            <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-ocean/[0.12] bg-white p-3.5 min-[420px]:grid-cols-2">
              <div className="col-span-1 flex flex-col gap-1 min-[420px]:col-span-2">
                <label htmlFor="verifikasi-search" className="text-support font-semibold text-ink-secondary">
                  Cari Lokasi, ID Unit, atau Kode Review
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
                    placeholder="Mis. TB_300_980_33197, R22, atau Tanjung"
                    className="min-h-[42px] w-full rounded-sm border border-ocean/20 bg-white pl-9 pr-3 text-body text-ink placeholder:text-ink-muted focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
                  />
                </div>
              </div>

              <Select
                label="Desa"
                value={desaFilter}
                onValueChange={(val) => setDesaFilter(val as VillageFilter)}
                options={VILLAGE_OPTIONS}
              />

              <Select
                label="Prioritas"
                value={priorityFilter}
                onValueChange={setPriorityFilter}
                options={
                  activeQueue === "asset28" ? ASSET28_PRIORITY_OPTIONS : CROSSCHECK44_PRIORITY_OPTIONS
                }
              />

              <Select
                label="Kategori"
                value={categoryFilter}
                onValueChange={(val) => setCategoryFilter(val as "ALL" | ScreeningCategory)}
                options={CATEGORY_FILTER_OPTIONS}
              />

              <Select
                label="Status"
                value={statusFilter}
                onValueChange={setStatusFilter}
                options={STATUS_FILTER_OPTIONS}
              />

              {hasActiveFilter ? (
                <div className="col-span-1 flex justify-end min-[420px]:col-span-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleResetFilters}
                    aria-label="Atur ulang saringan register"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Atur Ulang Saringan</span>
                  </Button>
                </div>
              ) : null}
            </div>

            <AccessibleTabsContent value="asset28" className="mt-0">
              {filteredAsset28.length === 0 ? (
                <EmptyState
                  title="Tidak ada unit prioritas yang cocok"
                  description="Ubah kata kunci pencarian atau saringan desa, prioritas, dan kategori."
                  actionLabel="Atur Ulang Saringan"
                  onAction={handleResetFilters}
                />
              ) : (
                <div className="overflow-hidden rounded-lg border border-ocean/[0.12] bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ocean/10 bg-cloud px-4 py-2.5 text-support">
                    <span className="font-semibold text-ink">
                      Menampilkan{" "}
                      <strong className="font-mono">{formatNumberId(filteredAsset28.length)}</strong>{" "}
                      dari {formatNumberId(register.counts.baseline_asset_review_total)} unit lahan baseline 300 m
                    </span>
                    <span className="font-mono text-ink-secondary">27 P1 + 1 P1B</span>
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[580px] border-collapse text-left text-body">
                      <caption className="sr-only">
                        Register 28 unit prioritas pemeriksaan lahan produktif baseline 300 m
                      </caption>
                      <thead>
                        <tr className="border-b border-ocean/15 bg-white text-support font-semibold text-ink-secondary">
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
                              <span>Lahan Terpetakan</span>
                              {renderSortIcon(
                                assetSort.field === "productive_union_ha",
                                assetSort.dir
                              )}
                            </button>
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
                                isSelected ? "bg-[#EEF7F4]" : "hover:bg-cloud/70"
                              )}
                            >
                              <td className="px-3 py-2.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedUnitId(row.unit_id)}
                                  aria-pressed={isSelected}
                                  className="min-h-[34px] text-left font-mono text-support font-semibold text-tidal-deep underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
                                >
                                  {row.unit_id}
                                </button>
                                <div className="font-mono text-caption text-ink-muted">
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
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedUnitId(row.unit_id);
                                    openAtlasForPage(row.atlas_page);
                                  }}
                                  className="inline-flex min-h-[34px] items-center gap-1 rounded-xs border border-ocean/15 bg-white px-2 py-1 font-mono text-[12px] font-semibold text-tidal-deep hover:border-tidal"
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

                  {/* Mobile Record Cards */}
                  <div className="divide-y divide-ocean/10 md:hidden">
                    {filteredAsset28.map((row) => {
                      const isSelected = row.unit_id === selectedUnitId;
                      const prioMeta = PRIORITY_BADGE_MAP[row.verification_priority];
                      return (
                        <div
                          key={row.unit_id}
                          className={cn("space-y-2 p-4", isSelected ? "bg-[#EEF7F4]" : "bg-white")}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-mono text-body font-semibold text-ink">
                                {row.unit_id}
                              </div>
                              <div className="text-[12px] text-ink-secondary">
                                {row.review_id} · Desa {row.desa} ·{" "}
                                {formatNumberId(row.productive_union_ha, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}{" "}
                                ha aset
                              </div>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 rounded-xs border px-2 py-0.5 text-[11px] font-bold",
                                prioMeta.badgeClass
                              )}
                            >
                              {prioMeta.label}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant={isSelected ? "primary" : "outline"}
                              onClick={() => selectRecordAndScroll(row.unit_id)}
                            >
                              <span>{isSelected ? "Sedang Ditampilkan" : "Periksa Bukti"}</span>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setSelectedUnitId(row.unit_id);
                                openAtlasForPage(row.atlas_page);
                              }}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Atlas #{row.atlas_page}</span>
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </AccessibleTabsContent>

            <AccessibleTabsContent value="crosscheck44" className="mt-0">
              {filteredCrosscheck44.length === 0 ? (
                <EmptyState
                  title="Tidak ada rekaman audit visual yang cocok"
                  description="Ubah kata kunci pencarian atau saringan desa, strata prioritas, dan kategori."
                  actionLabel="Atur Ulang Saringan"
                  onAction={handleResetFilters}
                />
              ) : (
                <div className="overflow-hidden rounded-lg border border-ocean/[0.12] bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ocean/10 bg-cloud px-4 py-2.5 text-support">
                    <span className="font-semibold text-ink">
                      Menampilkan{" "}
                      <strong className="font-mono">
                        {formatNumberId(filteredCrosscheck44.length)}
                      </strong>{" "}
                      dari {formatNumberId(register.counts.visual_crosscheck_total)} rekaman pemeriksaan visual
                    </span>
                    <span className="font-mono text-ink-secondary">11 lembar atlas</span>
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[600px] border-collapse text-left text-body">
                      <caption className="sr-only">
                        Register 44 rekaman pemeriksaan silang visual komposit Sentinel-2
                      </caption>
                      <thead>
                        <tr className="border-b border-ocean/15 bg-white text-support font-semibold text-ink-secondary">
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
                              <span>Median NDVI 25→26</span>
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
                                isSelected ? "bg-[#EEF7F4]" : "hover:bg-cloud/70"
                              )}
                            >
                              <td className="px-3 py-2.5 font-mono text-support font-semibold text-ink">
                                {row.review_id}
                              </td>
                              <td className="px-3 py-2.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedUnitId(row.unit_id)}
                                  aria-pressed={isSelected}
                                  className="min-h-[34px] text-left font-mono text-support font-semibold text-tidal-deep underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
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
                                  Delta{" "}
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
                                  className="inline-flex min-h-[34px] items-center gap-1 rounded-xs border border-ocean/15 bg-white px-2 py-1 font-mono text-[12px] font-semibold text-tidal-deep hover:border-tidal"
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

                  {/* Mobile Record Cards */}
                  <div className="divide-y divide-ocean/10 md:hidden">
                    {filteredCrosscheck44.map((row) => {
                      const isSelected = row.unit_id === selectedUnitId;
                      const prioMeta = PRIORITY_BADGE_MAP[row.priority];
                      return (
                        <div
                          key={row.review_id}
                          className={cn("space-y-2 p-4", isSelected ? "bg-[#EEF7F4]" : "bg-white")}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-mono text-body font-semibold text-ink">
                                {row.review_id} · {row.unit_id}
                              </div>
                              <div className="text-[12px] text-ink-secondary">
                                Desa {row.desa} · NDVI{" "}
                                {formatNumberId(row.ndvi_median_2025, {
                                  minimumFractionDigits: 3,
                                  maximumFractionDigits: 3,
                                })}{" "}
                                →{" "}
                                {formatNumberId(row.ndvi_median_2026, {
                                  minimumFractionDigits: 3,
                                  maximumFractionDigits: 3,
                                })}
                              </div>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 rounded-xs border px-2 py-0.5 text-[11px] font-bold",
                                prioMeta.badgeClass
                              )}
                            >
                              {prioMeta.label}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant={isSelected ? "primary" : "outline"}
                              onClick={() => selectRecordAndScroll(row.unit_id)}
                            >
                              <span>{isSelected ? "Sedang Ditampilkan" : "Periksa Bukti"}</span>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setSelectedUnitId(row.unit_id);
                                openAtlasForPage(row.atlas_page);
                              }}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Atlas #{row.atlas_page}</span>
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </AccessibleTabsContent>
          </div>

          {/* Right: Focused 9-Section Location Evidence Viewer */}
          <aside
            id="bukti-terpilih"
            aria-label="Panel Bukti Unit Terpilih"
            data-testid="verification-detail-panel"
            className="min-w-0 space-y-5 rounded-lg border border-ocean/[0.12] bg-white p-5 sm:p-6 xl:col-span-6"
          >
            {/* 1. Location & Screening Category */}
            <div className="space-y-3 border-b border-ocean/10 pb-4">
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
                  {activeCrossRecord?.review_id ?? activeAssetRecord?.review_id ?? "N/A"} · Lembar Atlas{" "}
                  {selectedAtlasPage} / {register.counts.atlas_pages}
                </span>
              </div>

              <div>
                <h2 className="font-sans text-panel font-extrabold tracking-[-0.02em] text-ink">
                  Desa {selectedDesa} · {MAP_CATEGORY_LABELS_ID[selectedCategory].label}
                </h2>
                <p className="mt-1 font-mono text-support text-ink-secondary">
                  {selectedUnitId} · {activeCrossRecord?.review_id ?? activeAssetRecord?.review_id ?? "N/A"} · Atlas #{selectedAtlasPage}
                </p>
              </div>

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
            </div>

            {/* 2. Reason for Examination */}
            <div className="space-y-1.5 border-l-2 border-tidal pl-3.5">
              <h3 className="text-support font-bold text-ink">
                2. Alasan Lokasi Diperiksa
              </h3>
              <p className="text-body leading-relaxed text-ink-secondary">{selectedReason}</p>
            </div>

            {/* 3. Mapped Productive-Asset Context (hairline section, not nested card) */}
            <div className="space-y-2 border-t border-ocean/10 pt-3.5">
              <h3 className="text-support font-bold text-ink">
                3. Lahan Produktif Terpetakan (BIG / RBI)
              </h3>
              <dl className="grid grid-cols-3 gap-2 text-support">
                <div>
                  <dt className="smr-kpi-label">Perkebunan</dt>
                  <dd className="font-sans text-section font-extrabold text-ink smr-tabular">
                    {formatNumberId(perkebunanHa ?? 0, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    <span className="font-medium text-ink-muted">ha</span>
                  </dd>
                </div>
                <div>
                  <dt className="smr-kpi-label">Tambak</dt>
                  <dd className="font-sans text-section font-extrabold text-ink smr-tabular">
                    {formatNumberId(tambakHa ?? 0, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    <span className="font-medium text-ink-muted">ha</span>
                  </dd>
                </div>
                <div>
                  <dt className="smr-kpi-label">Lahan baku sawah</dt>
                  <dd className="font-sans text-section font-extrabold text-ink smr-tabular">
                    {formatNumberId(lbsHa ?? 0, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    <span className="font-medium text-ink-muted">ha</span>
                  </dd>
                </div>
              </dl>
              <p className="text-[11.5px] leading-snug text-ink-secondary">
                Referensi peta dasar menandai indikasi spasial awal; bukan bukti hak milik, izin usaha, atau penggunaan aktif di lapangan.
              </p>
            </div>

            {/* 4. GMW, CGMD, and SMR Comparison (hairline strip, not nested boxes) */}
            <div className="space-y-2 border-t border-ocean/10 pt-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-support font-bold text-ink">
                  4. Perbandingan GMW 2023, CGMD 2023 &amp; SMR
                </h3>
                <span className="text-[11.5px] text-ink-secondary">
                  Dukungan temporal GMW 2025
                </span>
              </div>
              <div className="grid grid-cols-1 divide-y divide-ocean/10 border-y border-ocean/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {[
                  { name: "GMW 2023", cat: gmwCat },
                  { name: "CGMD 2023", cat: cgmdCat },
                  { name: "Gabungan SMR", cat: smrCat },
                ].map((item) => {
                  const swatch = SCREENING_CATEGORIES[item.cat].swatchHex;
                  return (
                    <div key={item.name} className="px-2.5 py-2">
                      <div className="text-[11.5px] font-semibold text-ink-secondary">{item.name}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-support font-bold text-ink">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                          style={{ backgroundColor: swatch }}
                        />
                        <span>{MAP_CATEGORY_LABELS_ID[item.cat].label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 5. Four-Image Sentinel-2 Visual Evidence Comparison */}
            <FourImageEvidenceViewer
              unitId={selectedUnitId}
              reviewId={activeCrossRecord?.review_id ?? activeAssetRecord?.review_id ?? null}
              desa={selectedDesa}
              atlasPage={selectedAtlasPage}
              atlasUrl={selectedAtlasUrl}
              imageryPeriod={
                humanizePublicCopy(activeCrossRecord?.imagery_period) ||
                "Komposit tahunan Sentinel-2 2025 & 2026"
              }
              onOpenFullAtlas={() => openAtlasForPage(selectedAtlasPage)}
            />

            {/* 6. NDVI Comparison (Median Stage 6E.5 separated from Mean Stage 6D) */}
            {activeCrossRecord ? (
              <NdviObservationCard
                unitId={selectedUnitId}
                reviewId={activeCrossRecord.review_id}
                ndviMedian2025={activeCrossRecord.ndvi_median_2025}
                ndviMedian2026={activeCrossRecord.ndvi_median_2026}
                ndviMedianDifference={activeCrossRecord.ndvi_median_difference}
                ndviMean26Stage6d={activeCrossRecord.ndvi_mean26_stage6d}
                ndviDeltaMeanStage6d={activeCrossRecord.ndvi_delta_mean_stage6d}
                commonValidPx={activeCrossRecord.common_valid_px}
                unitPixelCenters={activeCrossRecord.unit_pixel_centers}
              />
            ) : null}

            {/* 7. Required Field Checks */}
            <div className="space-y-1.5 rounded-md border border-ocean/[0.12] bg-white p-3.5">
              <h3 className="text-support font-bold text-ink">
                7. Pemeriksaan Lapangan yang Diperlukan
              </h3>
              <p className="text-body leading-relaxed text-ink-secondary">
                {humanizePublicCopy(selectedVerificationNeeded)}
              </p>
              {activeCrossRecord?.followup ? (
                <p className="mt-2 border-t border-ocean/10 pt-2 text-support text-ink-secondary">
                  <strong className="text-ink">Tindak lanjut audit visual:</strong>{" "}
                  {humanizePublicCopy(activeCrossRecord.followup)}
                </p>
              ) : null}
            </div>

            {/* 8. Independent Verification & Authorization Status */}
            <div className="rounded-md border border-ocean/15 bg-cloud p-3.5 text-support">
              <h3 className="font-bold text-ink">
                8. Status Verifikasi Independen &amp; Tata Kelola
              </h3>
              <dl className="mt-2 space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-ink-secondary">Survei lapangan independen</dt>
                  <dd className="font-medium text-ink">
                    {activeCrossRecord?.independent_verification === "PENDING" ||
                    !activeCrossRecord?.independent_verification
                      ? "Menunggu survei lapangan"
                      : humanizePublicCopy(activeCrossRecord.independent_verification)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-ink-secondary">Status persetujuan intervensi</dt>
                  <dd className="font-semibold text-[#732424]">
                    {activeAssetRecord?.intervention_status === "NOT_AUTHORIZED" ||
                    !activeAssetRecord?.intervention_status
                      ? "Tahap pra-intervensi (0 disetujui)"
                      : humanizePublicCopy(activeAssetRecord.intervention_status)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-ink-secondary">Tanggal akuisisi tunggal &amp; rute</dt>
                  <dd className="text-ink">
                    {activeCrossRecord?.acquisition_dates === "UNKNOWN" || !activeCrossRecord
                      ? `${UNVERIFIED_STATUS_LABEL} (komposit tahunan)`
                      : activeCrossRecord.acquisition_dates}{" "}
                    · {activeCrossRecord?.decision_route_changed ? "rute berubah" : "rute tetap konsisten"}
                  </dd>
                </div>
              </dl>
            </div>

            {/* 9. Expandable Technical Provenance */}
            <Collapsible.Root
              open={technicalOpen}
              onOpenChange={setTechnicalOpen}
              className="rounded-md border border-ocean/15 bg-white"
            >
              <Collapsible.Trigger
                type="button"
                data-testid="verifikasi-technical-trigger"
                className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-support font-bold text-ink hover:bg-cloud/60 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
              >
                <span>9. Provenans Teknis &amp; Metrik Detail (On-Demand)</span>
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
                className="space-y-3 border-t border-ocean/10 px-3.5 py-3 text-support"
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
                    <div className="space-y-1">
                      <div className="font-semibold text-ink">Kode Model Resmi (300 m)</div>
                      <div className="flex flex-wrap gap-1.5">
                        {renderModelPill(gmwCat, "GMW23")}
                        {renderModelPill(cgmdCat, "CGMD23")}
                        {renderModelPill(smrCat, "SMR23")}
                      </div>
                    </div>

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
                    </dl>

                    {activeCrossRecord ? (
                      <dl className="space-y-1.5 border-t border-ocean/10 pt-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-secondary">Median NDVI 2025 → 2026 (Komposit)</dt>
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
                            (Delta{" "}
                            {formatNumberId(activeCrossRecord.ndvi_median_difference, {
                              minimumFractionDigits: 3,
                              maximumFractionDigits: 3,
                            })}
                            )
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-secondary">Rata-rata NDVI 2026 (Petak)</dt>
                          <dd className="font-mono text-ink smr-tabular">
                            {formatNumberId(activeCrossRecord.ndvi_mean26_stage6d, {
                              minimumFractionDigits: 3,
                              maximumFractionDigits: 3,
                            })}{" "}
                            (Delta{" "}
                            {formatNumberId(activeCrossRecord.ndvi_delta_mean_stage6d, {
                              minimumFractionDigits: 3,
                              maximumFractionDigits: 3,
                            })}
                            )
                          </dd>
                        </div>
                        <div className="leading-snug text-ink-secondary">
                          <strong className="text-ink">Catatan pengamatan visual:</strong>{" "}
                          {humanizePublicCopy(activeCrossRecord.visual_notes)}
                        </div>
                      </dl>
                    ) : null}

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
                        <dt className="text-ink-secondary">Gerbang hidrologi dan tenurial</dt>
                        <dd className="text-ink">Menunggu survei lapangan</dd>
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
