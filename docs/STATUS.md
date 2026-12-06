# Current status — 06 Des 2026
- **Git Checkpoints**:
  - Phase 0: APPROVED. Phase 1: APPROVED (`ab00b17` preserved). Phase 2: APPROVED (`f3a77a9` preserved).
  - Phase 3 Security Patch: COMMITTED (`04afa0d` preserved). Phase 3: CONDITIONALLY APPROVED (`b9605b6` preserved).
  - Phase 4 (`/ringkasan`, `/analisis`, `/verifikasi`): CONDITIONALLY APPROVED (`553683c` preserved).
  - Phase 5 P0 ETL Fix (`research-snapshot-2026-11-27-r2`): COMMITTED (`dc773b3` preserved).
  - Phase 5 (Landing Parallax `/` + Interactive Guided Tour `/peta`): **COMPLETED**. Next task: Phase 6 (Sensitivity Explorer & Economy Intelligence `/ekonomi`) awaiting owner approval.

- **Phase 5 Mandatory P0 & P1 Corrective Actions**:
  - **P0 ETL Fix (`dc773b3`)**: Fixed `summary.json -> baseline_300m.demo_unit` generator in `scripts/etl/build_public_datasets.py` (`build_demo_unit_from_canonical` + `--targeted-revision-from`) so `TB_300_980_33197` derives canonically (`GMW23=ASSET_REVIEW`, `CGMD23=WEAK_REVIEW`, `SMR23=ASSET_REVIEW`). Generated immutable targeted revision `public/datasets/research-snapshot-2026-11-27-r2/` (`284` files) while preserving `research-snapshot-2026-11-27/` untouched (`571` files total). Updated consumers via `src/lib/data/version.ts` and added `test_cross_artifact_demo_unit_consistency` to `scripts/etl/test_golden.py`.
  - **P1 Performance & Mobile Overflow Audit** (`tests/e2e/benchmark-perf.mjs`, 3-run medians on local Chrome Headless + `next start` at `127.0.0.1`):
    - **Before Phase 5 (baseline)**: `/` Desktop `1440×900` unthrottled median ready `1505 ms` (LCP `588 ms`, CLS `0`, `1359.0 KB`, `648.4 KB` JS); `/` Mobile `390×844` 4G-throttled (`1.6 Mbps`, `150 ms` RTT) median ready `4190 ms` (LCP `748 ms`, CLS `0`, `1237.9 KB`, `606.0 KB` JS); `/peta` Desktop `1440×900` unthrottled median ready `3620 ms` (LCP `592 ms`, CLS `0`, `6630.2 KB`, `1814.2 KB` JS).
    - **After Phase 5 (post-edit)**: `/` Desktop `1440×900` unthrottled median ready `1546 ms` (LCP `636 ms`, CLS `0`, `2437.4 KB` incl. Sentinel-2 RGB PNG + 792 SVG grid, `683.1 KB` JS); `/` Mobile `390×844` 4G-throttled median ready `4582 ms` (LCP `3904 ms`, CLS `0`, `2267.4 KB`, `603.3 KB` JS); `/peta` Desktop `1440×900` unthrottled median ready `2077 ms` (LCP `304 ms`, CLS `0`, `6887.8 KB`, `1867.6 KB` JS); scroll metrics `45` frames (`27 ms` avg), tour step latency `414 ms`.
    - **Mobile `390×844` `overflow-x: clip` audit**: `/analisis` table (`scrollWidth 620 > clientWidth 324`, `canScrollInternally: true`, `docOverflow: false`); `/verifikasi` table (`scrollWidth 640 > clientWidth 364`, `canScrollInternally: true`, `docOverflow: false`); Radix Select (`left: 29, right: 378`, `fits: true`); Evidence Atlas Dialog (`left: 16, right: 374, top: 51, bottom: 793`, `fitsViewport: true`).

