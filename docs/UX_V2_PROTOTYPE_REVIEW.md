# SMR UX.3 — High-Fidelity Prototype & Esri Basemap Review

> **Branch**: `feat/ui-ux-v2` (from preserved `main` checkpoint `2a4ad65`)  
> **Scope**: Isolated visual prototypes under `/ux-v2-prototype/*` and `review-screenshots/ux-v2-prototype/` only. Production routes, API contracts, `research-snapshot-2026-11-27-r2`, `package.json`, `pnpm-lock.yaml`, and `dist/SMR-GEOSAC2027-v1.0.0-rc.1-local/` remain untouched.

---

## 1. Rendered Deliverables

All PNG screenshots were captured via headless Chrome (`channel: "chrome"`, WebGL enabled) against a live local Next.js server rendering real validated dataset payloads (`research-snapshot-2026-11-27-r2`) and live Esri ArcGIS Online basemap tiles (`635/635` tile requests HTTP `200`, `0` failed tiles, `0` console errors, `0` horizontal overflow):

| # | Screen | Viewport | File |
|---:|---|---|---|
| 1 | Desktop cinematic landing (plus full scroll & mobile `390×844`) | `1440×900` | [01_landing_desktop_1440x900.png](../review-screenshots/ux-v2-prototype/01_landing_desktop_1440x900.png), [01b_landing_desktop_full_1440.png](../review-screenshots/ux-v2-prototype/01b_landing_desktop_full_1440.png), [01c_landing_mobile_390x844.png](../review-screenshots/ux-v2-prototype/01c_landing_mobile_390x844.png) |
| 2 | Desktop WebGIS default exploration | `1440×900` | [02_webgis_desktop_exploration_1440x900.png](../review-screenshots/ux-v2-prototype/02_webgis_desktop_exploration_1440x900.png) |
| 3 | Mobile WebGIS exploration (3-snap sheet collapsed) | `390×844` | [03_webgis_mobile_exploration_390x844.png](../review-screenshots/ux-v2-prototype/03_webgis_mobile_exploration_390x844.png) |
| 4 | Mobile selected-location bottom sheet (`TB_300_980_33197`) | `390×844` | [04_webgis_mobile_selected_sheet_390x844.png](../review-screenshots/ux-v2-prototype/04_webgis_mobile_selected_sheet_390x844.png) |
| 5 | Desktop selected-location inspector (`TB_300_980_33197`) | `1440×900` | [05_webgis_desktop_inspector_1440x900.png](../review-screenshots/ux-v2-prototype/05_webgis_desktop_inspector_1440x900.png) |
| 6 | Desktop comparison mode (`Gabungan SMR` vs `CGMD 2023`) | `1440×900` | [06_webgis_desktop_comparison_1440x900.png](../review-screenshots/ux-v2-prototype/06_webgis_desktop_comparison_1440x900.png) |
| 7 | Visual basemap gallery selector | `1440×900` | [07_basemap_gallery_desktop_1440x900.png](../review-screenshots/ux-v2-prototype/07_basemap_gallery_desktop_1440x900.png) |
| 8 | Side-by-side Esri World Imagery vs Light Gray Canvas | `1440×900` | [08_esri_imagery_vs_lightgray_1440x900.png](../review-screenshots/ux-v2-prototype/08_esri_imagery_vs_lightgray_1440x900.png) |
| 9 | Visual contact sheet | `2200×960` | [09_contact_sheet_ux_v2.png](../review-screenshots/ux-v2-prototype/09_contact_sheet_ux_v2.png) |

---

## 2. Esri Basemap Feasibility, Compatibility & Teluk Pakedai Evaluation

