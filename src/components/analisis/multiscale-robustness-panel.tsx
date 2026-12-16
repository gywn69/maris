"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Layers, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { MultiscalePageData, Stage6f3Protocol } from "@/lib/data/analytical";
import { formatAreaHa, formatNumberId, formatPercentId } from "@/lib/formatters";
import { MAP_CATEGORY_LABELS_ID } from "@/lib/geo/map-labels";
import {
  MODEL_LABELS_ID,
  SCREENING_CATEGORIES,
  type ScaleMeters,
  type ScreeningCategory,
  type ScreeningModel,
} from "@/lib/schemas";

const SCALES: readonly ScaleMeters[] = [150, 300, 600];
const CATEGORY_ORDER: readonly ScreeningCategory[] = [
  "ASSET_REVIEW",
  "HABITAT_REVIEW",
  "WEAK_REVIEW",
  "INSUFFICIENT",
  "NO_SIGNAL",
];

const PROTOCOL_OPTIONS: ReadonlyArray<{ value: Stage6f3Protocol; label: string }> = [
  { value: "ABSOLUTE", label: "Protokol Absolut (min 10 piksel)" },
  { value: "RELATIVE", label: "Protokol Relatif (3 / 10 / 40 piksel)" },
];

const SCALE_SCOPE_OPTIONS: ReadonlyArray<{ value: "ADEQUATE" | "ALL"; label: string }> = [
  { value: "ADEQUATE", label: "Data Cukup Skala Ini" },
  { value: "ALL", label: "Seluruh Wilayah (6.181,68 ha)" },
];

const MODEL_OPTIONS: ReadonlyArray<{ value: ScreeningModel; label: string }> = [
  { value: "SMR23", label: "SMR23" },
  { value: "GMW23", label: "GMW23" },
  { value: "CGMD23", label: "CGMD23" },
];

export interface MultiscaleRobustnessPanelProps {
  data: MultiscalePageData;
  initialProtocol?: Stage6f3Protocol;
  onProtocolChange?: (protocol: Stage6f3Protocol) => void;
}

