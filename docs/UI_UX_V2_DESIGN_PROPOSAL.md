# SMR UI/UX V2 — Design Proposal, Audit & Repository Adoption Plan

> **Branch**: `feat/ui-ux-v2` (branched from preserved checkpoint `2a4ad65` on `main`)  
> **Status**: Design Proposal Ready for Owner Review — **Implementation NOT Started**  
> **Release & Scientific Gate**: Portable local release (`dist/SMR-GEOSAC2027-v1.0.0-rc.1-local/`) untouched; `792/792 NOT_AUTHORIZED`; independent validation **HOLD**; public deployment remains **HOLD**.

---

## 1. Prioritized UX Audit (Impeccable + UI UX Pro Max + Vercel WIG)

> **Audit Method Provenance**: `Single-context design & code review` (assessed verified Phase 7.1 & Audit-Final screenshots under `review-screenshots/` alongside source components; Impeccable external CLI binary `scripts/impeccable` and live overlay server were not executed in this design-only phase per project security/scope rules).

### 1.1 Impeccable Design Health & Technical Audit Scores

**Nielsen Heuristics (Workspace `/peta` + Analytical Routes — Mode: Operate / Read):**

| # | Heuristic | Score | Primary Friction & Next Point |
|---|-----------|:-----:|-------------------------------|
| 1 | Visibility of System Status | 2/4 | Loading initializes legend counts to `0` (`peta-workspace.tsx:418-452`); dual `HOLD`/`NOT_AUTHORIZED` badges create alarm fatigue. Fix F4 -> 3 |
| 2 | Match System / Real World | 1/4 | Internal codes (`Stage 6E/6F.1/6G`, `Absolut`, `IoU`, `A*f*Y*P*H`, `NOT_AUTHORIZED`) dominate primary headlines and controls. Fix F5 -> 3 |
| 3 | User Control and Freedom | 3/4 | URL sync, reset, and tour skip work well; right inspector opens empty by default and mobile sheet lacks drag snap points (`sheet.tsx:28-49`). Fix F2, F3 -> 4 |
| 4 | Consistency and Standards | 2/4 | Duplicate `Panduan Interaktif` (navbar) and `Panduan` (map toolbar); glass blur applied to non-map/drawer surfaces. Fix F6, F8 -> 3 |
| 5 | Error Prevention | 3/4 | Explicit scale-change unit remap notice and `k = 0` null guard are strong; `Protokol Absolut/Relatif` lacks plain guidance on primary bar. Fix F5 -> 4 |
| 6 | Recognition Rather Than Recall | 2/4 | `STAGE 6B/6E/6F/6G` and unit IDs force domain recall; clipped map island floats in mint void without towns, rivers, or coastline context. Fix F1, F5 -> 3 |
| 7 | Flexibility and Efficiency | 3/4 | Good search autocomplete and CSV export; Compare + Left Rail + Right Inspector compete for horizontal space at `1280px` and `1440px`. Fix F2 -> 4 |
| 8 | Aesthetic and Minimalist Design | 2/4 | ~60% of `/peta` obscured on load; 3-pill eyebrow stacks above H1s; identical KPI card grids across `/ringkasan`, `/analisis`, `/ekonomi`. Fix F2, F6 -> 3 |
| 9 | Error Recovery | 3/4 | Strong `ErrorState`, `EmptyState`, and `NoWebglFallback`; relies on neutral loading skeletons without shielding zero-initialized metrics. Fix F4 -> 4 |
| 10 | Help and Documentation | 3/4 | Action-driven 5-step tour and `/tentang` 9-matrix are thorough, but onboarding competes with crowded chrome on first paint. Fix F2, F8 -> 4 |
| **Total** | | **24/40** | **Acceptable — High Functional Integrity, Significant Spatial & Copy Clutter** |

**Technical Audit Snapshot (5 Dimensions):**
1. **Accessibility (3/4)**: Self-hosted fonts, `44px` focus rings, non-color legend glyphs, and `NoWebglFallback` are solid; gaps remain in mobile bottom-left `ScaleControl` vs attribution overlap, `sheet.tsx` lacking keyboard snap controls, and `<12px` mono sub-pills (`verifikasi-view.tsx:117`).
2. **Performance (3/4)**: Offline worker (`556 KB`), lazy MapLibre dynamic import, and cached GeoJSON are solid; adding regional `.pmtiles` must stay <= 12 MB with zero network block offline.
3. **Theming (3/4)**: Tokens in `src/styles/tokens.css` are clean; glassmorphism is over-applied (`GlassSurface` used on landing hero coachmark and drawer sheets, violating Impeccable/Anti-Slop dose cap).
4. **Responsive Design (2/4)**: `390x844` stacks 4 top control rows (`top: 232px` padding in `smr-map-canvas.tsx:174`), wraps attribution over `ScaleControl`, and uses a static modal dialog instead of a snap bottom sheet.
5. **Implementation Integrity (3/4)**: Data integrity is exemplary (`0` fabricated metrics); minor Anti-Slop R-02 violation (`—` em dash in `ekonomi-view.tsx:94,129`) and `0`-count loading bleed.

### 1.2 Design Specificity Verdict
The underlying domain logic and coastal palette (`#102F3A`, `#176B70`, `#58A68C`) are authentic, **but the visual composition reads like an engineering dashboard template wrapped around a floating polygon**. On `/peta`, the two pilot villages sit isolated inside a blank `#D4E6E2` background (`createOfflineMapStyle()`), squeezed between two permanently open sidebars. On `/ringkasan`, `/analisis`, `/ekonomi`, and `/verifikasi`, repeated rounded white KPI cards and `Stage` eyebrow pills flatten hierarchy into generic SaaS metrics.

### 1.3 Prioritized Findings (P0 / P1 / P2)

