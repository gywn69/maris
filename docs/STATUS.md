# Current status — 06 Des 2026 (Phase 7 Complete — Feature Freeze)
- **Git Checkpoints**:
  - Phase 0–2: APPROVED (`ab00b17`, `f3a77a9` preserved).
  - Phase 3 Security Patch & Map Workspace: COMMITTED / CONDITIONALLY APPROVED (`04afa0d`, `b9605b6` preserved).
  - Phase 4 (`/ringkasan`, `/analisis`, `/verifikasi`): CONDITIONALLY APPROVED (`553683c` preserved).
  - Phase 5 P0 ETL Fix (`research-snapshot-2026-11-27-r2`): COMMITTED (`dc773b3` preserved).
  - Phase 5 (`/` Parallax Landing + `/peta` 7-State Guided Tour): CONDITIONALLY APPROVED (`200b9fc` preserved).
  - Phase 6 (Sensitivity, Multiscale & MAUP, Conditional Economy): CONDITIONALLY APPROVED (`3a7aca7` preserved).
  - **Phase 7 (Feature Freeze — Cross-Feature Consistency, Scientific Audit, Optimization & QA)**: **COMPLETED**. Next task: STOPPED after Phase 7; public deployment remains blocked on HOLD gates.

- **Phase 7 Cross-Feature Scientific Consistency & Audit**:
  - **Active Scenario Propagation (`?scenario=Sxxx` at 300 m)**: Unified across MapLibre polygons, legend counts, `EvidenceInspector` (`ActiveUnitScenarioContext` showing scenario overlay while explicitly labeling Stage 6E/6E.5/6G as `Konteks Baseline (S121)`), `NoWebglFallback` table rows, `/api/v1/export` (`scenario` query param overlaid at 300 m with `scenario_id`, `baseline_SMR23`, and `baseline_context_scope=BASELINE_S121_ONLY`; HTTP `400` on non-300 m), incompatible-scale banner notice (`scenarioScaleMismatch`), and Guided Tour (clears `scenario` on start, restores on Skip/Escape).
  - **Full 7-Route Scientific Boundaries Audit**: Reconciled `792 / 792` units `NOT_AUTHORIZED`, all `243` sensitivity combinations (`S001–S243`), baseline `S121` (`0` changed) vs `S118` (`47` changed), `756` baseline adequate vs `733` fixed sensitivity denominator, cleaned literal backticks in `SensitivityExplorer`, and added the **Matriks 9 Batas Tafsir Ilmiah SMR** on `/tentang`.
  - **Targeted Maintainability Cleanup**: Extracted `LayerLegendPanel`, `ScenarioBanner`, and `VerificationBreakevenCard`; removed dead `src/lib/data/showcase.ts`; updated `docs/BOOTSTRAP.md`.

- **Phase 7 Performance Optimization & 5-Repetition Benchmarks (`tests/e2e/benchmark-phase7.mjs`)**:
  - **Applied Optimizations**: Generated responsive mobile hero WebP (`public/imagery/s2_2026_rgb_mobile.webp`, `360×748`, `36,684` bytes via `scripts/etl/generate_mobile_hero_derivative.py`) + responsive `preload`/`srcSet`/`sizes`; tuple-packed landing SVG cells (`CompactLandingSvgCell` + `LANDING_CATEGORY_INDEX` in `src/lib/geo/landing-grid-types.ts`); desktop-only scroll RAF listener in `useScrollScene`; lazy-loaded secondary overlays (`smr-productive` `115 KB`, `smr-scale-overlay` `2.33 MB`) in `SmrMapCanvas`.
  - **5-Rep Cold / Warm Medians (Chrome Headless, local `next start` on `127.0.0.1`, `content-encoding`: `gzip`/`none`)**:
    - `/` **Mobile 4G** (`390×844`, `1.6 Mbps`, `150 ms` RTT): Cold LCP **`1280 ms`** (warm **`856 ms`**, down from `3904 ms`), Ready `3648 ms` (warm `2177 ms`), **`1158.3 KB`** wire/decoded (`604.3 KB` JS, `107.6 KB` HTML; down from `2267.4 KB`), `CLS: 0`, `2` long tasks (max `110 ms`), `lcpElement: img:s2_2026_rgb_mobile.webp`, `0` external requests.
    - `/` **Desktop** (`1440×900`): Cold LCP **`1352 ms`** (warm `752 ms`), Ready `3016 ms` (warm `2334 ms`), `1614.3 KB` (`806.6 KB` JS, `107.6 KB` HTML), `CLS: 0`, scroll avg `24.2 ms/frame` (`3/33` frames >34 ms; mobile scroll `22.6 ms/frame`).
    - `/peta` **Desktop** (`1440×900`): Cold Ready **`2917 ms`** (warm `2645 ms`), LCP **`548 ms`** (warm `544 ms`), `4648.7 KB` (`1964.3 KB` JS), `CLS: 0`, `23.2 MB` JS heap.
    - `/analisis` **Desktop**: Cold Ready `1655 ms` (warm `1664 ms`), LCP `512 ms`, `1657 KB`, `CLS: 0`. `/ekonomi` **Desktop**: Cold Ready `1904 ms` (warm `1628 ms`), LCP `536 ms`, `1630.7 KB`, cold `CLS: 0.3` (noted: pre-existing `Metric` monospace webfont swap).
    - **Interaction Latencies**: Category filter `165 ms`, Scale switch `447 ms`, Scenario switch `422 ms`, Economy calculator `292 ms`.
  - **Active-Snapshot Staging Check**: Non-dry-run `prepare_active_snapshot_dist.py` staged `285` snapshot files (`82.58 MB`) + root manifest (`286` total, `research-snapshot-2026-11-27` excluded); `284/284` SHA-256 checksums verified (`mismatched=0`).

- **Phase 7 Verification Suite (All Run Cleanly)**:
  - `pnpm run typecheck` (`0` errors), `pnpm run lint` (`eslint src tests --max-warnings=0`: `0` errors, `0` warnings), `pnpm run test` (`9 test files, 39 passed`), `pnpm run build` (`18/18` routes built).
  - `python tools/verify_package.py` (`189` bundled assets, `0` errors), `.\.venv\Scripts\pytest.exe scripts/etl/test_golden.py -v` (`15 passed`), `pnpm audit --prod` (`No known vulnerabilities found`).
  - `node tests/e2e/verify-phase7.mjs`: **PASS** (all 7 routes across `1440×900`, `1024×768`, `390×844`; 3 user-profile walkthroughs; keyboard/Esc focus restoration; `404` & No-WebGL fallback `S118`; `0` external requests; `0` console errors; `0` `axe-core` violations; `22` screenshots + `phase7_contact_sheet.png` + `phase7_demo_full_workflows.webm` `919,789` bytes visually verified in `review-screenshots/phase7/`).
  - Sequential E2E regressions: `verify-phase3-map.mjs` (**PASS**), `verify-phase4-pages.mjs` (**PASS**), `verify-phase5.mjs` (**PASS**), `verify-phase6.mjs` (**PASS**).

- **Preserved HOLD Gates**:
  - Stage 5 raw 30 m mangrove rasters & Stage 5C validated shoreline rates remain absent (unavailable state preserved).
  - Independent ecological/field/hydrology/tenure/economic NPV/BCR validation remains **PENDING / HOLD**; `intervention_authorized=false` (`792 / 792 NOT_AUTHORIZED`); public deployment remains **BLOCKED** pending BIG/RBI licensing and GEOSAC 2027 originality clearance.
