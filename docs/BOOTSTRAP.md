# Reproducible Workspace Bootstrap Guide

Because raw research datasets (`data/research/`, `data/source-archives/`, `GEOSAC_SMR_STAGE6B_V2/`), design source packages (`design/`), local Python environments (`.venv/`), Node dependencies (`node_modules/`), and generated web datasets (`public/datasets/`) are intentionally excluded via `.gitignore`, a fresh Git clone requires the steps below before starting the application or running tests.

## 1. Prerequisites
- **Node.js**: `>= 22.x` (verified on `v24.18.0`) with `pnpm` (`corepack enable` or `npm install -g pnpm`).
- **Python**: `3.12+` (verified on `3.13.15`) for offline spatial ETL and golden verification tests.
- **Git**: `2.40+`.

## 2. Place Immutable Research & Brand Inputs
Extract the read-only handoff bundles into the repository root without modifying source files:
1. Place the bundled research stages under `data/research/` (`SMR6B`, `SMR6C2`, `SMR6C3`, `SMR6D`, `SMR6E`, `SMR6E5`, `SMR6F1`, `SMR6F2`, `SMR6F3`, `SMR6G`) and `data/source-archives/`.
2. Extract the separate Stage 6B raster archive (`GEOSAC_SMR_STAGE6B_V2-20261127T115022Z-1-001.zip`, SHA-256 `a01ead0e7ec57665140179dc21993d63f11b87842739261695d226e69d447597`) either to `GEOSAC_SMR_STAGE6B_V2/` at repository root or inside `data/research/SMR6B/`. The ETL script resolves both locations deterministically and verifies SHA-256 checksums.
3. Ensure `design/brand/Logo_SMR.png` is present if re-syncing brand assets (`public/brand/Logo_SMR.png` is committed for runtime rendering).

Verify immutable source integrity:
```powershell
python tools/verify_package.py
```
Expected output: `Bundled assets: 189; errors: 0`.

## 3. Set Up Python `.venv` and Generate Public Datasets
Create the virtual environment, install pinned geospatial packages, build the versioned web dataset (`public/datasets/research-snapshot-2026-11-27/`), and run the golden test suite:

```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r scripts/etl/requirements.txt
.\.venv\Scripts\python.exe scripts/etl/build_public_datasets.py
.\.venv\Scripts\pytest.exe scripts/etl/test_golden.py -v
```

Expected file inventory in `public/datasets/`:
- `284` generated spatial, analytical, verification, economic, and raster overlay files listed in `generated_files`.
- `1` versioned manifest (`public/datasets/research-snapshot-2026-11-27/dataset_manifest.json`) -> `285` files in the version directory.
- `1` active manifest pointer (`public/datasets/dataset_manifest.json`) -> `286` total files under `public/datasets/`.

## 4. Install Frontend Dependencies & Run Checks
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run lint
pnpm run test
pnpm run build
pnpm run dev
```

## 5. Deployment & Licensing Policy
- **Public deployment is BLOCKED** until BIG/RBI (`SMR6C2`) redistribution permissions and GEOSAC 2027 originality rules receive explicit owner clearance.
- Run locally (`http://localhost:3000`) for development, QA, and contest demonstrations.