### 2.1 Compatibility & Authentication Status
- **MapLibre Engine**: Preserved `maplibre-gl` `6.20.0` with `/vendor/maplibre-gl-worker.mjs`.
- **Modern Vector Plugin (`@esri/maplibre-arcgis`)**: Supports `maplibre-gl` `~5.x || ~6.x` via `BasemapStyle.applyStyle(map, { style, token })` for `arcgis/imagery`, `arcgis/light-gray`, `arcgis/topographic`, and `arcgis/dark-gray`, and injects required "Powered by Esri" attribution automatically. **However**, `NEXT_PUBLIC_ARCGIS_API_KEY` is currently unset in this repository and `@esri/maplibre-arcgis` requires an active ArcGIS Location Platform API key / token (`premium:user:basemaps`).
- **UX.3 Live Prototype Implementation**: Uses official public ArcGIS Online raster tile services (`World_Imagery`, `Reference/World_Boundaries_and_Places`, `Canvas/World_Light_Gray_Base/Reference`, `World_Topo_Map`, `Canvas/World_Dark_Gray_Base/Reference`) directly in MapLibre `StyleSpecification` with explicit source attribution and **zero bulk caching/downloading**. All 7 endpoints returned HTTP `200` at Teluk Pakedai (`z=12, y=2052, x=3289`).
- **Three-Tier Offline Architecture Preserved**: Online Esri basemaps are strictly contextual geography; Sentinel-2 2025/2026 remains the sole scientific temporal imagery. Offline portable builds (`START_SMR.bat`) must never silently request Esri URLs and will continue using Tier 2 regional `.pmtiles` (`<= 10 MB` optimization target) + Tier 3 local Kalbar GeoJSON context.

### 2.2 Visual Evaluation at Teluk Pakedai (Kuala Karang & Tanjung Bunga)
Observed directly in `02_webgis_desktop_exploration_1440x900.png` and `08_esri_imagery_vs_lightgray_1440x900.png`:
- **Imagery Quality (`World_Imagery`)**: High-resolution coastal land-cover texture clearly resolves Sungai Kapuas Kecil river channels, estuarine mudflats, agricultural parcel grids east of Tanjung Bunga, and dense coastal forest. Small scattered cumulus clouds exist over parts of Kuala Karang in the Esri basemap mosaic, reinforcing why Sentinel-2 annual composites remain the scientific evidence layer.
- **Labels & Geography**: `World_Boundaries_and_Places` renders `"Kapuas"` along the main river bend, while village-level labels (`Desa Tanjung Bunga`, `Desa Kuala Karang`) are absent from Esri's reference overlay at zoom `11` and are provided by SMR's own `VILLAGE_LABEL_MARKERS`.
- **Esri Light Gray Canvas (`08` right pane)**: Renders a clean neutral ground with clear Kapuas river channel and estuarine coastline, giving maximal figure-ground contrast for `#A94343` (`Periksa aset`), `#2D806C` (`Periksa habitat`), and `#C99A43` (`Bukti lemah / berbeda`) polygons.
- **Polygon Readability**: Lowering `NO_SIGNAL` opacity to `0.08` on satellite/dark basemaps and `0.14` on Light Gray prevents milky occlusion over satellite textures while keeping priority cells unmistakable.

---

## 3. Component & Reference Repository Adoption Decisions

| Candidate | Decision | Rationale |
|---|---|---|
| `@esri/maplibre-arcgis` | **Defer package install until UX.4+ (conditional on API key)** | Requires referer-restricted `NEXT_PUBLIC_ARCGIS_API_KEY`; UX.3 proved public Esri raster layers work cleanly inside native MapLibre `6.20.0` without altering `package.json`. |
| `Temzasse/react-modal-sheet` | **Pattern adopted via lightweight custom `MobileSnapSheet`** | Built a zero-dependency React 19 StrictMode-safe 3-snap (`0.13 / 0.48 / 0.90`) non-modal sheet (`mobile-snap-sheet.tsx`) with pointer drag + WCAG 2.5.7 keyboard/button snap controls (`Ringkas`, `Sedang`, `Penuh`). Avoids adding `motion` peer dependency unless smoother spring physics are requested in UX.4+. |
| `AnmolSaini16/mapcn` | **Pattern reference only** | Adopted compact floating control bar spacing and hover mini-tooltip geometry without replacing `SmrMapCanvas`. |
| `wri/gfw` & `GlobalFishingWatch/frontend` | **UX reference only** | Adopted collapsible legend rail + on-demand entity inspector + clean horizontal split bar pattern; avoided Emotion, Deck.gl, and legacy GPL-3.0 modules. |
| `protomaps/PMTiles` & `basemaps` | **Retained for UX.4+ offline tier** | Needed for offline portable release (`START_SMR.bat`) alongside local fonts/glyphs without hitting Esri online. |

---

## 4. Impeccable Visual Critique of Rendered Screens

