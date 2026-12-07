# Current status — 07 Des 2026 (UX.4 Approved Spatial Experience Implementation Complete on `feat/ui-ux-v2`; `2a4ad65` Preserved)
- **UX.4 WebGIS V2 Promotion into `/peta` (`feat/ui-ux-v2`, branched from `2a4ad65`)**: **COMPLETE — STOPPED AFTER UX.4** (preserved `main` `2a4ad65`, RC1 portable bundle `dist/SMR-GEOSAC2027-v1.0.0-rc.1-local/`, `src/app/api/v1/`, `public/datasets/`, landing `/`, and analytical pages `/ringkasan`, `/analisis`, `/ekonomi`, `/verifikasi`, `/tentang`).
  - **Promoted Map Workspace**: Upgraded `/peta` (`src/components/map/*`, `src/lib/geo/*`, `src/styles/globals.css`) while preserving 100% of the mature `maplibre-gl` (`6.20.0`) engine and production capabilities: `150/300/600 m` scales, `Absolut`/`Relatif` protocols, `SMR23`/`GMW23`/`CGMD23` model switching & synchronized comparison (`136 / 756` for SMR vs CGMD, `148 / 756` for GMW vs CGMD, `Sorot beda` toggle, pointer-draggable divider + keyboard slider, nearby model labels), Sentinel-2 2025/2026 temporal comparison, village/category filters, Stage 6F.2 sensitivity scenario overlays (`?scenario=S118`), on-demand inspector + progressive technical disclosure + Evidence Atlas links (`atlas_06.png`), URL sync, CSV export, Guided Tour (`7` states), and No-WebGL table fallback.
  - **Cartographic & Copy Refinement**: Zoom-dependent subtle grid borders, distinct dashed outlines for `Data belum cukup` (`INSUFFICIENT`), high-contrast selected-unit stack + centroid marker, dynamic camera padding for open inspectors/sheets, accessible grid/imagery opacity controls, human-first Indonesian labels (`Periksa lahan produktif`, `Periksa habitat mangrove`, `Bukti belum meyakinkan`, `Data belum cukup`, `Belum ditemukan indikasi`) with original technical definitions preserved in tooltips/technical accordion, and visible warning `"Belum ditemukan indikasi dalam skrining bukan berarti lokasi aman atau bebas kendala lapangan."`.
  - **Basemaps & Offline Protomaps/PMTiles**: Added `pmtiles` (`4.5.0`, BSD-3-Clause) and extracted legitimate regional Protomaps/OSM vector archive `public/basemap/teluk-pakedai.pmtiles` (`1.285.942 B` / `1,23 MB`, `355` tiles, `z=0..14`, `public/basemap/manifest.json`) for the `Luring lokal` basemap (`0` external requests verified). Preserved 4 online Esri options (`Satelit`, `Peta terang` recommended for comparison without auto-switching, `Topografi`, `Peta gelap`) with optional referer-restricted `NEXT_PUBLIC_ARCGIS_API_KEY` support (`.env.example`) and zero bulk tile downloading.
  - **Verification Gates (Run After Final Edit)**:
    - `pnpm typecheck`: **PASS** (`0` errors)
    - `pnpm lint`: **PASS** (`0` warnings)
    - `pnpm test`: **PASS** (`9` files, `41/41` tests)
    - `pnpm build`: **PASS** (`21/21` routes)
    - `node scripts/ux-v2/verify_ux4_peta.mjs` (live `next start` + headless Chrome WebGL): **PASS** across all `7` widths (`360, 390, 430, 768, 1024, 1280, 1440 px`), `0` horizontal overflow, `0` console/page errors, `0` external requests on `?basemap=luring`, No-WebGL fallback verified, screenshots + contact sheet saved in `review-screenshots/ux4/`.
  - **Remaining Blockers**: Independent ecological/hydrological/tenurial/economic validation remains **HOLD** (`792 / 792 NOT_AUTHORIZED`); public deployment remains **HOLD** pending BIG/RBI redistribution permissions and GEOSAC 2027 originality clearance; unauthenticated Esri online endpoints remain provisional until service permissions or a referer-restricted `NEXT_PUBLIC_ARCGIS_API_KEY` are confirmed.