| ID | Sev | Location (File & Screenshot) | What Is Wrong | User Impact | V2 Fix |
|----|:---:|------------------------------|---------------|-------------|--------|
| **F1** | **P0** | `src/lib/geo/map-style.ts:36-51`, `phase7_1_peta_1440x900.png`, `phase7_1_peta_390x844.png` | Map renders only a flat `#D4E6E2` background (`sources: {}`). | Users cannot orient Kuala Karang / Tanjung Bunga relative to Pontianak, Sungai Kapuas Kecil, coastline, or neighboring islands. | 3-tier Coastal Light basemap (OpenFreeMap online -> regional `.pmtiles` offline -> Kalbar GeoJSON emergency fallback) with soft outside-pilot dimming. |
| **F2** | **P0** | `src/components/map/peta-workspace.tsx:188-189,1584-1612`, `phase7_1_peta_1440x900.png` | `leftOpen` and `rightOpen` both default `true` even with `selectedUnitId === null`. Stacked with navbar + toolbar + compare bar, ~60% of the viewport is occluded. | Map-first spatial exploration is cramped; empty inspector (`Pilih Lokasi pada Peta`) wastes 33% of desktop width. | **On-demand Right Inspector** (`rightOpen` closed until unit selected); collapsible `300px` Left Rail; compact `56px` navbar + unified control bar (`>= 80%` open map). |
| **F3** | **P0** | `src/components/map/peta-workspace.tsx:1468-1534`, `src/components/ui/sheet.tsx:28-49`, `phase7_1_peta_390x844.png` | Mobile stacks 4 control rows (`top: 232px` inset), places a fake non-draggable handle bar in `SheetContent`, and 3-line attribution collides with `ScaleControl`. | Mobile users see < 55% usable map, cannot peek at inspector while panning map, and face cluttered top chrome. | Single `52px` floating mobile search/filter pill + `react-modal-sheet` v5 non-modal 3-snap sheet (`[0.13, 0.48, 0.90]`) + keyboard snap buttons + compact attribution chip. |
| **F4** | **P0** | `src/components/map/peta-workspace.tsx:418-452`, `src/components/map/layer-legend-panel.tsx:150-174` | `derivedStats` initializes `counts` and `villageUnitCount` to `0` while `unitsLoading === true`, rendering `0` in legend rows and `0 unit · 0,00 ha` before GeoJSON arrives. | Violates scientific honesty and Anti-Slop R-27: looks like zero screening units exist on slow devices or throttled loads. | Pass `loading={unitsLoading}` to `LayerLegendPanel`; render neutral `Memuat…` / skeleton bars (`--`) and suppress totals until GeoJSON resolves. |
| **F5** | **P1** | `ringkasan-view.tsx:96-98`, `analisis-view.tsx:130+`, `ekonomi-view.tsx:72-129`, `verifikasi-view.tsx`, `audit_03_peta_tb_unit.png` | Primary titles and badges expose internal research codes (`Stage 6E`, `Stage 6F.1`, `Stage 6G`, `NOT_AUTHORIZED`, `Absolut/Relatif`, `A*f*Y*P*H`, `IoU 2023`). Also literal `—` in `ekonomi-view.tsx:94,129`. | Non-GIS village planners and judges face a jargon wall before grasping the core decision. | Human-first Indonesian defaults everywhere on Layer 1; move `Stage`, `EPSG`, `IoU`, `PASS/HOLD/NOT_AUTHORIZED` into Layer 3 collapsible `Data teknis & asal data`; remove all `—`. |
| **F6** | **P1** | `ringkasan-view.tsx:95-130`, `phase7_1_ringkasan_1440x900.png`, `phase7_1_ekonomi_after_1440x900.png`, `phase7_1_verifikasi_1440x900.png` | 2–3 eyebrow pill badges stacked above every `<h1>`, uniform 3–5 card grids, and `GlassSurface` used outside the map canvas. | Creates visual monotony ("card & pill soup"), weakens hierarchy, and violates Impeccable/Anti-Slop glass dose cap (R-10). | Max 1 subtle status indicator per header; replace KPI card rows with hairline-divided typographic metric strips; reserve glass exclusively for map overlays. |
| **F7** | **P1** | `landing-experience.tsx:187-288`, `phase7_1_landing_1440x900.png`, `phase7_1_landing_390x844.png` | Sentinel-2 cutout floats on flat `#102F3A` void with radial glow, 2 eyebrow pills above H1, overlapping white card, and twin uniform cards in Scene 2. | Hero lacks coastal geography context; cutout feels pasted rather than anchored in Teluk Pakedai; card overlap covers bottom edge on mobile. | Anchor hero cutout inside a subtle muted Teluk Pakedai coastline silhouette/grid backdrop; drop eyebrow pills to 1 crisp text kicker; move caption cleanly below/beside visual; vary Scene 2–4 rhythm. |
| **F8** | **P2** | `floating-navbar.tsx:92-120`, `peta-workspace.tsx:1233-1243`, `verifikasi-view.tsx:117` | `Panduan Interaktif` appears in both top navbar and `/peta` toolbar; `Kontras Padat` crowds primary nav; sub-badges use `11px` mono. | Redundant CTAs waste header width and cause earlier breakpoint wrapping. | Move `Kontras Padat` + `Bantuan` into a single compact `Tampilan & Bantuan` menu; keep `Panduan` contextual on `/peta` (and `/`); raise smallest UI labels to `>= 12px`. |

### 1.4 Persona Red Flags (From `PRODUCT.md` & `critique-rubric.md`)
- **Pak Budi (Village / Dinas Planner — "Jordan" First-Timer)**: Opens `/peta` and sees `Absolut / Relatif`, `SMR (Gabungan Bukti)`, and `Stage 6E` before seeing what the red squares mean for Kuala Karang. Cannot orient where the two villages sit relative to Kubu Raya rivers without a real basemap.
- **Sari (Field Verification Team — "Casey" Mobile User)**: Opens `/peta` on a `390px` phone; 4 rows of controls push the map down, attribution overlaps the scale bar, and opening unit details blocks the entire map in a non-peekable modal dialog.
- **Dr. Rina (Researcher / GEOSAC Jury — "Alex" & "Sam" Accessibility)**: Wants fast keyboard access to `TB_300_980_33197`, sensitivity `S118`, and exact `EPSG:32749` provenance. Currently suffers horizontal crowding when Compare mode + both sidebars are open simultaneously.

---

## 2. Human-First Indonesian Terminology Dictionary

> **Rules**: Zero em dashes (`—`) in Indonesian UI text. All API keys, CSV headers, `EPSG:32749` figures, `HOLD` / `NOT_AUTHORIZED` states, and `GMW 2025` temporal support caveats remain exact and verifiable inside Layer 3 disclosure.