- **Phase 5 Implementation (`/`, `/peta` Tour & Motion Architecture)**:
  - **Motion & Dependencies**: Zero new runtime packages (`framer-motion` / `driver.js` NOT installed). Added lightweight `rAF`-batched `useScrollScene` + `useReducedMotionPref` (`src/lib/motion/use-scroll-scene.ts`) capped at subtle GPU `translate3d` (`0.20` background, `0.06` foreground, disabled on `<1024px` and `prefers-reduced-motion`).
  - **Landing Page (`/` — `src/app/page.tsx`, `src/components/landing/landing-experience.tsx`, `spatial-grid-svg.tsx`, `src/lib/data/landing.ts`)**: 5 Indonesian editorial scenes matching `design/landing/storyboard.jpg` (`Memahami pesisir. Menjaga masa depan.`, `Satu wilayah. Informasi berbeda.`, `Mempertemukan berbagai bukti.`, `Dari data menjadi prioritas pemeriksaan.`, `Menjaga ekosistem. Memahami penghidupan.`), projecting real 792 `units/300m/absolute.geojson` polygons in SVG (no MapLibre bundle on `/`), sticky interactive layer reveal on Scene 3, Unit vs Luas toggle on Scene 4, no global `<footer>`, and `Kontras Padat` opaque support.
  - **7-State Interactive Guided Tour (`src/lib/tour/tour-machine.ts`, `src/components/tour/guided-tour-overlay.tsx`, `src/components/map/peta-workspace.tsx`, `evidence-inspector.tsx`, `floating-navbar.tsx`, `workspace-state.ts`)**: Typed 7-state machine (`welcome`, `step1_layer`, `step2_legend`, `step3_select_unit`, `step4_rationale`, `step5_evidence`, `complete`) genuinely driving live `PetaWorkspace` state, mobile sheets (`modal={!tourActive}`), `TB_300_980_33197`, and technical disclosure expansion. Includes SVG spotlight cutout, `role="progressbar"`, pre-tour snapshot/restore on `Escape`/`Lewati`, `Kembali`/`Ulangi tur`, `localStorage` persistence (`smr-tour-status`), non-interruption on shared `/peta?unit=...` URLs, and `NoWebglFallback` compatibility.

- **Verification, Screenshots & Video (All Run Clean)**:
  - `python tools/verify_package.py` -> `Bundled assets: 189; errors: 0` (PASS)
  - `.\.venv\Scripts\pytest.exe scripts/etl/test_golden.py -v` -> `15 passed` (PASS)
  - `pnpm audit --prod` -> `No known vulnerabilities found` (PASS)
  - `pnpm run typecheck` -> `0 errors`; `pnpm run lint` -> `0 errors, 0 warnings` (PASS)
  - `pnpm run test` -> `7 test files, 28 passed` (PASS)
  - `pnpm run build` -> `18/18` routes built (`/` `186 kB`, `/ringkasan` `184 kB`, `/analisis` `184 kB`, `/verifikasi` `198 kB`, `/peta` `210 kB` First Load JS) (PASS)
  - `node tests/e2e/verify-phase3-map.mjs` -> `PASS` (`0` external requests, `0` console errors)
  - `node tests/e2e/verify-phase4-pages.mjs` -> `PASS` (all 9 viewports + 7 interactions verified)
  - `node tests/e2e/verify-phase5.mjs` -> `PASS` (`0` external requests, `0` console errors, `0` `axe-core` violations across desktop/mobile tour & landing, `0` `<footer>`, `0` MapLibre JS on `/`). Screenshots (`18` PNGs) + CDP `ffmpeg` video (`phase5_demo_landing_and_tour.webm`, `795,229 bytes`) saved in `review-screenshots/phase5/` (visually verified against `design/landing/storyboard.jpg` and `design/tour/storyboard.jpg`).

- **Open Blockers & Hold Gates**:
  - Stage 5 raw 30 m mangrove rasters & Stage 5C validated shoreline rates remain absent (honest unavailable disclosure preserved).
  - Independent ecological/field/hydrology/tenure validation remains **PENDING / HOLD**; `intervention_authorized=false` (`NOT_AUTHORIZED`); public deployment remains **BLOCKED** pending BIG/RBI licensing and GEOSAC 2027 originality clearance.
