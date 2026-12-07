# DESIGN.md — SMR UI/UX V2 Design Direction

> Preserves [docs/DESIGN.md](docs/DESIGN.md) and [research/original-rules/](research/original-rules/) as foundational history while establishing the V2 Anti-Slop and spatial craft specification for `feat/ui-ux-v2`.

## 1. Locked Brand Identity
- **Logo**: Exact approved raster `public/brand/Logo_SMR.png` (`40x48` aspect ratio, flat artwork, zero glow or vector approximation).
- **Brand Palette (Coastal Systems)**:
  - Deep Ocean Ink: `#102F3A` (primary text & dark hero ground)
  - Tidal Teal: `#176B70` (hover `#13595D`, deep `#115559` — single primary action accent)
  - Mangrove Green: `#58A68C` (secondary natural accent)
  - Estuary Mist: `#B7D5CB` (subtle borders & light oceanic tints)
  - Coastal Cloud: `#F4F7F6` (base surface & opaque fallback)
- **Screening Category Swatches (Never interpret as hazard/risk)**:
  - Perlu pemeriksaan aset: `#A94343` (surface `#FCF1F1`, ink `#732424`, inner circle dot)
  - Perlu pemeriksaan habitat: `#2D806C` (surface `#EEF7F4`, ink `#195446`, vertical bar)
  - Bukti belum kuat atau berbeda: `#C99A43` (surface `#FCF7EC`, ink `#6E4E12`, horizontal bar)
  - Data belum cukup: `#858C95` (surface `#F2F4F6`, ink `#3D444D`, rotated diamond)
  - Tidak ada indikasi dalam skrining: `#D8E1DF` (border `#6E827E`, ink `#244854`)
- **Typography**:
  - **Plus Jakarta Sans** (`400/500/600/700`, self-hosted WOFF2) for all UI headings, controls, and prose.
  - **IBM Plex Mono** (`400/500`, self-hosted WOFF2) **strictly selective** for unit IDs (`TB_300_980_33197`), coordinates, `EPSG` codes, and tabular numeric columns (`.smr-tabular`). Never use monospace for section kickers, headings, or narrative copy.
  - Minimum readable scale: `14px` body, `13–14px` controls, `12–13px` supporting captions (no `<12px` body text).

## 2. Anti-Slop Dials & Visual Principles
- **Surface Modes & Dials**:
  - **Landing (`/`) — Persuade / Editorial**: `ENERGY 2` (confident, grounded in real Teluk Pakedai imagery), `RHYTHM 3` (varied section compositions — never repeated identical card grids), `MOTION 2–3` (GPU-composited subtle scroll depth + `prefers-reduced-motion` static fallback).
  - **Map Workspace (`/peta`) — Operate**: `ENERGY 1` (calm spatial precision), `RHYTHM 1` (map dominates >= 80% viewport), `MOTION 2` (short user-triggered camera flies + sheet snap transitions only).
  - **Analytical Routes (`/ringkasan`, `/analisis`, `/ekonomi`, `/verifikasi`, `/tentang`) — Read / Operate**: `ENERGY 1`, `RHYTHM 2` (varied typographic strips, interactive charts, and tables), `MOTION 1` (crisp hover/focus states).
- **No Global Footer Bar**: Maintain zero site-wide footer across all routes; keep compact, unobstructed MapLibre attribution on `/peta`.

## 3. Purposeful Glassmorphism (Dose-Capped)
- Apply `backdrop-filter: blur(...) saturate(114%)` **only** on floating chrome layered directly over the live MapLibre canvas (`Nav`, `Top Search/Control Pill`, `Collapsible Left Layer Rail`, `On-Demand Right Inspector`, `Tour Coachmark`).
- Non-map content pages (`/ringkasan`, `/analisis`, `/ekonomi`, `/verifikasi`, `/tentang`) use crisp matte `#FFFFFF` and `#F4F7F6` surfaces with `1px` `rgba(16,47,58,0.12)` structural borders — zero decorative glass blur over solid backgrounds.
- Preserve `Kontras Padat` (`#F4F7F6` opaque fallback) and `@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)`.

## 4. Badge, Card & Copy Discipline
- **Zero Eyebrow Pill Stacks**: Never place multiple pill badges above an `<h1>`. Limit page-level status to **at most 1 compact inline indicator** (e.g., `Status validasi: Tunda (HOLD)`), integrating scope/date into clean typographic subtitle metadata.
- **Reduced Card Density**: Replace uniform 3–5 KPI card grids with hairline-divided typographic metric strips (`divide-x` / `border-y`) and reserve bordered containers for genuinely interactive modules.
- **Human-First Indonesian + 3-Layer Progressive Disclosure**:
  1. *Default Surface*: Plain Indonesian verdict, geographic context, and next human action (no raw stage codes `Stage 6E/6F/6G` or `A*f*Y*P*H` formulas in primary titles).
  2. *Contextual Controls*: Village, model, resolution (`150 / 300 / 600 m`), and layer toggles; advanced rule protocol (`Absolut / Relatif`) nested in a filter popover with indicator only when non-default.
  3. *Technical Accordion*: Expandable `Data teknis & asal data` holding unit IDs, pixel counts, NDVI medians, `EPSG:32749`, `Stage` provenance, and `NOT_AUTHORIZED` / `HOLD` audit codes.
- **Copy Hygiene**: Never use em dashes (`—`) in Indonesian UI text; use commas, periods, colons, or parentheses.

## 5. Spatial & Mobile Ergonomics
- **Full Geographic Basemap + Offline Regional Fallback**: Replace the `#D4E6E2` void with a muted **Coastal Light** vector basemap (online OpenFreeMap -> offline regional Kalbar/Teluk Pakedai `.pmtiles` -> lightweight Kalbar GeoJSON fallback) with soft outside-pilot dimming so screening units read immediately in regional context.
- **Desktop Map-First (`/peta`)**: Collapsible `300px` left rail; **on-demand `360px` right inspector closed by default** until unit selection or search.
- **Mobile Map-First (`390×844`)**: Single `52px` floating top search/menu pill + 3-snap-point draggable bottom sheet (`[0.13, 0.48, 0.90]` via `react-modal-sheet` + accessible keyboard snap buttons) leaving >= 75% map visible on load, `>= 44×44px` tap targets, unobstructed scale bar, and collapsible attribution chip.
- **Zero-Count-Safe Loading States**: Never display `0`, `0 unit`, or `0,00 ha` in legend rows, summary counters, or charts while async data is loading; render neutral skeleton bars or `Memuat…` placeholders until resolved.