| Current UI Label / Code | V2 Plain Indonesian Default (Layer 1–2) | Technical Disclosure Copy (Layer 3 Accordion) | Preserved Contract / Source Field |
|---|---|---|---|
| `Stage 6E` / `QC Teknis Stage 6E: PASS` | `Aturan skrining dasar (terverifikasi teknis)` | `Aturan skrining 6E-v0.1-screening · QC teknis: PASS` | `rule_version: 6E-v0.1-screening` |
| `Stage 6F.1` / `Perbandingan Model Stage 6F.1` | `Perbandingan tiga sumber peta mangrove` | `Evaluasi perbandingan model antarproduk (Stage 6F.1 · penyebut 756 unit)` | `benchmark_300m` / `adequateComparisons756` |
| `Stage 6F.2` / `Sensitivitas 243 Skenario` | `Uji ketahanan aturan (243 variasi ambang)` | `Analisis sensitivitas ambang 243 kombinasi parameter (Stage 6F.2 · 81 efektif)` | `scenario_summary.csv` (`S001`–`S243`) |
| `Stage 6F.3` / `Ketangguhan Multiskala & MAUP` | `Pengaruh ukuran petak (150 m, 300 m, 600 m)` | `Uji efek perubahan skala grid / MAUP lintas 150 m, 300 m, dan 600 m (Stage 6F.3)` | `SMR6F3_Multiscale.gpkg` |
| `Stage 6G` / `Nilai Bruto Bersyarat (A * f * Y * P * H)` | `Gambaran nilai panen padi bersyarat` | `Rumus proksi bruto setara penggilingan: A × f × 2.894 kg/ha × Rp7.831/kg × 1 panen (Stage 6G)` | `baseline_parameters_frozen.csv` |
| `Otorisasi Intervensi: NOT_AUTHORIZED` | `Belum ada izin tindakan lapangan` | `Status otorisasi intervensi: Belum diizinkan (NOT_AUTHORIZED · 792/792 unit)` | `NOT_AUTHORIZED` (`792/792`) |
| `Validasi Independen: HOLD` | `Menunggu pemeriksaan lapangan (tunda tindakan)` | `Validasi ekologi, hidrologi, tenurial, dan ekonomi lokal berstatus tunda (HOLD)` | `HOLD` |
| `P1 · Periksa tumpang tindih aset & perbedaan sumber` | `Prioritas 1: Lahan warga bertemu beda data mangrove` | `P1 (aset + ketidaksepakatan sumber 2023) · 27 unit` | `P1_ASSET_DISAGREEMENT` |
| `P1B` | `Prioritas 1B: Lahan warga bertemu kesepakatan mangrove` | `P1B (aset + kesepakatan kedua sumber 2023) · 1 unit` | `P1B_ASSET_CONSENSUS` |
| `P2` / `Bukti belum kuat atau berbeda` | `Bukti belum kuat atau kedua peta berbeda` | `P2 konflik/sinyal lemah (260 unit) · P2 data kurang (36 unit)` | `WEAK_REVIEW` / `INSUFFICIENT` |
| `P3` / `Perlu pemeriksaan habitat` | `Prioritas pemeriksaan kondisi mangrove` | `P3 kesepakatan mangrove 2023 + sinyal GMW 2025 tanpa aset terpetakan (144 unit)` | `HABITAT_REVIEW` |
| `P4` / `Tidak ada indikasi dalam skrining` | `Belum ada temuan dalam skrining (tetap cek bila perlu)` | `P4 tanpa sinyal mangrove 2023, GMW 2025, maupun tambak terpetakan (324 unit). Tidak ada indikasi bukan berarti aman.` | `NO_SIGNAL` |
| `Absolut` / `Relatif` (Protokol) | `Batas piksel tetap (Absolut)` / `Batas persentase petak (Relatif)` | `Protokol absolut (min. 10 piksel 30 m) vs relatif (min. 3/10/40 piksel sesuai skala)` | `protocol=absolute|relative` |
| `Gerbang kecukupan data: MEMENUHI (PASS)` | `Jumlah data di petak ini mencukupi` | `Gerbang kecukupan data: Memenuhi (minimal 10 pusat piksel valid 30 m & cakupan 80%)` | `adequate: true` |
| `Luas unit terpotong` vs `Luas raster nominal` | `Luas petak daratan` vs `Luas tumpang tindih piksel` | `Luas poligon unit terpotong batas desa (EPSG:32749) vs luas piksel raster 30 m nominal` | `area_ha` vs `nominal_ha` |
| `Rasio irisan/gabungan (IoU 2023)` | `Tingkat kesamaan dua peta (0–100%)` | `Rasio irisan terhadap gabungan (IoU) antara GMW 2023 dan CGMD 2023 pada masker bersama` | `iou_2023` |
| `Penyebut` | `Total petak yang dibandingkan` | `Penyebut perhitungan proporsi (756 unit data cukup bersama atau 792 seluruh wilayah)` | `denominator` |
| `LBS terpetakan (BIG)` | `Peta rujukan sawah baku (belum tentu digarap)` | `Lahan Baku Sawah (LBS) rujukan BIG (231,22 ha di Tanjung Bunga; status garapan aktual belum diketahui)` | `lbs_big` |
| `Nilai Bersih Minimum per Temuan (k = 0 -> null)` | `Nilai balik modal pemeriksaan: Belum terhitung jika belum ada temuan` | `Titik impas (unit_tambahan × biaya) / k; saat k = 0 hasil dibiarkan null (tidak didefinisikan, jangan dibagi nol)` | `k = 0 -> null` |
| `Model GMW 2023` / `Model CGMD 2023` / `SMR` | `Peta rujukan GMW 2023` / `Peta rujukan CGMD 2023` / `Gabungan bukti SMR` | `Model GMW 2023, Model CGMD 2023, dan SMR gabungan bukti memakai gerbang dukungan tahun GMW 2025 yang sama; bukan bukti akurasi lapangan` | `GMW23` / `CGMD23` / `SMR23` |
| `TB_300_980_33197` | `Petak contoh Tanjung Bunga (9,00 ha)` | `ID Unit kanonik: TB_300_980_33197 · Titik tengah WGS84 · Induk 600 m` | `unit_id` |

---

## 3. Revised Information Architecture (IA)

All 7 existing routes and URL state contracts (`scale`, `protocol`, `desa`, `model`, `category`, `unit`, `compare`, `scenario`, `tour`) remain intact. V2 removes visual duplication and enforces **one primary user question per screen** + **3-layer progressive disclosure**.

