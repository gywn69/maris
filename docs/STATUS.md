# Current status — 07 Des 2026 (Phase 8A & 8B Complete — `SMR-GEOSAC2027-v1.0.0-rc.1-local`)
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