export function MultiscaleRobustnessPanel({
  data,
  initialProtocol = "ABSOLUTE",
  onProtocolChange,
}: MultiscaleRobustnessPanelProps) {
  const [protocol, setProtocol] = React.useState<Stage6f3Protocol>(initialProtocol);
  const [scope, setScope] = React.useState<"ADEQUATE" | "ALL">("ADEQUATE");
  const [model, setModel] = React.useState<ScreeningModel>("SMR23");
  const [viewMode, setViewMode] = React.useState<"chart" | "table">("chart");

  React.useEffect(() => {
    onProtocolChange?.(protocol);
  }, [onProtocolChange, protocol]);

  const protocolQuery = protocol === "ABSOLUTE" ? "absolute" : "relative";
  const commonSummary =
    protocol === "ABSOLUTE" ? data.absoluteCommonAdequate : data.relativeCommonAdequate;

  const footprintByScale = React.useMemo(() => {
    const map = new Map<ScaleMeters, MultiscalePageData["assetFootprint"][number]>();
    for (const row of data.assetFootprint) {
      if (row.protocol === protocol) map.set(row.scale_m, row);
    }
    return map;
  }, [data.assetFootprint, protocol]);

  const supportByScale = React.useMemo(() => {
    const map = new Map<ScaleMeters, MultiscalePageData["dataSupport"][number]>();
    for (const row of data.dataSupport) {
      if (row.protocol === protocol) map.set(row.scale_m, row);
    }
    return map;
  }, [data.dataSupport, protocol]);

  const pairwiseAllDesa = React.useMemo(
    () =>
      data.pairwiseAreaAgreement.filter(
        (r) =>
          r.protocol === protocol &&
          r.desa === "ALL" &&
          r.model === model &&
          r.scope === (scope === "ADEQUATE" ? "ALL_SCALES_ADEQUATE" : "ALL")
      ),
    [data.pairwiseAreaAgreement, protocol, model, scope]
  );

  const stabilityRow = React.useMemo(
    () =>
      data.threeScaleStability.find(
        (r) =>
          r.protocol === protocol &&
          r.desa === "ALL" &&
          r.model === model &&
          r.scope === (scope === "ADEQUATE" ? "ALL_SCALES_ADEQUATE" : "ALL")
      ) ?? null,
    [data.threeScaleStability, protocol, model, scope]
  );

  const asset150 = data.assetFootprint.find((r) => r.protocol === "ABSOLUTE" && r.scale_m === 150);
  const asset300 = data.assetFootprint.find((r) => r.protocol === "ABSOLUTE" && r.scale_m === 300);
  const asset600 = data.assetFootprint.find((r) => r.protocol === "ABSOLUTE" && r.scale_m === 600);

  return (
    <div className="space-y-6">
      {/* 1. Headline Golden Multiscale Metrics & Plain Indonesian MAUP Explanation */}
      <section className="smr-card-warm p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ocean/10 pb-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-support">
              <span className="font-mono font-semibold text-tidal-deep">
                Resolusi 150 m / 300 m / 600 m
              </span>
              <span aria-hidden="true" className="hidden text-ocean/25 sm:inline">
                |
              </span>
              <EvidenceStatus
                tone="hold"
                label="Pengaruh ukuran petak analisis teramati"
              />
            </div>
            <h2 className="text-panel font-bold text-ink">
              Ketangguhan Lintas Skala &amp; Pengaruh Ukuran Petak Analisis
            </h2>
            <p className="max-w-3xl text-body leading-relaxed text-ink-secondary">
              Ketika wilayah yang sama dibagi ke petak lebih kecil (150 m) atau lebih besar (600 m), jumlah petak berubah drastis ({formatNumberId(data.unitsByScale["150"])} /{" "}
              {formatNumberId(data.unitsByScale["300"])} / {formatNumberId(data.unitsByScale["600"])} petak). Karena itu, perbandingan lintas ukuran memakai{" "}
              <strong>luas wilayah terpotong (ha)</strong> pada cakupan data cukup bersama.
            </p>
            <details className="pt-1 text-support text-ink-secondary">
              <summary className="cursor-pointer font-semibold text-tidal-deep hover:underline">
                Penjelasan teknis peneliti: MAUP &amp; Stage 6F.3 (EPSG:32749)
              </summary>
              <p className="mt-1.5 rounded-md border border-ocean/10 bg-cloud p-3 text-caption leading-relaxed">
                Dalam literatur spasial, perubahan statistik akibat perbedaan ukuran petak dikenal sebagai <em>Modifiable Areal Unit Problem</em> (<span className="font-mono">MAUP</span>, diukur pada <span className="font-mono">Stage 6F.3</span> dengan sistem koordinat planar <span className="font-mono">EPSG:32749</span>).
              </p>
            </details>
          </div>

          <SegmentedControl
            label="Pilih protokol kecukupan piksel"
            value={protocol}
            onValueChange={setProtocol}
            options={PROTOCOL_OPTIONS}
          />
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border-l-2 border-ocean/25 pl-3.5">
            <dt className="smr-kpi-label">
              Jumlah Kotak (150 / 300 / 600 m)
            </dt>
            <dd className="mt-1 font-sans text-[23px] font-extrabold tracking-[-0.025em] text-ink smr-tabular">
              {formatNumberId(data.unitsByScale["150"])} / {formatNumberId(data.unitsByScale["300"])} /{" "}
              {formatNumberId(data.unitsByScale["600"])}
            </dd>
            <p className="mt-1 text-caption text-ink-secondary">
              1 sel 600 m (36 ha) sama dengan 4 sel 300 m (9 ha) atau 16 sel 150 m (2,25 ha).
            </p>
          </div>

          <div className="border-l-2 border-[#A94343] pl-3.5">
            <dt className="smr-kpi-label">
              Unit Lahan Produktif (Absolut)
            </dt>
            <dd className="mt-1 font-sans text-[23px] font-extrabold tracking-[-0.025em] text-[#732424] smr-tabular">
              {formatNumberId(asset150?.flagged_units ?? 47)} /{" "}
              {formatNumberId(asset300?.flagged_units ?? 28)} /{" "}
              {formatNumberId(asset600?.flagged_units ?? 20)}
            </dd>
            <p className="mt-1 text-caption text-ink-secondary">
              Jejak luas terflag membesar: {formatAreaHa(asset150?.flagged_unit_area_ha ?? 0)} →{" "}
              {formatAreaHa(asset300?.flagged_unit_area_ha ?? 0)} →{" "}
              {formatAreaHa(asset600?.flagged_unit_area_ha ?? 0)}.
            </p>
          </div>

          <div className="border-l-2 border-tidal pl-3.5">
            <dt className="smr-kpi-label">
              Luas Cukup Bersama ({protocol === "ABSOLUTE" ? "Absolut" : "Relatif"})
            </dt>
            <dd className="mt-1 font-sans text-[23px] font-extrabold tracking-[-0.025em] text-ink smr-tabular">
              {formatNumberId(commonSummary.denominator_ha, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              <span className="smr-kpi-unit">ha</span>
            </dd>
            <p className="mt-1 text-caption text-ink-secondary">
              Eksak {formatNumberId(commonSummary.denominator_ha, { minimumFractionDigits: 6, maximumFractionDigits: 6 })} ha pada ketiga skala.
            </p>
          </div>

          <div className="border-l-2 border-[#2D806C] pl-3.5">
            <dt className="smr-kpi-label">
              Stabilitas 3 Skala SMR23
            </dt>
            <dd className="mt-1 font-sans text-[23px] font-extrabold tracking-[-0.025em] text-ink smr-tabular">
              {formatPercentId(commonSummary.smr23_stable_pct, 2)}
            </dd>
            <p className="mt-1 text-caption text-ink-secondary">
              {formatAreaHa(commonSummary.smr23_stable_ha)} tetap sama; sekitar {formatAreaHa(commonSummary.smr23_changed_ha)} bergeser ({formatPercentId(commonSummary.smr23_stable_pct, 6)}).
            </p>
          </div>
        </dl>

        <div
          role="note"
          className="mt-4 flex items-start gap-2.5 rounded-md border border-[#C99A43]/60 bg-[#FCF7EC] px-4 py-3 text-support text-[#5C400D]"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8F6414]" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Apa itu MAUP dalam bahasa sehari-hari?</strong> Bayangkan menandai seluruh kotak peta hanya karena sebagian kecil di dalamnya berisi sawah. Jika kotaknya diperbesar ke 600 m, wilayah bertanda merah ikut membengkak meskipun data satelit 30 m aslinya tidak berubah ({formatAreaHa(data.totalDisagreementNominalHa)} nominal / {formatNumberId(data.totalDisagreementPixels30m)} piksel). Pada protokol Absolut stabilitas mencapai{" "}
            <span className="font-mono font-semibold">{formatPercentId(data.absoluteCommonAdequate.smr23_stable_pct, 2)}</span>{" "}
            (<span className="font-mono">{formatAreaHa(data.absoluteCommonAdequate.denominator_ha)}</span>) dan protokol Relatif{" "}
            <span className="font-mono font-semibold">{formatPercentId(data.relativeCommonAdequate.smr23_stable_pct, 2)}</span>{" "}
            (<span className="font-mono">{formatAreaHa(data.relativeCommonAdequate.denominator_ha)}</span>). Hasil ini{" "}
            <strong>tidak mengklaim ukuran 300 m paling optimal secara objektif</strong> karena pemilihan skala kerja memerlukan uji lapangan serta pertimbangan biaya survei.
          </p>
        </div>
      </section>

      {/* 2. Aligned Visual Cross-Scale Comparison Bars */}
      <section className="smr-card-warm p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ocean/10 pb-4">
          <div className="space-y-1">
            <h3 className="text-panel font-bold text-ink">
              Perbandingan Sebaran Luas 150 / 300 / 600 m ({MODEL_LABELS_ID[model].label})
            </h3>
            <p className="text-support text-ink-secondary">
              Batang sejajar di bawah memakai persentase luas terpotong (<span className="font-mono">EPSG:32749</span>) agar ketiga resolusi langsung dapat diperbandingkan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              label="Pilih model skrining lintas skala"
              value={model}
              onValueChange={setModel}
              options={MODEL_OPTIONS}
            />
            <SegmentedControl
              label="Pilih cakupan dukungan data"
              value={scope}
              onValueChange={setScope}
              options={SCALE_SCOPE_OPTIONS}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setViewMode((v) => (v === "chart" ? "table" : "chart"))}
            >
              {viewMode === "chart" ? "Tampilkan Tabel" : "Tampilkan Grafik"}
            </Button>
          </div>
        </div>

        <div className="mt-4">
          {viewMode === "chart" ? (
            <div className="divide-y divide-ocean/10">
              {SCALES.map((sc) => {
                const rows = data.categorySummary.filter(
                  (r) =>
                    r.protocol === protocol &&
                    r.scale_m === sc &&
                    r.scope === scope &&
                    r.model === model
                );
                const denHa = rows[0]?.denominator_ha ?? 6181.68;
                const denUnits = rows[0]?.denominator_units ?? 0;

                return (
                  <div key={sc} className="space-y-2 py-4 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-sans text-section font-bold text-ink">Grid {sc} m</span>
                        <span className="font-mono text-support text-ink-muted">
                          {formatNumberId(denUnits)} unit · {formatAreaHa(denHa)}
                        </span>
                      </div>
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/peta?scale=${sc}&protocol=${protocolQuery}&overlay=1`}>
                          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Buka {sc} m + Overlay 150 m</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>

                    <div
                      aria-label={`Komposisi luas kategori grid ${sc} m (${protocol})`}
                      className="flex h-6 w-full overflow-hidden rounded-sm border border-ocean/20"
                    >
                      {CATEGORY_ORDER.map((cat) => {
                        const row = rows.find((r) => r.category === cat);
                        if (!row || row.area_pct <= 0) return null;
                        const meta = SCREENING_CATEGORIES[cat];
                        return (
                          <div
                            key={cat}
                            style={{
                              width: `${row.area_pct}%`,
                              backgroundColor: meta.swatchHex,
                            }}
                            title={`${MAP_CATEGORY_LABELS_ID[cat].label}: ${formatAreaHa(row.area_ha)} (${formatPercentId(row.area_pct, 2)} luas · ${formatNumberId(row.units)} unit)`}
                          />
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-ink-secondary">
                      {CATEGORY_ORDER.map((cat) => {
                        const row = rows.find((r) => r.category === cat);
                        if (!row) return null;
                        const meta = SCREENING_CATEGORIES[cat];
                        return (
                          <span key={cat} className="inline-flex items-center gap-1.5">
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 rounded-[2px]"
                              style={{ backgroundColor: meta.swatchHex }}
                            />
                            <span>{MAP_CATEGORY_LABELS_ID[cat].label}:</span>
                            <span className="font-mono font-semibold text-ink">
                              {formatPercentId(row.area_pct, 1)}
                            </span>
                            <span className="font-mono text-[11px]">
                              ({formatNumberId(row.units)} unit)
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-label="Tabel distribusi kategori berbobot luas lintas resolusi"
              className="overflow-x-auto rounded-md border border-ocean/10 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
            >
              <table className="w-full min-w-[680px] border-collapse text-left text-support">
                <caption className="sr-only">
                  Tabel distribusi kategori berbobot luas untuk resolusi 150 m, 300 m, dan 600 m
                </caption>
                <thead>
                  <tr className="border-b border-ocean/15 bg-cloud text-[12px] font-semibold text-ink">
                    <th className="px-3 py-2">Skala</th>
                    <th className="px-3 py-2">Kategori</th>
                    <th className="px-3 py-2 text-right font-mono">Luas (ha)</th>
                    <th className="px-3 py-2 text-right font-mono">% Luas</th>
                    <th className="px-3 py-2 text-right font-mono">Unit (terpisah)</th>
                  </tr>
                </thead>
                <tbody>
                  {SCALES.flatMap((sc) =>
                    CATEGORY_ORDER.map((cat) => {
                      const row = data.categorySummary.find(
                        (r) =>
                          r.protocol === protocol &&
                          r.scale_m === sc &&
                          r.scope === scope &&
                          r.model === model &&
                          r.category === cat
                      );
                      if (!row) return null;
                      return (
                        <tr key={`${sc}-${cat}`} className="border-b border-ocean/10">
                          <td className="px-3 py-2 font-mono font-semibold text-ink">{sc} m</td>
                          <td className="px-3 py-2 text-ink">{MAP_CATEGORY_LABELS_ID[cat].label}</td>
                          <td className="px-3 py-2 text-right font-mono smr-tabular">
                            {formatAreaHa(row.area_ha)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold smr-tabular">
                            {formatPercentId(row.area_pct, 2)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-ink-secondary smr-tabular">
                            {formatNumberId(row.units)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* 3. Pairwise Agreement & Footprint Inflation with items-start */}
      <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-lg border border-ocean/[0.12] bg-white p-5 sm:p-6 lg:col-span-6">
          <div className="space-y-1">
            <h3 className="text-panel font-bold text-ink">
              Kesesuaian Antarresolusi ({MODEL_LABELS_ID[model].label})
            </h3>
            <p className="text-support text-ink-secondary">
              Proporsi luas daratan yang tetap masuk kategori sama ketika skala dipasangkan{stabilityRow ? `, dengan stabilitas penuh 3 resolusi ${formatPercentId(stabilityRow.stable_pct, 2)}` : ""}.
            </p>
          </div>
          <div className="space-y-3">
            {pairwiseAllDesa.map((pw) => (
              <div
                key={`${pw.scale_a}-${pw.scale_b}`}
                className="space-y-1.5 rounded-md border border-ocean/10 bg-cloud p-3.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-body font-semibold text-ink">
                    {pw.scale_a} m ↔ {pw.scale_b} m
                  </span>
                  <span className="font-sans text-panel font-extrabold tracking-[-0.02em] text-tidal-deep smr-tabular">
                    {formatPercentId(pw.agreement_pct, 2)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-ocean/10">
                  <div
                    className="h-full rounded-full bg-tidal"
                    style={{ width: `${pw.agreement_pct}%` }}
                  />
                </div>
                <div className="text-[12px] text-ink-secondary">
                  Sama: <span className="font-mono">{formatAreaHa(pw.agreement_ha)}</span> · Berubah:{" "}
                  <span className="font-mono">{formatAreaHa(pw.changed_ha)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-lg border border-ocean/[0.12] bg-white p-5 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="text-panel font-bold text-ink">
              Pembengkakan Jejak Lahan &amp; Dukungan Data ({protocol})
            </h3>
            <Button variant="primary" size="sm" asChild>
              <Link href={`/peta?scale=150&protocol=${protocolQuery}&overlay=1`}>
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Peta Overlay Atom 150 m</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <p className="text-support text-ink-secondary">
            Perubahan jumlah kotak berdata cukup serta total luas unit yang ditandai untuk pemeriksaan lahan saat ukuran grid diubah pada protokol{" "}
            <span className="font-mono font-semibold">{protocol}</span>.
          </p>
          <div
            tabIndex={0}
            role="region"
            aria-label="Tabel dukungan data dan jejak luas unit aset lintas skala"
            className="overflow-x-auto rounded-md border border-ocean/10 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
          >
            <table className="w-full min-w-[460px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-ocean/15 bg-cloud text-[12px] font-semibold text-ink">
                  <th className="px-3 py-2">Skala</th>
                  <th className="px-3 py-2 text-right">Cukup Data</th>
                  <th className="px-3 py-2 text-right">Unit Lahan</th>
                  <th className="px-3 py-2 text-right">Jejak Unit (ha)</th>
                </tr>
              </thead>
              <tbody>
                {SCALES.map((sc) => {
                  const sup = supportByScale.get(sc);
                  const fp = footprintByScale.get(sc);
                  return (
                    <tr key={sc} className="border-b border-ocean/10 last:border-none">
                      <td className="px-3 py-2 font-mono font-semibold text-ink">
                        {sc} m <span className="text-caption font-normal text-ink-muted">(min {sup?.min_pixels} px)</span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono smr-tabular">
                        {formatNumberId(sup?.adequate_units ?? 0)} / {formatNumberId(sup?.total_units ?? 0)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-[#732424] smr-tabular">
                        {formatNumberId(fp?.flagged_units ?? 0)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono smr-tabular">
                        {formatAreaHa(fp?.flagged_unit_area_ha ?? 0)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