### 3.1 Top Navigation Consolidation (`FloatingNavbar`)
- **Brand Mark**: `Logo_SMR.png` + `SMR` / `Teluk Pakedai · Pesisir` (`href="/"`).
- **Primary Links (6 items, concise labels)**: `Ringkasan`, `Peta Interaktif`, `Analisis Spasial`, `Potensi Ekonomi`, `Prioritas Verifikasi`, `Tentang SMR`.
- **Utility Cluster (Right — reduced from 3 buttons to 2)**:
  1. Contextual `Panduan` button (`href="/peta?tour=1"`, hidden on routes where workspace already exposes it or linked straight to `/peta` tour).
  2. Single `Tampilan & Bantuan` popover (`Kontras Padat` toggle + Dataset snapshot `27 Nov 2026` + Quick Glossary link to `/tentang`), eliminating the noisy `Kontras Padat` pill from the primary bar while preserving instant 1-click access via keyboard/popover.

### 3.2 Route-by-Route IA & Data Visualization Plan

| Route | Primary User Question | Layer 1 (Plain Verdict) | Layer 2 (Interactive Controls) | Layer 3 (Technical & Provenance) | Meaningful Data Viz Upgrade |
|---|---|---|---|---|---|
| **`/`** | *Apa itu SMR dan mengapa dua sumber peta pesisir perlu dicocokkan?* | Headline *"Memahami pesisir. Menjaga masa depan."*, plain 2-sentence mission, immediate `Jelajahi peta` CTA, grounded Teluk Pakedai context. | Interactive Scene 2 comparison (`GMW 2023` vs `CGMD 2023`) + Scene 3 5-step story + Scene 4 `Unit` vs `Luas` toggle. | Dataset date & `HOLD` notice in clean typographic strip. | Replace floating cutout void with anchored coastal context frame; replace twin uniform white cards in Scene 2 with asymmetric map-first split + shared legend strip. |
| **`/peta`** | *Lokasi mana di Kuala Karang atau Tanjung Bunga yang perlu dicek dulu, dan mengapa?* | Full-screen geographic map (`>= 80%` desktop, `>= 75%` mobile) with color + geometric pattern legend. | Top Search + Model + Resolution (`150/300/600 m`) + `Bandingkan`; Collapsible Left Layer Rail (`Protokol` inside filter popover); On-Demand Right Inspector (closed until click). | Expandable `Data teknis & asal data` inside Inspector (`unit_id`, pixels, NDVI, IoU, `NOT_AUTHORIZED`). | Regional geographic basemap + outside-pilot dimming + hover mini-tooltip + split/side-by-side comparison bar that auto-collapses left rail. |
| **`/ringkasan`** | *Bagaimana sebaran prioritas di dua desa pilot pada skala 300 m?* | Typographic headline strip (`6.181,68 ha · 792 petak · 468 perlu cek/tunda`) + single subtle `Menunggu validasi lapangan (HOLD)` tag. | Village filter (`Semua / Kuala Karang / Tanjung Bunga`) + Basis toggle (`Jumlah petak` / `Luas daratan`). | Collapsible comparison of `Berbasis Unit` vs `Berbasis Luas` explaining why 36 small edge fragments (`4,55%` units) are only `0,15%` area. | Add proportional **stacked horizontal village-split bar** directly paired with interactive category bars + SVG/Table toggle (`CategoryDistributionChart`). |
| **`/analisis`** | *Seberapa sering kedua peta 2023 berbeda, dan apakah hasilnya stabil?* | Single-line takeaway (`228 dari 756 petak berbeda antarmodel; 86,90% tetap sama di 243 uji ambang`). | 3 clean tabs (`Perbandingan Sumber` / `Uji 243 Ambang` / `Efek Ukuran Petak`) without `Stage 6F.x` jargon in tab labels. | Protocol/scope selector (`756` vs `792`), exact `S001`–`S243` parameter matrix, and `/peta?scenario=Sxxx` launch. | Keep accessible SVG `TransitionMatrixGrid` + `ModelComparisonChart`, add clear **divergence highlight** and plain-language hover/focus callout per cell. |
| **`/ekonomi`** | *Berapa gambaran nilai panen padi bersyarat di sawah terpetakan, tanpa menyimpulkan untung/rugi bersih?* | Plain summary strip (`231,22 ha` sawah rujukan di Tanjung Bunga; `9,02 ha` beririsan prioritas aset -> `Rp204,45 juta` nilai bruto jika 100% panen). | Preset selector + Active fraction (`25% / 50% / 100%`) + Break-even `k` stepper (`0..8`). | Collapsible `Rumus & Parameter Terkunci (Stage 6G)` + explicit 4-row `Belum tersedia (HOLD)` table (Net income, NPV, BCR, Avoided loss). | Add simple **3-bar fraction sensitivity visual** (`25% / 50% / 100%`) beside the calculator and a clear `k = 1..8` break-even curve strip showing `k = 0 -> Tidak terdefinisi`. |
| **`/verifikasi`** | *Daftar 28 lokasi aset mana yang harus dicek dulu, dan bagaimana bukti citranya?* | Clear separation of `28 Lokasi Prioritas Aset` vs `44 Sampel Audit Citra (11 Lembar Atlas)` in calm hairline stats. | Queue tabs + Village/Priority filter + Search + CSV download. | Expandable unit evidence row + `EvidenceAtlasDialog` (lazy PNG viewer + NDVI comparison). | Highlight `TB_300_980_33197` with visual NDVI delta indicator (`0,820 -> 0,553`) inside detail panel; clean `12px+` priority tags without cramped mono sub-pills. |
| **`/tentang`** | *Apa metode, sumber data, dan 9 batas tafsir agar hasil tidak disalahartikan?* | Crisp editorial reading layout (`max-width: 72ch` main column + sticky right provenance summary). | Expandable glossary + dataset manifest summary. | Full `Matriks 9 Batas Tafsir Ilmiah` + unavailable raw Stage 5 / 5C disclosures. | Clean numbered editorial list with subtle hairline separators instead of heavy bordered card boxes. |

---

## 4. Basemap Implementation Strategy (Full Geographic + Offline Regional Fallback)

V2 **preserves** the working MapLibre GL JS `^6.20.0` engine, `/vendor/maplibre-gl-worker.mjs`, local GeoJSON unit overlays, and Sentinel-2 RGB/NDVI imagery layers (`smr-imagery`), while replacing the `#D4E6E2` void in `src/lib/geo/map-style.ts`.

### 4.1 3-Tier Basemap Resolution Chain (Deterministic, Offline-Safe)