---

# Prior status — 07 Des 2026 (UX.3 Visual Prototype & Esri Basemap Evaluation Complete on `feat/ui-ux-v2`; `2a4ad65` Preserved)
- **UX.3 High-Fidelity Visual Prototype (`feat/ui-ux-v2`, branched from `2a4ad65`)**: **COMPLETE — AWAITING OWNER GATE APPROVAL BEFORE UX.4–UX.7** (production routes, `src/app/api/v1/`, `package.json`, `pnpm-lock.yaml`, `dist/SMR-GEOSAC2027-v1.0.0-rc.1-local/`, `public/datasets/`, and `research/original-rules/` remain untouched).
  - **Isolated Prototype Routes**: `/ux-v2-prototype/landing`, `/ux-v2-prototype/peta`, `/ux-v2-prototype/basemap-compare` (`src/components/ux-v2-prototype/*`, `scripts/ux-v2/capture_ux3_prototype.mjs`).
  - **Esri Basemap Evaluation**: Verified all 7 ArcGIS Online raster tile endpoints at Teluk Pakedai (`635/635` HTTP `200`, `0` tile errors, `0` console errors); documented `@esri/maplibre-arcgis` (`NEXT_PUBLIC_ARCGIS_API_KEY`) requirement and offline Tier 2 `.pmtiles` preservation.
  - **Rendered Deliverables & Review**: 11 screenshots + contact sheet saved in `review-screenshots/ux-v2-prototype/` (`01`–`09`); full review, component adoption decisions, and open UX.4 approvals documented in [docs/UX_V2_PROTOTYPE_REVIEW.md](UX_V2_PROTOTYPE_REVIEW.md).
  - **Next Step**: Owner review of rendered UX.3 prototype & decisions in [docs/UX_V2_PROTOTYPE_REVIEW.md](UX_V2_PROTOTYPE_REVIEW.md) before UX.4–UX.7. Public deployment remains **BLOCKED / HOLD**.

---

# Baseline status — 07 Des 2026 (Phase 8A & 8B Complete — `SMR-GEOSAC2027-v1.0.0-rc.1-local`)
- **Git Checkpoints**:
  - Phase 0–2 (`ab00b17`, `f3a77a9`), Phase 3 (`04afa0d`, `b9605b6`), Phase 4 (`553683c`), Phase 5 (`dc773b3`, `200b9fc`), Phase 6 (`3a7aca7`), Phase 7 (`a7ea1b7`), Phase 7.1 (`0340327`) preserved.
  - **Phase 8A & 8B (Portable Local Release & Competition Demonstration Kit)**: **COMPLETED**. Next task: STOPPED after Phase 8A & 8B (do not start Phase 8C); public deployment remains **BLOCKED**.

- **Phase 8A Portable Local Release (`dist/SMR-GEOSAC2027-v1.0.0-rc.1-local/`)**:
  - Evaluated Next.js `output: "standalone"` on Windows/pnpm: `next build` hit `EPERM: symlink` in non-elevated pnpm builds; implemented an equivalent self-contained runtime packager (`scripts/release/build_local_release.py`) bundling `.next/` (pruned cache), `97` dereferenced production `node_modules` packages (`0` devDependencies, `0` symlinks), `package.json`, `next.config.mjs`, active dataset `research-snapshot-2026-11-27-r2` only (`284/284` SHA-256 verified), local fonts/OFL licenses, logo, mobile hero derivative, and prerendered MapLibre worker (`556.584 B`).
  - Sealed manifest (`RELEASE_MANIFEST.json`) + `CHECKSUMS.sha256` (`16.804` files, `483,08 MB`, checksums SHA-256 `210614a...`, `START_SMR.bat` updated in place to `37dbb22...` for space-safe relative Next bin path).
  - Created Windows launchers (`START_SMR.bat`, `STOP_SMR.bat`, `README.md`): checks `Node >= 22`, scans occupied ports `127.0.0.1:3000..3020`, waits for `/api/v1/manifest` HTTP `200`, avoids rebuilding/ETL/Antigravity, stops only the recorded SMR PID.

