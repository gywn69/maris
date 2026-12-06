"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Layers, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { Metric } from "@/components/ui/metric";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { MultiscalePageData, Stage6f3Protocol } from "@/lib/data/analytical";
import { formatAreaHa, formatNumberId, formatPercentId } from "@/lib/formatters";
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
      {/* 1. Headline Golden Multiscale Metrics & Protocol Toggle */}
      <section className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceStatus
                tone="technical_pass"
                label="Stage 6F.3 · Multiskala 150 m / 300 m / 600 m"
              />
              <EvidenceStatus
                tone="hold"
                label="Efek Agregasi Spasial (MAUP) Teramati"
              />
            </div>
            <h2 className="text-section font-bold text-ink">
              Ketangguhan Lintas Skala &amp; Dampak Unit Area (MAUP)
            </h2>
            <p className="max-w-3xl text-body leading-relaxed text-ink-secondary">
              Membandingkan hasil skrining pada tiga resolusi grid ({formatNumberId(data.unitsByScale["150"])} /{" "}
              {formatNumberId(data.unitsByScale["300"])} / {formatNumberId(data.unitsByScale["600"])} unit) menggunakan{" "}
              <strong>perbandingan berbasis luas planar (ha, EPSG:32749)</strong> dan dukungan data cukup bersama lintas skala.
            </p>
          </div>

          <SegmentedControl
            label="Pilih protokol kecukupan piksel Stage 6F.3"
            value={protocol}
            onValueChange={setProtocol}
            options={PROTOCOL_OPTIONS}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <Metric
            label="Jumlah Grid Total (150 / 300 / 600 m)"
            value={`${formatNumberId(data.unitsByScale["150"])} / ${formatNumberId(data.unitsByScale["300"])} / ${formatNumberId(data.unitsByScale["600"])}`}
            unit="unit"
            qualifier="1 sel 600 m (36 ha) mencakup 4 sel 300 m (9 ha) atau 16 sel 150 m (2,25 ha); jumlah sel tidak sebanding langsung."
          />
          <Metric
            label="Unit Perlu Pemeriksaan Aset (Absolut 150/300/600)"
            value={`${formatNumberId(asset150?.flagged_units ?? 47)} / ${formatNumberId(asset300?.flagged_units ?? 28)} / ${formatNumberId(asset600?.flagged_units ?? 20)}`}
            unit="unit"
            qualifier={`Jejak luas terpotong justru membengkak ${formatAreaHa(asset150?.flagged_unit_area_ha ?? 0)} → ${formatAreaHa(asset300?.flagged_unit_area_ha ?? 0)} → ${formatAreaHa(asset600?.flagged_unit_area_ha ?? 0)}.`}
          />
          <Metric
            label={`Luas Cukup Bersama (${protocol === "ABSOLUTE" ? "Absolut" : "Relatif"})`}
            value={formatNumberId(commonSummary.denominator_ha, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
            unit="ha"
            qualifier={`Penyebut bersama ketiga resolusi (${formatNumberId(commonSummary.denominator_ha, { minimumFractionDigits: 6, maximumFractionDigits: 6 })} ha eksak).`}
          />
          <Metric
            label={`Stabilitas 3 Skala SMR23 (${protocol === "ABSOLUTE" ? "Absolut" : "Relatif"})`}
            value={formatPercentId(commonSummary.smr23_stable_pct, 2)}
            unit={`(${formatAreaHa(commonSummary.smr23_stable_ha)})`}
            qualifier={`Sekitar ${formatAreaHa(commonSummary.smr23_changed_ha)} berpindah kategori saat resolusi grid berubah (${formatPercentId(commonSummary.smr23_stable_pct, 6)}).`}
          />
        </div>

        {/* Golden Dual-Protocol Comparison Note + Do Not Claim 300m Optimal */}
        <div
          role="note"
          className="mt-4 flex items-start gap-2.5 rounded-md border border-[#C99A43]/55 bg-[#FCF7EC] px-4 py-3 text-support text-[#5C400D]"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8F6414]" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Mengapa Resolusi Memengaruhi Keputusan (MAUP):</strong> Pada protokol Absolut stabilitas lintas skala{" "}
            <span className="font-mono font-semibold">{formatPercentId(data.absoluteCommonAdequate.smr23_stable_pct, 2)}</span>{" "}
            pada <span className="font-mono">{formatAreaHa(data.absoluteCommonAdequate.denominator_ha)}</span>{" "}
            ({formatAreaHa(data.absoluteCommonAdequate.smr23_stable_ha)} stabil), sedangkan protokol Relatif{" "}
            <span className="font-mono font-semibold">{formatPercentId(data.relativeCommonAdequate.smr23_stable_pct, 2)}</span>{" "}
            pada <span className="font-mono">{formatAreaHa(data.relativeCommonAdequate.denominator_ha)}</span>. Ketika grid diperbesar ke 600 m, luas satu kotak yang terflag ikut menggelembung walaupun total ketidaksepakatan piksel mangrove 30 m tetap{" "}
            <strong>{formatAreaHa(data.totalDisagreementNominalHa)} nominal</strong> ({formatNumberId(data.totalDisagreementPixels30m)} piksel). Hasil ini{" "}
            <strong>tidak mengklaim ukuran 300 m paling optimal secara objektif</strong> karena penentuan skala operasional membutuhkan bukti lapangan serta kriteria biaya-manfaat tersendiri.
          </p>
        </div>
      </section>

      {/* 2. Area-Weighted Cross-Scale Category Distribution & Map Deep Links */}
      <section className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ocean/12 pb-3">
          <div className="space-y-1">
            <h3 className="text-panel font-bold text-ink">
              Distribusi Kategori Berbobot Luas Lintas Resolusi ({MODEL_LABELS_ID[model].label})
            </h3>
            <p className="text-support text-ink-secondary">
              Panjang batang mencerminkan persentase luas hektar (<span className="font-mono">EPSG:32749</span>), bukan persentase jumlah kotak grid.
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

        <div className="mt-4 space-y-4">
          {viewMode === "chart" ? (
            <div className="space-y-4">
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
                  <div key={sc} className="space-y-1.5 rounded-md border border-ocean/10 bg-cloud/40 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-body font-bold text-ink">
                        Grid {sc} m{" "}
                        <span className="text-support font-normal text-ink-secondary">
                          ({formatNumberId(denUnits)} unit · {formatAreaHa(denHa)})
                        </span>
                      </span>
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
                      className="flex h-6 w-full overflow-hidden rounded-sm border border-ocean/18"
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
                            title={`${meta.labelId}: ${formatAreaHa(row.area_ha)} (${formatPercentId(row.area_pct, 2)} luas · ${formatNumberId(row.units)} unit)`}
                          />
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-secondary">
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
                            <span>{meta.shortLabelId}:</span>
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
              className="overflow-x-auto rounded-md border border-ocean/12 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
            >
              <table className="w-full min-w-[680px] border-collapse text-left text-support">
                <caption className="sr-only">
                  Tabel distribusi kategori berbobot luas untuk resolusi 150 m, 300 m, dan 600 m
                </caption>
                <thead>
                  <tr className="border-b border-ocean/14 bg-cloud text-[12px] font-semibold text-ink">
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
                          <td className="px-3 py-2 font-mono font-bold text-ink">{sc} m</td>
                          <td className="px-3 py-2 text-ink">{SCREENING_CATEGORIES[cat].labelId}</td>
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

      {/* 3. Pairwise Agreement, Footprint Aggregation & 150m Atom Overlay Links */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm lg:col-span-6">
          <h3 className="text-panel font-bold text-ink">
            Kesesuaian Berpasangan Antarresolusi ({MODEL_LABELS_ID[model].label})
          </h3>
          <p className="text-support text-ink-secondary">
            Proporsi luas planar yang tetap masuk kategori sama ketika resolusi dipasangkan, plus stabilitas penuh 3 resolusi{stabilityRow ? ` (${formatPercentId(stabilityRow.stable_pct, 2)})` : ""}.
          </p>
          <div className="space-y-2.5">
            {pairwiseAllDesa.map((pw) => (
              <div
                key={`${pw.scale_a}-${pw.scale_b}`}
                className="flex items-center justify-between gap-3 rounded-md border border-ocean/12 bg-cloud/50 px-3.5 py-2.5"
              >
                <div>
                  <div className="font-mono text-body font-bold text-ink">
                    {pw.scale_a} m ↔ {pw.scale_b} m
                  </div>
                  <div className="text-[12px] text-ink-secondary">
                    Sama: <span className="font-mono">{formatAreaHa(pw.agreement_ha)}</span> · Berubah:{" "}
                    <span className="font-mono">{formatAreaHa(pw.changed_ha)}</span>
                  </div>
                </div>
                <div className="font-mono text-panel font-bold text-tidal-deep smr-tabular">
                  {formatPercentId(pw.agreement_pct, 2)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="text-panel font-bold text-ink">
              Efek Pembengkakan Jejak Aset &amp; Dukungan Data ({protocol})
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
            Mengamati perubahan luas kotak terflag aset dan jumlah piksel cukup data saat protokol{" "}
            <span className="font-mono font-semibold">{protocol}</span> diterapkan.
          </p>
          <div
            tabIndex={0}
            role="region"
            aria-label="Tabel dukungan data dan jejak luas unit aset lintas skala"
            className="overflow-x-auto rounded-md border border-ocean/12 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
          >
            <table className="w-full min-w-[460px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-ocean/14 bg-cloud text-[12px] font-semibold text-ink">
                  <th className="px-3 py-2">Skala</th>
                  <th className="px-3 py-2 text-right">Cukup Data</th>
                  <th className="px-3 py-2 text-right">Unit Aset</th>
                  <th className="px-3 py-2 text-right">Jejak Unit Aset (ha)</th>
                </tr>
              </thead>
              <tbody>
                {SCALES.map((sc) => {
                  const sup = supportByScale.get(sc);
                  const fp = footprintByScale.get(sc);
                  return (
                    <tr key={sc} className="border-b border-ocean/10 last:border-none">
                      <td className="px-3 py-2 font-mono font-bold text-ink">
                        {sc} m <span className="text-[11px] font-normal text-ink-secondary">(min {sup?.min_pixels} px)</span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono smr-tabular">
                        {formatNumberId(sup?.adequate_units ?? 0)} / {formatNumberId(sup?.total_units ?? 0)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-[#732424] smr-tabular">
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
