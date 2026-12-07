# PRODUCT.md — Spatial Mangrove Reconciliation (SMR)

## Product Mission
SMR is a **coastal decision-screening prototype** for Nature-based Solutions (NbS), green economy planning, and coastal resilience in **Kecamatan Teluk Pakedai, Kabupaten Kubu Raya, Kalimantan Barat**. It reconciles multi-source 2023 mangrove products with mapped productive-land references so users can decide **which coastal units require field verification first**, while keeping data uncertainty and unresolved evidence explicit.

**Pilot Boundary (Strictly Enforced):**
- Two pilot villages only: **Desa Kuala Karang** (`291` baseline 300 m units) and **Desa Tanjung Bunga** (`501` baseline 300 m units).
- Total study area: **`6.181,68 ha`** (`6.181,677464 ha` authoritative planar `EPSG:32749`), **`792`** baseline 300 m decision units.
- Never extrapolate beyond the two pilot villages without new analysis.

## Users
1. **Village & Local Government Planners (Pemerintah Desa / Dinas Daerah)**: Need plain-language Indonesian priorities (`Periksa aset`, `Periksa habitat`) and clear spatial context around productive land (rice fields, ponds, plantations) before planning coastal programs.
2. **Coastal Communities & Field Verification Teams**: Need on-demand unit explanations, printable/exportable verification queues, and mobile-usable maps during field preparation without raw GIS jargon.
3. **Researchers & GEOSAC 2027 Evaluators**: Need progressive access to canonical unit IDs (`TB_300_980_33197`), multi-model agreement (`GMW 2023`, `CGMD 2023`, `SMR`), 243-scenario sensitivity (`S001`–`S243`), multiscale behavior (`150 m / 300 m / 600 m`), and conditional economic context.

## Core Jobs-to-Be-Done
- Locate coastal screening units on a geographically complete map and filter by village, model, resolution, or category.
- Understand **why** a unit is prioritized and **what to verify first**, with technical metrics disclosed on demand.
- Compare 2023 mangrove screening models (`GMW 2023`, `CGMD 2023`, `SMR`) on their shared `GMW 2025` temporal support.
- Inspect rule-threshold sensitivity (`243` combinations) and multiscale aggregation effects (`150/300/600 m`).
- Review conditional gross rice proxy figures (`A * f * Y * P * H`) and export filtered verification lists (`CSV`).

## Explicit Non-Goals & Scientific Boundaries
SMR is **NOT**:
- a hazard or disaster-risk map,
- a restoration eligibility or land-use change approval tool,
- proof of active cultivation, land ownership, or tenurial rights,
- a real-time satellite monitoring feed or live market price API.

## Protected Scientific & Release Contracts
- **Active Dataset Snapshot**: `research-snapshot-2026-11-27-r2` (frozen `27 November 2026`).
- **Golden Baseline (300 m, absolut)**: `792` units (`756` adequate, `36` insufficient); categories `28` asset review (`27` P1 + `1` P1B), `144` habitat review, `260` weak/conflicting, `36` insufficient, `324` no screening signal ("Tidak ada indikasi bukan berarti aman").
- **Sensitivity & Multiscale**: `637 / 733` (`86,90%`) invariant across `243` combinations; `69,83%` area stable across `150/300/600 m` on common adequate `6.127,584 ha`.
- **Economic Proxy**: `231,22 ha` mapped LBS (Tanjung Bunga only); `9,021485 ha` on 300 m asset-review units (`Rp204,45 juta` at 100% fraction, 1 harvest/year). Net income, local NPV, BCR, and avoided loss remain `null` (**HOLD**).
- **Null vs Zero Semantics**: Absence of data or undefined `k = 0` break-even stays `null` ("Belum diketahui" / "Data tidak tersedia"), never `0`.
- **HOLD & Deployment Gate**: `792 / 792` units are `NOT_AUTHORIZED`; independent ecological, hydrological, tenurial, and economic validation is **HOLD**; **public deployment remains HOLD** pending BIG/RBI redistribution permissions and GEOSAC 2027 originality clearance.
- **Offline Portability**: The app must function end-to-end with zero external internet in the portable local release (`START_SMR.bat` / blocked-DNS Chromium).

## Brand Commitments & Governance Hierarchy
- **UI Language**: Human-first Indonesian (`id-ID` formatting, no em dashes `—` in UI copy). Code identifiers remain English.
- **Design Governance Precedence**:
  1. SMR Contract (`AGENTS.md`, `PRODUCT.md`, `DESIGN.md`, `docs/DATA.md`, `docs/ACCEPTANCE.md`)
  2. `impeccable` (Apache-2.0 — primary critique, Anti-Slop, and craft audit)
  3. `ui-ux-pro-max` (MIT — advisory UX & data visualization patterns)
  4. `web-design-guidelines` (MIT — accessibility, focus, touch, and interaction checks)
- Original `BRIEF.md`, `docs/DESIGN.md`, `docs/DATA.md`, and `research/original-rules/` remain preserved.
