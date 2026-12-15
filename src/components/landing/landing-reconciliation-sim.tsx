"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Play, RotateCcw, ShieldAlert } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { MAP_CATEGORY_LABELS_ID } from "@/lib/geo/map-labels";
import { SCREENING_CATEGORIES, type ScreeningCategory } from "@/lib/schemas";
import { cn } from "@/lib/utils";

interface SimUnitPreset {
  id: string;
  desa: string;
  shortTitle: string;
  areaLabel: string;
  gmwLabel: string;
  gmwCategory: ScreeningCategory;
  cgmdLabel: string;
  cgmdCategory: ScreeningCategory;
  assetLabel: string;
  hasAssets: boolean;
  smrCategory: ScreeningCategory;
  plainReason: string;
  fieldAction: string;
}

// Verified directly against research-snapshot-2026-11-27-r2 (300m/absolute.geojson)
const SIM_UNIT_PRESETS: readonly SimUnitPreset[] = [
  {
    id: "TB_300_980_33197",
    desa: "Tanjung Bunga",
    shortTitle: "Tanjung Bunga · Kebun & Sinyal Berbeda",
    areaLabel: "9,00 ha",
    gmwLabel: "GMW 2023 menandai potensi lahan & mangrove (0,09 ha)",
    gmwCategory: "ASSET_REVIEW",
    cgmdLabel: "CGMD 2023 tidak mendeteksi tutupan mangrove (0,00 ha)",
    cgmdCategory: "WEAK_REVIEW",
    assetLabel: "Poligon perkebunan RBI terpetakan 8,97 ha di dalam petak",
    hasAssets: true,
    smrCategory: "ASSET_REVIEW",
    plainReason:
      "Jika hanya memakai satu peta mangrove, tumpang tindih lahan warga terlewat atau salah prioritas. SMR menempatkannya di antrian pemeriksaan lahan produktif sebelum rencana apa pun dibuat.",
    fieldAction: "Cek batas kebun aktif & konfirmasi dengan warga/desa terlebih dahulu.",
  },
  {
    id: "KK_300_967_33160",
    desa: "Kuala Karang",
    shortTitle: "Kuala Karang · Kandidat Habitat Konsensus",
    areaLabel: "7,45 ha",
    gmwLabel: "GMW 2023 mendeteksi tutupan mangrove 7,47 ha",
    gmwCategory: "HABITAT_REVIEW",
    cgmdLabel: "CGMD 2023 juga mendeteksi 7,47 ha (selaras penuh)",
    cgmdCategory: "HABITAT_REVIEW",
    assetLabel: "Tidak ada poligon sawah, tambak, atau kebun BIG/RBI",
    hasAssets: false,
    smrCategory: "HABITAT_REVIEW",
    plainReason:
      "Kedua model sepakat kuat dan tidak beririsan dengan aset terpetakan. Petak diprioritaskan untuk verifikasi kondisi ekologi mangrove di lapangan, bukan langsung dianggap izin tanam.",
    fieldAction: "Cek tutupan kanopi, pasang surut, dan akses tapak di lapangan.",
  },
  {
    id: "TB_300_961_33201",
    desa: "Tanjung Bunga",
    shortTitle: "Tanjung Bunga · Beda Antarmodel",
    areaLabel: "7,76 ha",
    gmwLabel: "GMW 2023 hanya membaca sedikit sinyal (0,36 ha)",
    gmwCategory: "WEAK_REVIEW",
    cgmdLabel: "CGMD 2023 membaca lebih luas (1,98 ha)",
    cgmdCategory: "HABITAT_REVIEW",
    assetLabel: "Tidak beririsan dengan aset terpetakan BIG/RBI",
    hasAssets: false,
    smrCategory: "WEAK_REVIEW",
    plainReason:
      "Kedua peta global berbeda 2,16 ha di petak yang sama. Alih-alih memilih salah satu secara sepihak, SMR menandainya sebagai bukti belum meyakinkan agar dicek ulang lewat citra.",
    fieldAction: "Tinjau komposit Sentinel-2 2025 dan 2026 sebelum survei.",
  },
];