1. **Tier 1 — Online Vector Basemap (`OpenFreeMap`, MIT / OSM ODbL)**
   - Uses `https://tiles.openfreemap.org/planet` (or OpenFreeMap TileJSON) styled via a **custom SMR Coastal Light MapLibre style** (NOT bright saturated commercial streets) so `#A94343`, `#2D806C`, and `#C99A43` polygons retain >= 3:1 / >= 4.5:1 visual separation.
   - **Palette for Coastal Light Basemap**: Water `#CFE3E0`, Land `#EDF2F0`, Mangrove/Wetland hint `#E1EBE7`, Minor roads `#D7E0DE`, Major roads `#C4D1CE`, Place labels `#244854` with `#F4F7F6` halo.
   - **Zero tracking / zero API keys**: OpenFreeMap requires no key or user tracking.

2. **Tier 2 — Offline Regional Vector Archive (`public/basemap/kalbar_teluk_pakedai.pmtiles` via `protomaps/PMTiles`, BSD-3)**
   - **Why**: The portable release (`START_SMR.bat`) and blocked-DNS environments have zero internet access.
   - **Build Artifact (Post-Approval Offline Prep)**: A single regional `.pmtiles` extract covering Kalimantan Barat / Pontianak / Kubu Raya / Teluk Pakedai (`bbox: [108.6, -1.2, 110.2, 0.4]`, zooms `z0–z14`, target size `<= 10 MB`) derived from Protomaps/OpenFreeMap OSM extracts + bundled self-hosted Noto/Plus Jakarta glyph `.pbf` range (`public/basemap/glyphs/{fontstack}/{range}.pbf`) and minimal sprite.
   - **Runtime Behavior**: Registered via `maplibregl.addProtocol("pmtiles", new PMTilesProtocol().protocol)`. In offline mode (or immediate offline detection / local preference / tile fetch failure), MapLibre seamlessly renders Tier 2 with **zero console errors** and full HTTP Range support from Next.js static `public/basemap/`.

3. **Tier 3 — Emergency Zero-Dependency Context Fallback (`public/basemap/kalbar_context_fallback.geojson`)**
   - A tiny (`< 150 KB`) pre-clipped OSM/Natural-Earth coastline, Sungai Kapuas Kecil river network, and regional town markers (`Pontianak`, `Sungai Kakap`, `Teluk Pakedai`, `Padang Tikar`) baked into `createOfflineMapStyle()` if `.pmtiles` is absent or fails to load. Guarantees the map **never** degrades to a blank mint rectangle.

### 4.2 Pilot AOI Boundary & Visual Hierarchy (Z-Order)

```mermaid
flowchart BT
  L1["1. Basemap Fill: Coastal Light Land, Water, Rivers, Roads (Online OpenFreeMap / Offline PMTiles / GeoJSON Fallback)"] --> L2["2. Outside-Pilot Soft Dim Mask (rgba 244,247,246 at 32% opacity outside Kuala Karang & Tanjung Bunga AOI)"]
  L2 --> L3["3. Pilot Sentinel-2 Composite 2025/2026 (smr-imagery, user opacity)"]
  L3 --> L4["4. SMR Screening Grid (150m / 300m / 600m fills & 1px boundaries)"]
  L4 --> L5["5. Optional Productive Assets (BIG/RBI) & Scale Sensitivity Overlay"]
  L5 --> L6["6. Selected Unit Focus Ring (#102F3A 2.5px + #FFFFFF 1px inner halo)"]
  L6 --> L7["7. Geographic & Pilot Village Labels (Pontianak/Kapuas muted; Kuala Karang & Tanjung Bunga bold)"]
```

- **Honesty Safeguard**: The outside-pilot soft dim mask + crisp `1.5px` dashed AOI outline visually communicates that surrounding Kubu Raya / Pontianak geography is **orientation context only**, not screened SMR data.
- **License & Attribution Separation**: Map attribution cleanly displays `Peta dasar: OpenStreetMap (ODbL) · Data kajian: Sentinel-2 (2025/2026), GMW/CGMD 2023, GMW 2025, BIG/RBI (pilot)` without redistributing restricted BIG/RBI files outside the existing approved pilot subset.

---

## 5. Desktop and Mobile Interaction Patterns

### 5.1 Desktop Workspace (`1440×900` & `1280×800`) — Map-First (`>= 80%` Open Canvas)
1. **Compact Header (`56px` height)**: Floating glass pill with `12px` outer margin.
2. **Top-Left Search + Collapsible Layer Rail (`300px` wide)**:
   - Always-accessible search input (`Cari petak atau desa…`) with instant dropdown suggestions (`TB_300_980_33197`, village filter quick-jump).
   - Layer & Legend rail (`300px` instead of `340–370px`) with collapse toggle; when collapsed, shrinks into a compact bottom-left **Legend Summary Chip** (`5 warna + 792 petak`) that expands on click.
   - **Zero-Count-Safe Loading**: While `unitsLoading === true`, legend counts show `--` / subtle shimmer pills and total strip reads `Memuat petak skala 300 m…` — never `0`.
3. **Contextual Top-Right Control Strip**:
   - Contains **only 3 primary controls**: `Sumber Peta` (`SMR` / `GMW 2023` / `CGMD 2023`), `Ukuran Petak` (`150 m` / `300 m` / `600 m`), and `Bandingkan`.
   - `Protokol Kecukupan (Absolut / Relatif)` moves into a compact `Aturan` popover trigger next to `Ukuran Petak`, showing a subtle dot/label ONLY when switched to `Relatif` (preventing cognitive overload on default `Absolut` view).
   - `Daftar Tabel` and `Unduh CSV` live inside a compact `Aksi` dropdown or rail footer so the top bar never wraps onto two lines at `1280px`.
4. **On-Demand Right Inspector (`360px` wide — Closed by Default)**:
   - On initial `/peta` load (`unit === null`), the right side of the map is **100% open** (only a subtle bottom-center/top-right hint chip: *"Klik petak di peta atau buka contoh TB_300_980_33197"*).
   - Clicking any unit on the map or selecting from search smoothly slides/opens the `360px` Right Inspector (`backdrop-filter: blur(26px)`), displaying:
     - **Layer 1**: Plain Indonesian category verdict + village + clipped area (`ha`) + *"Mengapa diprioritaskan"* + *"Apa yang dicek dulu"*.
     - **Layer 2**: Quick action buttons (`Fokus peta`, `Salin tautan`, `Unduh CSV`).
     - **Layer 3 (Collapsed by Default)**: `Data teknis & asal data` accordion (`unit_id`, WGS84 coords, 30 m pixel counts, nominal vs clipped ha, NDVI 2025/2026, `NOT_AUTHORIZED`).
