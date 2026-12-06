# Current status — 06 Des 2026
- **Git Checkpoints**:
  - Phase 0–2: APPROVED (`ab00b17`, `f3a77a9` preserved).
  - Phase 3 Security Patch & Map Workspace: COMMITTED / CONDITIONALLY APPROVED (`04afa0d`, `b9605b6` preserved).
  - Phase 4 (`/ringkasan`, `/analisis`, `/verifikasi`): CONDITIONALLY APPROVED (`553683c` preserved).
  - Phase 5 P0 ETL Fix (`research-snapshot-2026-11-27-r2`): COMMITTED (`dc773b3` preserved).
  - Phase 5 (`/` Parallax Landing + `/peta` 7-State Guided Tour): CONDITIONALLY APPROVED (`200b9fc` preserved).
  - **Phase 6 (Section 0 LCP & Dist Prep + Stage 6F.2 Sensitivity + Stage 6F.3 Multiscale/MAUP + Stage 6G `/ekonomi` + `/peta?scenario=Sxxx`)**: **COMPLETED**. Next task: Phase 7 awaiting explicit approval.

- **Section 0 Corrective Actions (Mobile LCP Investigation + Active-Snapshot Staging)**:
  - **Root Cause & Fix**: `lcpElement` on `/` Mobile 4G was `img:s2_2026_rgb.webp` (`188.8 KB`, `776×1613`), delayed by ~1 MB of duplicated SSR `<SpatialGridSvg>` `<path>` markup. Compacted axis-aligned grid polygons (`658` rectangles -> `r: [x,y,w,h]` in `src/lib/data/landing.ts`), added idle hydration `deferUntilMounted` (`aspect-[260/540]`) on below-the-fold grids in `spatial-grid-svg.tsx`, and added `preload(..., { as: "image", fetchPriority: "high" })` in `src/app/page.tsx` while preserving the exact approved visual composition.
  - **Measured 3-Run Medians (`tests/e2e/benchmark-perf.mjs`, local `next start` on `127.0.0.1`, Chrome Headless)**:
    - **Before Phase 6 (Phase 5)**: `/` Mobile `390×844` 4G (`1.6 Mbps`, `150 ms` RTT) median LCP `3904 ms` / ready `4582 ms` / `2267.4 KB` (`603.3 KB` JS); `/` Desktop `1440×900` unthrottled LCP `636 ms` / ready `1546 ms` / `2437.4 KB`; `/peta` Desktop `1440×900` ready `2077 ms` / LCP `304 ms`.
    - **After Phase 6**: `/` Mobile `390×844` 4G median LCP **`3520 ms`** (-384 ms) / ready **`4216 ms`** / **`1448.9 KB`** (-36.1%, `htmlDecodedKB: 250 KB`, `604.1 KB` JS, `CLS: 0`, `lcpElement: img:s2_2026_rgb.webp`); `/` Desktop `1440×900` LCP `976 ms` / ready `2423 ms` / `1899.7 KB` (`CLS: 0`); `/peta` Desktop `1440×900` ready `3044 ms` / LCP `620 ms` (`CLS: 0`).
  - **Active-Snapshot Staging Helper**: Added `scripts/etl/prepare_active_snapshot_dist.py` (`--dry-run` verified: `research-snapshot-2026-11-27-r2`, `285` active files / `82.58 MB`, excluding/preserving `research-snapshot-2026-11-27` immutable archive).
  - **Phase 7 Optimization Backlog**: (1) Generate a ~420 px mobile hero WebP derivative of `s2_2026_rgb.webp` for `<img srcSet>` in ETL; (2) enable Brotli/gzip HTTP compression on SSR HTML & JS bundles at reverse proxy/CDN.

