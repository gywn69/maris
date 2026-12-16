import * as React from "react";

/**
 * Genuine methodological pipeline diagram for SMR Teluk Pakedai.
 * Derived strictly from verified Stage 5 / 6B / 6D / 6E / 6F / 6G data flow.
 * Responsive: clean horizontal SVG on tablet/desktop (md+), scannable vertical flow on mobile.
 */
export function MethodologyPipelineSvg() {
  return (
    <section
      aria-label="Diagram Alur Metodologi Skrining SMR"
      className="smr-card-warm p-4 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-ocean/10 pb-3">
        <div>
          <h2 className="text-panel font-bold text-ink">
            Alur Pengolahan Bukti Spasial MARIS
          </h2>
          <p className="text-support text-ink-secondary">
            Menggabungkan empat sumber bukti ke dalam kotak grid 300 m dengan gerbang kualitas dan status tata kelola eksplisit.
          </p>
        </div>
        <span className="font-mono text-[12px] font-semibold text-tidal-deep">
          EPSG:32749 · Baseline 792 unit
        </span>
      </div>

      {/* Desktop/Tablet Clean Architectural SVG Diagram */}
      <div className="hidden overflow-x-auto md:block">
        <svg
          viewBox="0 0 1010 260"
          role="img"
          aria-label="Diagram alur empat tahap SMR: masukan sumber data, penyaringan kecukupan dan konsensus grid 300 m, lima kategori prioritas skrining, serta antrian verifikasi lapangan"
          className="h-auto w-full min-w-[760px]"
        >
          <defs>
            <marker
              id="smr-pipe-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#176B70" />
            </marker>
          </defs>

          {/* Column 1: Inputs */}
          <text x="12" y="18" fontSize="11" fontWeight="700" fill="#176B70">
            1. SUMBER BUKTI TERPISAH
          </text>

          <rect x="12" y="30" width="215" height="46" rx="6" fill="#F4F7F6" stroke="#102F3A" strokeOpacity="0.2" />
          <text x="24" y="50" fontSize="12.5" fontWeight="700" fill="#102F3A">
            GMW v4 &amp; CGMD 2023 (30 m)
          </text>
          <text x="24" y="66" fontSize="11" fill="#3A5C66">
            Masker piksel valid bersama
          </text>

          <rect x="12" y="86" width="215" height="46" rx="6" fill="#F4F7F6" stroke="#102F3A" strokeOpacity="0.2" />
          <text x="24" y="106" fontSize="12.5" fontWeight="700" fill="#102F3A">
            Gerbang Temporal GMW 2025
          </text>
          <text x="24" y="122" fontSize="11" fill="#3A5C66">
            Dukungan keberadaan tingkat unit
          </text>

          <rect x="12" y="142" width="215" height="46" rx="6" fill="#F4F7F6" stroke="#102F3A" strokeOpacity="0.2" />
          <text x="24" y="162" fontSize="12.5" fontWeight="700" fill="#102F3A">
            Aset Produktif BIG / RBI
          </text>
          <text x="24" y="178" fontSize="11" fill="#3A5C66">
            LBS sawah, tambak, perkebunan
          </text>

          <rect x="12" y="198" width="215" height="46" rx="6" fill="#F4F7F6" stroke="#102F3A" strokeOpacity="0.2" />
          <text x="24" y="218" fontSize="12.5" fontWeight="700" fill="#102F3A">
            Sentinel-2 &amp; DW 2025/2026
          </text>
          <text x="24" y="234" fontSize="11" fill="#3A5C66">
            Komposit tahunan 10 m &amp; NDVI
          </text>

          {/* Arrows Col 1 -> Col 2 */}
          <line x1="227" y1="53" x2="275" y2="115" stroke="#176B70" strokeWidth="1.5" markerEnd="url(#smr-pipe-arrow)" />
          <line x1="227" y1="109" x2="275" y2="128" stroke="#176B70" strokeWidth="1.5" markerEnd="url(#smr-pipe-arrow)" />
          <line x1="227" y1="165" x2="275" y2="145" stroke="#176B70" strokeWidth="1.5" markerEnd="url(#smr-pipe-arrow)" />
          <line x1="227" y1="221" x2="275" y2="162" stroke="#176B70" strokeWidth="1.5" markerEnd="url(#smr-pipe-arrow)" />

          {/* Column 2: Decision Grid & Gate */}
          <text x="282" y="18" fontSize="11" fontWeight="700" fill="#176B70">
            2. AGREGASI &amp; GERBANG MUTU
          </text>
          <rect x="282" y="48" width="218" height="176" rx="8" fill="#EEF7F4" stroke="#176B70" strokeWidth="1.5" />
          <text x="298" y="76" fontSize="13.5" fontWeight="700" fill="#102F3A">
            Petak Analisis 300 m
          </text>
          <text x="298" y="96" fontSize="11.5" fill="#244854">
            792 unit · 6.181,68 ha daratan
          </text>
          <line x1="298" y1="108" x2="484" y2="108" stroke="#176B70" strokeOpacity="0.2" />
          <text x="298" y="128" fontSize="11.5" fontWeight="600" fill="#102F3A">
            Syarat Kecukupan Data:
          </text>
          <text x="298" y="146" fontSize="11.5" fill="#244854">
            • Minimal 10 piksel 30 m valid
          </text>
          <text x="298" y="164" fontSize="11.5" fill="#244854">
            • Cakupan valid &gt;= 80%
          </text>
          <text x="298" y="186" fontSize="11.5" fontWeight="600" fill="#102F3A">
            Uji Ketahanan Metodologi:
          </text>
          <text x="298" y="204" fontSize="11.5" fill="#244854">
            • 243 skenario &amp; 150/300/600 m
          </text>

          {/* Arrow Col 2 -> Col 3 */}
          <line x1="500" y1="136" x2="538" y2="136" stroke="#176B70" strokeWidth="1.75" markerEnd="url(#smr-pipe-arrow)" />

          {/* Column 3: 5 Screening Categories */}
          <text x="546" y="18" fontSize="11" fontWeight="700" fill="#176B70">
            3. HASIL SKRINING (5 KATEGORI)
          </text>
          <rect x="546" y="34" width="206" height="36" rx="5" fill="#FCF1F1" stroke="#A94343" />
          <text x="558" y="56" fontSize="12" fontWeight="700" fill="#732424">
            Periksa lahan produktif · 28
          </text>

          <rect x="546" y="78" width="206" height="36" rx="5" fill="#EEF7F4" stroke="#2D806C" />
          <text x="558" y="100" fontSize="12" fontWeight="700" fill="#195446">
            Periksa habitat mangrove · 144
          </text>

          <rect x="546" y="122" width="206" height="36" rx="5" fill="#FCF7EC" stroke="#C99A43" />
          <text x="558" y="144" fontSize="12" fontWeight="700" fill="#6E4E12">
            Bukti belum meyakinkan · 260
          </text>

          <rect x="546" y="166" width="206" height="36" rx="5" fill="#F2F4F6" stroke="#858C95" />
          <text x="558" y="188" fontSize="12" fontWeight="600" fill="#3A5C66">
            Data belum cukup · 36
          </text>

          <rect x="546" y="210" width="206" height="36" rx="5" fill="#FFFFFF" stroke="#B6C6C3" />
          <text x="558" y="232" fontSize="12" fontWeight="600" fill="#244854">
            Belum ditemukan indikasi · 324
          </text>

          {/* Arrow Col 3 -> Col 4 */}
          <line x1="752" y1="136" x2="788" y2="136" stroke="#176B70" strokeWidth="1.75" markerEnd="url(#smr-pipe-arrow)" />

          {/* Column 4: Verification & HOLD Governance */}
          <text x="794" y="18" fontSize="11" fontWeight="700" fill="#732424">
            4. VERIFIKASI &amp; TATA KELOLA
          </text>
          <rect x="794" y="48" width="204" height="186" rx="8" fill="#102F3A" />
          <text x="808" y="76" fontSize="13" fontWeight="700" fill="#FFFFFF">
            Antrian Cek Lapangan
          </text>
          <text x="808" y="96" fontSize="11.5" fill="#CFE3DC">
            Prioritas awal tanpa
          </text>
          <text x="808" y="112" fontSize="11.5" fill="#CFE3DC">
            persetujuan intervensi
          </text>
          <line x1="808" y1="126" x2="984" y2="126" stroke="#FFFFFF" strokeOpacity="0.2" />
          <text x="808" y="148" fontSize="11.5" fontWeight="700" fill="#F7DF9C">
            Survei lapangan: terjadwal
          </text>
          <text x="808" y="168" fontSize="11" fontWeight="700" fill="#FCA5A5">
            0 / 792 disetujui intervensi
          </text>
          <text x="808" y="190" fontSize="10.5" fill="#B7D5CB">
            44 rekaman pemeriksaan visual
          </text>
          <text x="808" y="205" fontSize="10.5" fill="#B7D5CB">
            dalam 11 lembar atlas.
          </text>
          <text x="808" y="222" fontSize="10.5" fill="#B7D5CB">
            Simulasi ekonomi sawah
          </text>
        </svg>
      </div>

      {/* Mobile Compact Stacked Pipeline */}
      <ol className="space-y-2.5 md:hidden">
        <li className="rounded-md border border-ocean/15 bg-cloud p-3.5">
          <div className="font-sans text-caption font-semibold text-tidal-deep">1. Sumber bukti</div>
          <div className="mt-0.5 text-ui font-semibold text-ink">
            GMW v4 + CGMD 2023 · Gerbang GMW 2025 · BIG LBS/RBI · Sentinel-2 10 m
          </div>
        </li>
        <li className="rounded-md border border-tidal/30 bg-[#EEF7F4] p-3.5">
          <div className="font-sans text-caption font-semibold text-tidal-deep">2. Grid &amp; gerbang mutu</div>
          <div className="mt-0.5 text-ui font-semibold text-ink">
            Grid 300 m (792 petak) · syarat minimal 10 piksel &amp; cakupan 80%
          </div>
        </li>
        <li className="rounded-md border border-ocean/15 bg-white p-3.5">
          <div className="font-sans text-caption font-semibold text-tidal-deep">3. Lima kategori skrining</div>
          <div className="mt-0.5 text-support text-ink-secondary">
            28 lahan produktif · 144 habitat · 260 bukti lemah · 36 data kurang · 324 belum ditemukan indikasi
          </div>
        </li>
        <li className="rounded-md bg-[#102F3A] p-3.5 text-white">
          <div className="font-sans text-caption font-semibold text-[#F7DF9C]">4. Verifikasi &amp; Tata Kelola</div>
          <div className="mt-0.5 text-support text-[#E3EFEA]">
            44 rekaman pemeriksaan visual dalam 11 lembar atlas. Seluruh 792 petak berada pada tahap pra-intervensi (0/792 disetujui) hingga verifikasi lapangan, hidrologi, dan tenurial tuntas.
          </div>
        </li>
      </ol>
    </section>
  );
}