5. **Compare Mode (`Bandingkan`)**:
   - Activating `Bandingkan` automatically collapses the Left Rail (recoverable via toggle) and displays a **single-row** floating top-center compare pill (`Sumber / Citra` | `Geser / Damping` | Left/Right selectors + inline diff count), keeping >= 75% of the split canvas unobstructed.
6. **Bottom-Right Map Tools Pill**:
   - Consolidates Zoom (`+`/`-`), Compass/Reset North, Fit Study Area, and Basemap Mode (`Peta Dasar` / `Citra Satelit`) into one vertical `44px`-target pill above a single-line compact attribution bar.

### 5.2 Mobile Workspace (`390×844` & Tablet `768×1024`) — Thumb-First (`>= 75%` Open Canvas)
1. **Single Floating Top Bar (`52px`)**:
   - `Menu` drawer button + `Cari ID petak…` input + `Filter` icon button (opens scale/model/village/protocol sheet), replacing the current 4-row top stack (`top: 232px` -> `top: 76px`).
2. **Draggable 3-Snap Bottom Sheet (`react-modal-sheet` v5 + `motion`)**:
   - **Non-modal (`modal={false}` when peeking/half)** so users can pan, zoom, and tap map polygons while the sheet is at Peek or Half!
   - **Ascending Snap Points (Required by `react-modal-sheet` v5)**: `[0.13, 0.48, 0.90]` (indexes `0 = Peek ~110px`, `1 = Half ~405px`, `2 = Full ~760px`).
   - **Snap 0 (Peek — Default on Load)**: Shows active filter summary (`300 m · SMR · 792 petak`) + quick chips (`Lapisan`, `Contoh TB_300_980_33197`) in the thumb zone.
   - **Snap 1 (Half — Auto-opens on Unit Tap)**: Shows plain-Indonesian category verdict, village, area, and primary reason while keeping the tapped polygon centered in the upper 52% of the screen (`padding.bottom` dynamically updated).
   - **Snap 2 (Full)**: Scrolls smoothly (`<Sheet.Content>`) to show Layer 3 technical metrics and CSV export.
   - **Keyboard & A11y Fallback (WCAG 2.5.7 Dragging Movements)**: Next to the drag handle, include `44×44px` accessible snap-step buttons (`Ringkas`, `Sedang`, `Penuh`) + `Escape` to return to Peek (`0.13`), ensuring full operation without touch-drag gestures.
3. **Unobstructed Scale Bar & Attribution**:
   - Scale bar positioned cleanly above the Peek sheet (`bottom: 124px` dynamically offset or top-left below search pill at `top: 72px`), and MapLibre attribution collapsed into a single `© Sumber` info button (`44px` tap area) that opens a clean popover — eliminating the 3-line collision seen in `phase7_1_peta_390x844.png`.

### 5.3 Guided Tour V2 Adaptation (`/peta?tour=1`)
- Step 1 (`Aktifkan lapisan`) opens the Left Rail automatically on desktop (or Snap 1 Layer tab on mobile) if collapsed.
- Step 3–5 (`TB_300_980_33197`, Rationale, Technical Data) open the On-Demand Right Inspector (or Snap 1 -> Snap 2 on mobile) and scroll `Data teknis & asal data` into view, keeping spotlight bounds reactive via `ResizeObserver` and ensuring `Escape` / `Lewati` restores pre-tour panel state.

---

## 6. High-Fidelity Design Proposals

### 6.1 Landing Page (`/`) — Editorial Coastal Scrollytelling (5 Scenes)
- **Hero Surface (`1440×900`)**: Deep Ocean `#102F3A` canvas anchored by a **subtle vector contour/coastline silhouette of Teluk Pakedai & Kubu Raya rivers** (`rgba(183,213,203,0.12)` — replacing the generic radial glow void). Zero pill cluster above H1: one clean uppercase-free typographic location line (`Desa Kuala Karang & Tanjung Bunga · Teluk Pakedai`), bold `60px` Plus Jakarta Sans headline (`Memahami pesisir. Menjaga masa depan.`), plain Indonesian value statement, single primary white CTA (`Jelajahi peta interaktif`), secondary anchor (`Lihat cara kerja`), and hairline-separated baseline figures (`2 desa pilot · 6.181,68 ha · 792 petak skrining`).
- **Right Hero Visual**: Sentinel-2 2026 10 m composite framed cleanly beside a concise metadata caption **below** the polygon (never overlapping the bottom coastline), plus an unobtrusive inline note (`Validasi lapangan masih ditunda (HOLD)`).
- **Varied Section Rhythm (`RHYTHM 3`)**:
  - *Scene 2 (Permasalahan)*: Asymmetric 5/7 split; left has large editorial stat (`228 dari 756 petak`) without boxed card clutter; right pairs `GMW 2023` and `CGMD 2023` side-by-side inside one unified comparison canvas with a single shared legend bar.
  - *Scene 3 (Cara Kerja)*: Sticky left/right scrollytelling (`01`–`05`) with crisp hairline step markers replacing card borders.
  - *Scene 4 (Temuan Utama)*: Full-width light Coastal Cloud `#F4F7F6` band with clean unit/area switcher and horizontal category proportion strip.
  - *Scene 5 (Aksi & Batas Ilmiah)*: High-contrast Deep Ocean closing band with 3 concrete pathways (`/peta`, `/verifikasi`, `/tentang`) and explicit `HOLD` disclosure (no site-wide footer).

### 6.2 Desktop `/peta` Workspace Blueprint (`1440×900`)