- **Phase 8B Competition Demonstration Kit (`docs/release-kit/` & `release-review/`)**:
  - Authored 8 verified docs in `docs/release-kit/`: `DEMO_RUNBOOK.md` (modular 60s/3m/5m flows + deep links + A–F narrative), `QUICK_START.md`, `SCIENTIFIC_EVIDENCE_MATRIX.md`, `TECHNICAL_ARCHITECTURE.md`, `KNOWN_LIMITATIONS.md`, `TROUBLESHOOTING.md`, `RELEASE_NOTES.md`, and `THIRD_PARTY_NOTICES.md` (strictly separating software SPDX licenses from BIG/RBI & GEOSAC 2027 dataset restrictions).
  - Bundled `release-review/` offline backup assets reusing Phase 7.1 `phase7_1_contact_sheet.png`, `phase7_1_ekonomi_before_after.png`, `phase7_1_demo_hardened.webm`, desktop/mobile screenshots, and `BACKUP_DEMO_OFFLINE.md`.

- **Minimal Direct Smoke Verification (`tests/e2e/verify-local-release.mjs`) & Explicit Unverified Scope**:
  - **Direct 7-step smoke test on `dist/SMR-GEOSAC2027-v1.0.0-rc.1-local/`**: **PASS** (`16 s`, Chrome `--host-resolver-rules` blocking non-localhost DNS, 30 s cap/check): `START_SMR.bat` started on `127.0.0.1:3000` (PID `21776`), `/api/v1/manifest` HTTP `200`, `/` rendered with `Logo_SMR.png` + `HOLD`, `/peta` loaded MapLibre (`792 unit`) + canonical `TB_300_980_33197` (`0,820`, `NOT_AUTHORIZED`), `/analisis?tab=sensitivitas` (`S121`, `243`) and `/ekonomi` (`231,22`, `204.453.140,92`) loaded, and `STOP_SMR.bat` cleanly stopped the server.
  - **Reused Phase 7.1 Verified Gates (`src/` unchanged since `0340327`)**: `vitest` (`9` files, `40/40`), `pytest` (`16/16`), `verify_package.py` (`189` assets, `0` errors), `pnpm audit --prod` (`0` vulnerabilities), Phase 3–7 E2E suites (`PASS`), and `benchmark-phase7-1.mjs` (`/ekonomi` cold CLS `0.0000`, all 7 desktop routes `CLS <= 0.0025`). Targeted checks run in Phase 8: `lint` (`0` warnings), `vitest` (`40/40`), `verify_package.py`, `pytest` (`16/16`), `pnpm audit --prod` (`0` vulnerabilities), `npx eslint tests/e2e/verify-local-release.mjs --max-warnings=0`.
  - **Explicitly Unverified Requirements**:
    - Physical cross-device portability on a **second Windows computer** is **UNTESTED**.
    - Full copied outside-workspace `16.804`-file SHA-256 re-verification + occupied-port + extended multi-workflow script was canceled due to execution time limit (superseded by direct 7-step release smoke test after final `START_SMR.bat` fix; prior Phase 7.1 `scratch/isolated-release` check verified 21 endpoints HTTP `200` and all 7 routes offline in Chromium).

- **Preserved HOLD & Public Deployment Blockers**:
  - Independent ecological/field/hydrology/tenure/economic NPV validation remains **HOLD** (`792 / 792 NOT_AUTHORIZED`); public deployment/hosting remains **BLOCKED** pending BIG/RBI redistribution permissions and GEOSAC 2027 originality clearance.