### Strengths Verified in Screenshots
- **Map Dominance & Framing (`02`, `03`)**: Desktop default exploration keeps `~83%` of the `1440×900` canvas open (right inspector hidden until unit selection; compact `264px` content-fit legend card; single `52px` glass header). Mobile `390×844` keeps `~76%` of the viewport unobstructed above the `13%` collapsed sheet.
- **Real Glass Material Depth (`02`, `05`, `07`)**: `backdrop-filter: blur(20–24px) saturate(130%)` over live satellite river bends and forest canopy reads as genuine frosted coastal glass with crisp `#102F3A` ink contrast.
- **Human-First Progressive Disclosure (`04`, `05`)**: Both mobile sheet and desktop inspector lead with `Desa Tanjung Bunga`, `Perlu pemeriksaan aset`, plain-Indonesian cause/action copy, consensus strip, `0,82 -> 0,55` NDVI shift, and `Perkebunan (RBI): 8,97 ha`, keeping `TB_300_980_33197`, `EPSG`, and `NOT_AUTHORIZED` inside the collapsed `Detail teknis & sumber data` accordion.
- **Zero-Count-Safe Loading**: Verified via `?loading=1` (`loadingZeroCountLeak: false`): legend rows render shimmer bars and `Memuat petak skala 300 m…` instead of `0`.

### Polish Fixes Applied During UX.3 Inspection
1. Fixed `Hero` MapLibre `.maplibregl-map { position: relative }` override in `landing-v2-prototype.tsx` so Esri coastal imagery fills 100% of the `1440×900` and `390×844` hero behind the navbar and headline.
2. Replaced non-standard Tailwind opacity modifiers (`/82`, `/92`, `/8`, `/12`) with valid utilities so attribution pills and segmented tabs render with crisp contrast.
3. Fixed stale GeoJSON closure in `basemap-compare-harness.tsx` (`08`) so all `792` screening units render on both Esri Imagery and Light Gray Canvas.
4. Widened the desktop basemap gallery popover (`416px`) and trigger (`76px`) in `basemap-gallery.tsx` (`07`) so `Peta terang`, `Topografi`, `Peta gelap`, and `Satelit` display without truncation.

### Non-Functional Prototype Interactions (Disclosed Explicitly)
- `Tur` / guided tour button links to existing `/peta?tour=1` (no V2 coachmark overlay built in UX.3).
- Analytical links (`Ringkasan`, `Analisis`, `Ekonomi`, `Verifikasi`, `Tentang`) navigate to existing V1 production pages; those 5 routes are untouched in UX.3.
- Offline `.pmtiles` fallback is architectural only in UX.3 (live Esri tiles used for online prototype verification).
- Compare mode in mobile `< 1024px` is scoped to desktop (`06`) in UX.3.

### Remaining Minor Visual Issues
- On `05` (`?unit=TB_300_980_33197`), `fitBounds` with `maxZoom: 12.8` frames the entire study area rather than zooming tightly onto the northeast corner of Tanjung Bunga (`zoom ~13.8`), making the selected unit highlight ring small at `1440×900`. Easily tuned in UX.4.
- On `04` (`390×844` medium sheet), the `Ringkasan bukti pendukung` heading sits right at the bottom edge of the `48dvh` sheet, inviting natural scroll.
- Small Esri base-layer clouds over southern Kuala Karang slightly soften green habitat contrast in `02` (users can switch in 1 click to `Peta terang`).

---

## 5. Decisions Requiring Owner Approval Before UX.4–UX.7
1. **Esri API Key vs Public Raster / OpenFreeMap**: Confirm whether an ArcGIS Location Platform referer-restricted `NEXT_PUBLIC_ARCGIS_API_KEY` will be provisioned for `@esri/maplibre-arcgis` vector styles in UX.4+, or whether online Tier 1 should use public ArcGIS Online raster tiles (`World_Imagery` + `Light_Gray_Canvas`) / OpenFreeMap Coastal Light.
2. **Mobile Sheet Implementation**: Approve keeping the zero-dependency custom `MobileSnapSheet` (`mobile-snap-sheet.tsx`) vs installing `react-modal-sheet` + `motion` in `package.json`.
3. **Production Rollout Scope (UX.4–UX.7)**: Confirm approval to promote the UX.3 WebGIS and Landing architecture into production `src/app/` routes and extend V2 decluttering to `/ringkasan`, `/analisis`, `/ekonomi`, `/verifikasi`, and `/tentang`.