- **Phase 6 Implementation & Scientific Reconciliation**:
  - **Zero New Runtime Dependencies**: Built entirely with existing Next.js 15 / React 19 / Tailwind / semantic HTML + SVG primitives (`framer-motion` / `Recharts` / `driver.js` NOT installed).
  - **Stage 6F.2 Sensitivity Explorer (`/analisis?tab=sensitivitas`, `src/components/analisis/sensitivity-explorer.tsx`)**: Resolves 5 discrete parameter factors (`243` combinations / `81` effective / `972` summary rows across 4 scopes) deterministically via compact `scenarioLookup`, lazy-fetches `/api/v1/scenarios/[id]?scope=...` with `AbortController` + monotonic sequence guard, separates `FIXED_ADEQUATE (733)` from `BASE_ADEQUATE (756)`, displays `INVARIANT 637 (86,903138%)`, `5.373,227432 ha (87,427228%)`, `28/28` baseline asset-review invariance, 11 interactive OAT scenarios, and strict no-accuracy-claim / inert-coverage notices.
  - **Stage 6F.3 Multiscale & MAUP (`/analisis?tab=multiskala`, `src/components/analisis/multiscale-robustness-panel.tsx`)**: Compares `150 / 300 / 600 m` (`2.962 / 792 / 225` units; `47 / 28 / 20` asset-review units) under `ABSOLUTE` (`6.127,584222 ha`, `4.278,911729 ha` stable = `69,830321%`) and `RELATIVE` (`6.152,986105 ha`, `69,641198%`) protocols using planar area-weighted charts/tables, explicit MAUP explanations (refusing to claim `300 m` optimal), and deep links to `/peta?overlay=1`.
  - **Stage 6G Conditional Economic Intelligence (`/ekonomi`, `src/components/ekonomi/ekonomi-view.tsx`, `src/lib/economy/calculations.ts`)**: Interactive conditional gross rice value calculator (`A * f * 2894 * 7831 * 1` on unrounded EPSG:32749 LBS ha -> `231,218842 ha` total, `1,973171 / 9,021485 / 63,107773 ha` asset-review LBS across scales, baseline `300 m` `100%` -> `Rp204.453.140,92`, scale ratio `~31,98×`), honest `null` rendering (`NO_MAPPED_LBS_NOT_ZERO_PRODUCTION`), verification break-even calculator (`k=0 -> null`), HOLD blocks for net income / local NPV / BCR / avoided loss, collapsible `39` frozen parameters + `11` sources, `/api/v1/export?source=economy_context` CSV export, and filtered map/verification links.
  - **Map Scenario Integration (`/peta?scenario=Sxxx`, `src/lib/geo/use-scenario-overlay.ts`, `peta-workspace.tsx`, `workspace-state.ts`)**: Targeted hook overlaying scenario `S001–S243` onto live 300 m MapLibre features & legend counts with `AbortController`, banner telemetry, reset-to-S121, and scale-mismatch guard.

- **Verification & Visual Deliverables (All Passed After Final Edits)**:
  - `pnpm run typecheck` (`0` errors), `pnpm run lint` (`0` errors, `0` warnings), `pnpm run test` (`8 test files, 33 passed`), `pnpm run build` (`18/18` routes: `/` `187 kB`, `/analisis` `197 kB`, `/ekonomi` `195 kB`, `/peta` `211 kB` First Load JS).
  - `python tools/verify_package.py` (`189` assets, `0` errors), `.\.venv\Scripts\pytest.exe scripts/etl/test_golden.py -v` (`15 passed`), `python scripts/etl/prepare_active_snapshot_dist.py --dry-run` (exit 0), `pnpm audit --prod` (`No known vulnerabilities found`).
  - `node tests/e2e/verify-phase6.mjs` -> `PASS` (`scenarioApiCallsMade: 3`, `0` external requests, `0` console errors, `0` `axe-core` violations across desktop & mobile). **10** PNGs saved and visually verified in `review-screenshots/phase6/`.
  - Regressions `verify-phase3-map.mjs` (`PASS`), `verify-phase4-pages.mjs` (`PASS`), and `verify-phase5.mjs` (`PASS` + `landing_scene1`/`scene2` visually verified unchanged).

- **Preserved HOLD Gates**:
  - Stage 5 raw 30 m mangrove rasters & Stage 5C validated shoreline rates remain absent (unavailable state preserved).
  - Independent ecological/field/hydrology/tenure/economic NPV validation remains **PENDING / HOLD**; `intervention_authorized=false` (`NOT_AUTHORIZED`); public deployment remains **BLOCKED** pending BIG/RBI licensing and GEOSAC 2027 originality clearance.