export function LandingReconciliationSim() {
  const prefersReducedMotion = useReducedMotion();
  const [selectedIdx, setSelectedIdx] = React.useState(0);
  const [layersEnabled, setLayersEnabled] = React.useState<{
    gmw: boolean;
    cgmd: boolean;
    assets: boolean;
  }>({
    gmw: true,
    cgmd: true,
    assets: true,
  });
  const [simPlaying, setSimPlaying] = React.useState(false);

  const preset = SIM_UNIT_PRESETS[selectedIdx] ?? SIM_UNIT_PRESETS[0]!;

  // Compute simulated outcome honestly based on which evidence layers are switched ON
  const simulatedCategory: ScreeningCategory = React.useMemo(() => {
    if (!layersEnabled.gmw && !layersEnabled.cgmd && !layersEnabled.assets) {
      return "NO_SIGNAL";
    }
    if (layersEnabled.gmw && layersEnabled.cgmd && layersEnabled.assets) {
      return preset.smrCategory;
    }
    if (layersEnabled.assets && preset.hasAssets) {
      return "ASSET_REVIEW";
    }
    if (layersEnabled.gmw && !layersEnabled.cgmd) {
      return preset.gmwCategory === "ASSET_REVIEW" && !layersEnabled.assets
        ? "WEAK_REVIEW"
        : preset.gmwCategory;
    }
    if (!layersEnabled.gmw && layersEnabled.cgmd) {
      return preset.cgmdCategory === "ASSET_REVIEW" && !layersEnabled.assets
        ? "HABITAT_REVIEW"
        : preset.cgmdCategory;
    }
    if (layersEnabled.gmw && layersEnabled.cgmd && !layersEnabled.assets) {
      return preset.hasAssets ? "WEAK_REVIEW" : preset.smrCategory;
    }
    return "WEAK_REVIEW";
  }, [layersEnabled, preset]);

  const outcomeMeta = SCREENING_CATEGORIES[simulatedCategory];
  const outcomeHuman = MAP_CATEGORY_LABELS_ID[simulatedCategory];

  const handleReplaySimulation = () => {
    setSimPlaying(true);
    setLayersEnabled({ gmw: false, cgmd: false, assets: false });
    window.setTimeout(() => {
      setLayersEnabled({ gmw: true, cgmd: false, assets: false });
    }, 350);
    window.setTimeout(() => {
      setLayersEnabled({ gmw: true, cgmd: true, assets: false });
    }, 850);
    window.setTimeout(() => {
      setLayersEnabled({ gmw: true, cgmd: true, assets: true });
      setSimPlaying(false);
    }, 1350);
  };

  return (
    <section
      id="simulasi"
      aria-label="Simulasi interaktif penggabungan bukti per petak"
      className="border-y border-ocean/10 bg-[#ECE4D3]/45 py-14 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1440px] px-3.5 sm:px-6">
        <div className="max-w-2xl space-y-2.5">
          <span className="smr-eyebrow">
            Simulasi singkat
          </span>
          <h2 className="text-page text-ink">
            Lihat bagaimana setiap bukti mengubah urutan periksa.
          </h2>
          <p className="text-body text-ink-secondary">
            Pilih satu lokasi nyata di Teluk Pakedai, lalu nyalakan atau matikan lapisan bukti untuk melihat mengapa skrining gabungan SMR berbeda dari satu peta saja.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left: Tactile Field Checklist Device Card */}
          <div className="smr-card-warm p-4 sm:p-6 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ocean/10 pb-3.5">
              <div>
                <div className="text-caption font-medium text-ink-muted">
                  1. Pilih petak contoh (skala 300 m)
                </div>
                <div className="mt-0.5 text-support font-semibold text-ink">
                  <span className="font-mono text-ink">{preset.id}</span> ·{" "}
                  <span className="font-sans text-ink-secondary">{preset.areaLabel}</span>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={simPlaying}
                onClick={handleReplaySimulation}
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{simPlaying ? "Menjalankan..." : "Simulasikan"}</span>
              </Button>
            </div>

            {/* 3 Real Unit Preset Buttons */}
            <div
              role="radiogroup"
              aria-label="Pilih lokasi contoh simulasi"
              className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3"
            >
              {SIM_UNIT_PRESETS.map((item, idx) => {
                const active = idx === selectedIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setSelectedIdx(idx);
                      setLayersEnabled({ gmw: true, cgmd: true, assets: true });
                    }}
                    className={cn(
                      "flex min-h-[54px] cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 text-left transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                      active
                        ? "border-ocean bg-[image:var(--g-estuary)] text-white shadow-sm"
                        : "border-ocean/12 bg-[#F7F3EA] text-ink hover:border-tidal/40"
                    )}
                  >
                    <span className="font-sans text-caption font-medium opacity-80">
                      {item.desa}
                    </span>
                    <span className="mt-0.5 text-support font-semibold leading-snug">
                      {item.shortTitle.replace(`${item.desa} · `, "")}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 3 Evidence Toggle Switches */}
            <div className="mt-5 space-y-2.5">
              <div className="flex items-center justify-between text-support font-medium text-ink-muted">
                <span>2. Nyalakan lapisan bukti di petak ini</span>
                <button
                  type="button"
                  onClick={() => setLayersEnabled({ gmw: true, cgmd: true, assets: true })}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full px-2.5 text-caption font-semibold text-tidal-deep hover:bg-ocean/5"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Semua aktif</span>
                </button>
              </div>

              {(
                [
                  {
                    key: "gmw" as const,
                    num: "Bukti A",
                    title: "Peta Mangrove GMW 2023 (+ GMW 2025)",
                    desc: preset.gmwLabel,
                  },
                  {
                    key: "cgmd" as const,
                    num: "Bukti B",
                    title: "Peta Mangrove Pembanding CGMD 2023",
                    desc: preset.cgmdLabel,
                  },
                  {
                    key: "assets" as const,
                    num: "Bukti C",
                    title: "Peta Lahan Produktif BIG / RBI",
                    desc: preset.assetLabel,
                  },
                ] as const
              ).map((layer) => {
                const on = layersEnabled[layer.key];
                return (
                  <button
                    key={layer.key}
                    type="button"
                    role="switch"
                    aria-checked={on}
                    onClick={() =>
                      setLayersEnabled((prev) => ({
                        ...prev,
                        [layer.key]: !prev[layer.key],
                      }))
                    }
                    className={cn(
                      "flex min-h-[58px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                      on
                        ? "border-tidal/45 bg-white shadow-xs"
                        : "border-ocean/10 bg-[#F3EDE0]/70 opacity-75 hover:opacity-100"
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#ECE4D3] px-2.5 py-0.5 font-sans text-caption font-semibold text-ink">
                          {layer.num}
                        </span>
                        <span className="text-ui font-semibold text-ink">
                          {layer.title}
                        </span>
                      </div>
                      <p className="mt-1 text-support font-normal leading-snug text-ink-secondary">
                        {layer.desc}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors",
                        on
                          ? "border-tidal bg-tidal text-white"
                          : "border-ocean/20 bg-white text-transparent"
                      )}
                    >
                      <Check className="h-4 w-4" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Animated Live Screening Decision Board */}
          <div className="smr-card-warm p-5 sm:p-6 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ocean/10 pb-3.5">
              <span className="text-support font-medium text-ink-muted">
                Hasil Urutan Pemeriksaan pada Petak Ini
              </span>
              <EvidenceStatus
                tone="hold"
                label="Tunda intervensi · Cek lapangan dulu"
              />
            </div>

            <motion.div
              key={`${preset.id}-${simulatedCategory}`}
              initial={prefersReducedMotion ? false : { opacity: 0.7, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className="mt-4 rounded-2xl border p-4 sm:p-5"
              style={{
                backgroundColor: outcomeMeta.surfaceHex,
                borderColor: outcomeMeta.borderHex ?? "rgba(16,47,58,0.16)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 rounded-[4px]"
                    style={{
                      backgroundColor: outcomeMeta.swatchHex,
                      border: outcomeMeta.borderHex
                        ? `1px solid ${outcomeMeta.borderHex}`
                        : "1px solid rgba(16,47,58,0.22)",
                    }}
                  />
                  <span
                    className="font-sans text-[21px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[24px]"
                    style={{ color: outcomeMeta.inkHex }}
                  >
                    {outcomeHuman.label}
                  </span>
                </div>
                <span className="font-mono text-caption font-medium text-ink-muted">
                  {layersEnabled.gmw && layersEnabled.cgmd && layersEnabled.assets
                    ? "Semua 3 bukti aktif"
                    : "Simulasi parsial"}
                </span>
              </div>

              <p className="mt-2.5 text-body text-ink-secondary">
                {layersEnabled.gmw && layersEnabled.cgmd && layersEnabled.assets
                  ? preset.plainReason
                  : !layersEnabled.assets && preset.hasAssets
                    ? "Lapisan lahan produktif dimatikan: tanpa pengecekan peta BIG/RBI, petak kebun ini berisiko tidak terdeteksi tumpang tindihnya."
                    : "Dengan hanya sebagian lapisan aktif, perbedaan antarmodel tidak terbaca utuh sehingga ketidakpastian belum terlihat lengkap."}
              </p>

              <div className="mt-3.5 rounded-xl bg-white/80 px-3.5 py-2.5 text-support text-ink-secondary">
                <strong className="font-semibold text-ink">Langkah lapangan berikutnya:</strong>{" "}
                {preset.fieldAction}
              </div>
            </motion.div>

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#C99A43]/40 bg-[#FCF7EC] px-4 py-3 text-support leading-snug text-[#5C400D]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8F6414]" aria-hidden="true" />
              <p>
                Simulasi ini menampilkan catatan riil dari paket data kajian. Kategori skrining membantu urutan cek lapangan dan <strong>bukan</strong> izin perubahan fungsi lahan.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-support text-ink-muted">
                Desa <strong className="font-semibold text-ink">{preset.desa}</strong> · ID{" "}
                <span className="font-mono font-medium text-ink">{preset.id}</span>
              </div>
              <Button variant="primary" size="md" asChild className="w-full sm:w-auto">
                <Link href={`/peta?unit=${preset.id}&assets=1`}>
                  <span>Buka petak ini di peta</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