```text
+-----------------------------------------------------------------------------------+
| [SMR Logo] Teluk Pakedai  | Ringkasan  [Peta Interaktif]  Analisis  Ekonomi ...  [Panduan] [Menu] |
+-----------------------------------------------------------------------------------+
|                                                                                   |
| +-------------------------------+       +---------------------------------------+ |
| | [Cari ID / desa...         Q] |       | Sumber: SMR v | 150 [300] 600 | [Aturan]| | [Bandingkan] |
| +-------------------------------+       +---------------------------------------+ |
| | Lapisan & Legenda       [<<]  |                                                 |
| | Desa: [Kedua Desa Pilot   v]  |         FULL-GEOGRAPHIC COASTAL BASEMAP         |
| | ----------------------------- |         (Kalbar / Kubu Raya / Sungai Kapuas)    |
| | (*) Periksa aset          28  |         + soft outside-pilot dim mask           |
| | (|) Periksa habitat      144  |         + Sentinel-2 2026 + 792 units           |
| | (-) Bukti lemah/beda     260  |                                                 |
| | (<>) Data belum cukup     36  |                 [Desa Tanjung Bunga]            |
| | [ ] Tanpa indikasi       324  |                   [selected cell]               |
| | ----------------------------- |                                                 |
| | Citra: [S2 2026 RGB   v] 92%  |                                                 |
| | [x] Grid keputusan       68%  |                 [Desa Kuala Karang]             |
| | [ ] Aset produktif (BIG/RBI)  |                                                 |
| | [ ] Sensitivitas skala 150 m  |                                                 |
| +-------------------------------+                                                 |
|                                                                                   |
| [2 km]                                                       [+][-][N][Reset][Layer] |
|                        Peta dasar: OSM (ODbL) · Data kajian: Sentinel-2, GMW/CGMD, BIG/RBI |
+-----------------------------------------------------------------------------------+
* Right Inspector (360px) is CLOSED on load -> opens cleanly on unit tap/search!
```

**On-Demand Right Inspector (When Unit Selected — `360px` Glass Surface `rgba(255,255,255,0.82)` + `blur(26px)`)**:
- Header: `Desa Tanjung Bunga` · `Petak 9,00 ha` + subtle mono ID `TB_300_980_33197` + Close (`X`).
- Verdict Callout: Solid `#FCF1F1` / `#732424` block (`Prioritas 1: Lahan warga bertemu beda data mangrove — Tunda tindakan sampai cek lapangan`).
- Plain Guidance: `Mengapa lokasi ini diprioritaskan` + `Apa yang perlu dicek dulu` + visual NDVI shift (`0,820 -> 0,553` pada 2025–2026).
- Quick Actions: `[Fokus Peta]` `[Salin Tautan]` `[Unduh CSV]`.
- Collapsed Accordion (`v Data teknis & asal data`): Pixel counts (`100/100`), nominal vs clipped ha (`0,09 ha` vs `9,00 ha`), IoU `0,0%`, model matrix (`GMW23 / CGMD23 / SMR`), `NOT_AUTHORIZED`.

### 6.3 Mobile `/peta` Workspace Blueprint (`390×844`)

```text
+-----------------------------------+
| [Menu]  Cari petak / desa...  [F] |  <- 52px single floating glass pill
+-----------------------------------+
| [2 km]                            |  <- Unobstructed top-left scale bar
|                                   |
|     FULL-GEOGRAPHIC BASEMAP       |
|     + Teluk Pakedai Pilot Grid    |  <- >= 75% open interactive map
|       [Desa Tanjung Bunga]        |
|                                   |
|                        [+][-][O]  |  <- Compact right zoom/fit stack
|                         (c)Sumber |  <- Tap-to-expand attribution chip
+===================================+
|  -----  [Ringkas | Sedang | Penuh]|  <- react-modal-sheet Snap 0 (13%)
|  300 m · SMR · 792 petak          |     or Snap 1 (48%) on unit tap
|  [Lapisan]   [Contoh TB_300...]   |     with non-modal map panning
+-----------------------------------+
```

### 6.4 Analytical Routes Decluttering (`/ringkasan`, `/analisis`, `/ekonomi`, `/verifikasi`, `/tentang`)
- **Surface Material**: Crisp matte `#FFFFFF` on `#F4F7F6` ground (no unnecessary glass blur).
- **Header Pattern**:
  - Plain location/scope text line (no pill cluster).
  - Plain-Indonesian `<h1>` (e.g., `/ekonomi`: `Konteks Nilai Panen Padi & Biaya Pemeriksaan`).
  - Maximum 1 compact status tag inline (`Status validasi: Tunda (HOLD)`).
- **Metric Strips**: Replace 4 bordered white KPI cards with 1 clean `border-y border-ocean/15` horizontal 3–4 column strip (`divide-x`) with `28px` tabular figures (`Plus Jakarta Sans` bold or `IBM Plex Mono` `.smr-tabular`), freeing vertical space so primary charts and interactive tools appear above the fold.

---

## 7. Repository Verification & Component Adoption Plan

All 10 requested repositories were inspected against live GitHub commit metadata and license files on **7 December 2026**.

| Repository | Pinned Commit SHA | License | Compatibility (Next 15 / React 19 / MapLibre 6.20) | Security & Relevance | Decision |
|---|---|---|---|---|---|
| `pbakaus/impeccable` | `900b47e87d306230cf36efdabb8324bc9a5eb68a` | `Apache-2.0` | Markdown skill refs only | High relevance; rejected binary installer script, copied read-only markdown refs only | **INSTALLED (Skill)** in `.agents/skills/impeccable/` |
| `nextlevelbuilder/ui-ux-pro-max-skill` | `10228aa6ab781b803a3f3fe9e47c19344376d728` | `MIT` | Markdown + read-only CSVs | Advisory UX/viz reference; did not run external scripts | **INSTALLED (Skill)** in `.agents/skills/ui-ux-pro-max/` |
| `vercel-labs/agent-skills` | `5a37a6329fbad3666c3207392a6a7c0110e92efb` | `MIT` | Markdown checklist only | High relevance for a11y, focus, touch, and Next.js UX audit | **INSTALLED (Skill)** in `.agents/skills/web-design-guidelines/` |
| `protomaps/PMTiles` | `7f60940615abeb7f8ea0a655732b220cfa352c26` | `BSD-3-Clause` (code) / `CC0` (spec) | Browser JS `pmtiles` works directly with `maplibre-gl ^6.20.0` `addProtocol` | Zero network runtime dependency when serving `.pmtiles` from `public/basemap/` | **PLANNED ADOPTION (Post-Approval)** for offline regional basemap |
| `protomaps/basemaps` | `42ffaaa4a85a41bfcb23e43cc0f5b492a5eca123` | `BSD-3-Clause` (code) / `CC0` (design) / `ODbL` (OSM data) | Generates MapLibre Style JSON v8 | Provides muted light style rules & extract spec; customize colors to SMR Coastal Light | **PLANNED ADOPTION (Post-Approval)** for style palette & extract recipe |
| `hyperknot/openfreemap` | `ec3703ee344158d3db35903ac7b12719f1c4e666` | `MIT` (code) / `ODbL` (OSM data) | Native MapLibre GL JS vector tiles (`tiles.openfreemap.org`) | Zero API keys, zero user tracking; ideal online Tier 1 vector source | **PLANNED ADOPTION (Post-Approval)** for online Tier 1 basemap |
| `Temzasse/react-modal-sheet` | `72169344172609994592a8f32abbeb182a705884` | `MIT` | React 19 supported in v5 + `motion` peer dep; requires StrictMode + ascending `snapPoints` check | Replaces static mobile `SheetContent` with true 3-snap non-modal bottom sheet | **PLANNED ADOPTION (Post-Approval)** (`react-modal-sheet` + `motion`, test StrictMode) |
| `AnmolSaini16/mapcn` | `01c393559190b1c59d41ca7b9c13bb91716c2667` | `MIT` | Tailwind + shadcn/ui + MapLibre GL JS | Good control ergonomics (`MapControls` bar, tooltip patterns); do NOT replace `SmrMapCanvas` or use CARTO defaults | **SELECTIVE PATTERN / PRIMITIVE INSPIRATION ONLY** (copy-owned UI polish) |
| `wri/gfw` | `6f18accf9b101714fc5e3b8418e9d439` (`develop`) | `MIT` | Next.js / React (uses Emotion + RW-API) | Strong hierarchical layer drawer & categorical legend toggles | **UX REFERENCE ONLY** (zero code copied) |
| `GlobalFishingWatch/frontend` | `e2ef958e04692e82f38599100d4eda9d54210d8e` (`develop`) | `MIT` (root/modern pkgs; legacy modules had GPL-3.0) | Nx monorepo + Deck.gl (overkill for SMR) | Strong map-first workspace + on-demand entity inspector pattern | **UX REFERENCE ONLY** (zero code copied; avoids GPL-3.0 & Deck.gl bloat) |

### Phased Post-Approval Implementation Roadmap (Do Not Execute Until Approved)
- **V2.1 — Basemap & Offline Archive**: Build regional Kalbar/Teluk Pakedai `.pmtiles` (`<= 10 MB`), local glyph `.pbf` subset, Kalbar GeoJSON fallback, and 3-tier `createCoastalMapStyle()` in `src/lib/geo/map-style.ts` (adds `pmtiles`).
- **V2.2 — Map-First Desktop & Mobile Sheet**: Refactor `PetaWorkspace` (collapsed-by-default right inspector, `300px` collapsible left rail, zero-count-safe loading, `react-modal-sheet` + `motion` 3-snap mobile sheet + keyboard snap buttons, compact attribution).
- **V2.3 — Human-First Copy & Progressive Disclosure**: Update `FloatingNavbar` utility popover, `EvidenceInspector` 3-layer accordion, and plain-Indonesian headings/labels across `/ringkasan`, `/analisis`, `/ekonomi`, `/verifikasi`, `/tentang` (fixing R-02 `—` occurrences).
- **V2.4 — Editorial Landing & Data Viz Polish**: Anchor `/`'s Sentinel-2 hero in Teluk Pakedai coastal context, vary Scene 2–4 composition, add village-split & economic fraction charts.
- **V2.5 — V2 Visual, Accessibility & Offline QA**: Full verification at `1440×900`, `1280×800`, `768×1024`, `390×844`, blocked-DNS Chromium offline test, throttled loading test, axe-core, Vitest/Pytest regression parity.

---

## 8. Visual Acceptance Criteria (V2 Gate)

Implementation of V2 passes only when **all** criteria below are verified after final edits:

1. **Geographic Completeness (Online & Offline)**:
   - `/peta` displays surrounding Kalimantan Barat coastline, rivers, and regional place context at `1440×900` and `390×844` both online and with **all non-localhost DNS blocked**.
   - Outside-pilot geography is visually distinct (soft dimmed mask + AOI border) so users never mistake surrounding districts for screened pilot data.
2. **Map-First Viewport Share**:
   - Desktop (`1440×900`, `1280×800`) initial load leaves `>= 80%` of the viewport open to the map canvas (`rightOpen = false` until a unit is selected).
   - Mobile (`390×844`) initial load leaves `>= 75%` of the viewport open above the Peek bottom sheet (`0.13` snap).
3. **Mobile-Native Ergonomics & Zero Collisions**:
   - Bottom sheet drags smoothly across `[0.13, 0.48, 0.90]` snap points under touch **and** exposes `>= 44×44px` keyboard snap buttons + `Escape` collapse.
   - Top mobile bar is single-row (`<= 60px`); `ScaleControl` never overlaps attribution or sheet chrome; zero horizontal overflow (`scrollWidth <= innerWidth`).
4. **Zero-Count-Safe Loading States**:
   - Throttling `/api/v1/units` demonstrates zero instances of `0`, `0 unit`, or `0,00 ha` in legend rows or counters prior to GeoJSON arrival.
5. **Reduced Density & Purposeful Glass**:
   - Zero routes render `> 1` header status pill or eyebrow pill stack above `<h1>`.
   - `backdrop-filter` appears **only** on floating map-overlay surfaces (never on `/ringkasan`, `/analisis`, `/ekonomi`, `/verifikasi`, `/tentang` content cards); `Kontras Padat` (`#F4F7F6`) disables all blur cleanly.
6. **Human-First Indonesian & Terminology Parity**:
   - Primary headings and controls across all 7 routes use plain Indonesian without `Stage 6x` or `NOT_AUTHORIZED` in primary headers; technical codes remain verifiable inside Layer 3 disclosure. Zero em dashes (`—`) in UI copy.
7. **Accessibility & Motion**:
   - Normal text contrast `>= 4.5:1`; map swatches + non-color inner geometric marks + focus outlines `>= 3:1` against coastal basemap and imagery; `prefers-reduced-motion: reduce` disables parallax and animates cleanly.
8. **100% Protected Foundation & Scientific Parity**:
   - Exact `Logo_SMR.png`, Plus Jakarta Sans + selective IBM Plex Mono, all 6 API routes, all URL params, `research-snapshot-2026-11-27-r2` golden numbers (`792`, `6.181,68 ha`, `28/144/260/36/324`, `637/733`, `Rp204,45 juta`, `k = 0 -> null`), `792/792 NOT_AUTHORIZED`, and `HOLD` states pass all unit/integration/E2E checks.
   - Checkpoint `2a4ad65` on `main` and `dist/SMR-GEOSAC2027-v1.0.0-rc.1-local/` remain untouched.
