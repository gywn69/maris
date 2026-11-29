# SMR full-stack development brief
## 1. Product / tujuan
SMR mendukung prioritas pemeriksaan berbasis audit ketidakpastian untuk Nature-based Solutions, ekonomi hijau dan ketahanan pesisir di Teluk Pakedai. Pengguna utama masyarakat, pemerintah desa/dinas, peneliti dan pemangku kepentingan. Tugas: menemukan lokasi, memahami alasan kategori, membandingkan sumber/model, melihat sensitivitas, membaca konteks penghidupan dan mengekspor daftar pemeriksaan. Bukan rekomendasi intervensi otomatis atau penilaian legal/hazard. Bukti lapangan tidak tersedia. Gunakan pilot dua desa, jangan ekspansi ke 14 desa tanpa analisis baru.

## 2. Deliverables and routes
| Route | Prioritas | Kebutuhan |
|---|---|---|
| `/` | P0 | Landing 5 scene, logo, CTA langsung peta, scrollytelling parallax opsional; no forced intro |
| `/ringkasan` | P0 | Ringkasan dua desa, kategori, denominators, temuan utama, link ke filter peta |
| `/peta` | P0 | MapLibre map, desa/model/skala, layers, legenda, pencarian unit ID, detail lokasi, drawer mobile, export, query state/share URL |
| `/analisis` | P0/P1 | P0 synchronized swipe GMW/CGMD/SMR per unit; P1 sensitivity 243 scenarios, stability, common footprint, scale effect; label raw vs model correctly |
| `/ekonomi` | P1 | Gross rice scenario 25/50/100%, one harvest, conditional proxy; scale effect; cost/break-even illustration; no ROI |
| `/verifikasi` | P0 | 28 asset-review baseline, 27 P1 + 1 P1B, separate 44 visual crosscheck sample, filters, evidence atlas, export queue; no public status write |
| `/tentang` | P0 | Method, source links and dates, rule versions, limitations, glossary, attribution |
| `/peta?tour=1` | P0 | Optional 5-step tour + intro/end, real action-driven state, replay/skip/close, never imply approval |

## 3. Architecture decision (proposed; verify in phase 0)
Use a single Next.js TypeScript project with App Router. Server-render intro/metadata and summaries; map and tour client-only loaded on demand. React state + URL params; avoid global state library unless cross-route need measured. Tailwind/shadcn primitives for accessible controls, not template UI. CSS backdrop-filter with opaque fallback, CSS normal scrolling + Motion only for landing transitions. MapLibre GL JS with local GeoJSON source for MVP (2,962 max units per scale) and precomputed category styles; compare plugin or synchronized two maps only after compatibility test, alternative toggle and keyboard controls. Original raster never shipped as base64 or whole TIFF; Python ETL offline produce clipped licensed RGB previews, correctly projected tiles or georeferenced imagery (test bounds/projection and pixel masking); use PMTiles if justified by raster size, coverage, network or feature count; verify tile source and CORS/Range support. No pretend basemap; show attribution, year, legend, dates. No raw source overlay unless actual data exist. Use read-only API over immutable local versioned generated JSON/GeoJSON or indexed static files; no dynamic GDAL on serverless runtime. Separate per-unit detail from geometry; query validate via schema; return structured errors. Static artifacts can be cached by dataset version; `/api/v1` read-only endpoints if server needed, no database by default. Optional PostGIS + authenticated review in a later pilot if stakeholder requirements and consent/access policies are known. No account, realtime feed, AI runtime, geocoding paid service, or cloud DB in MVP. Deploy preview only upon explicit approval; Vercel or equivalent, test offline static fallback for contest demo.

## 4. Proposed directory layout (preserve existing repository if any)
```
src/app/                     # routes and API
src/components/{ui,layout,map,charts,tour}/
src/features/{overview,evidence,economy,verification}/
src/lib/{data,schemas,formatters,geo}/
src/styles/                   # design tokens + glass material
public/{brand,fonts,datasets}/ # generated public subset only
scripts/etl/                  # Python deterministic ETL
tests/{unit,integration,e2e}/
data/research/                 # immutable research files, ignored by git
research/                      # original guides and archive
 design/                       # Figma/design inputs, not production code
 docs/                         # short contracts and status
.agents/skills/                # on demand
```
Use package manager pnpm with lockfile; stable compatible versions, no blind `@latest`; Python virtual env + pinned requirements; don't bundle notebooks as runtime. `.env.example` with variable names only; never commit credentials. Build scripts should work locally; production use same snapshot manifest. Use strict TS, validated schema, import boundaries and deterministic locale `id-ID` and ISO dates. No duplication of rules across frontend/backend: canonical precomputed values, one formula module and one source manifest.

## 5. Plan of record — stage 7/8
| Phase | Deliverable | Gate |
|---|---|---|
| 0 | Audit input, design constraints, repo, licenses, deployment plan | Report and owner approval; no code changes |
| 1 | ETL, public subset, schema contracts, baseline golden tests | Data counts, ID joins, CRS and null semantics pass |
| 2 | UI foundation, tokens, logo, fonts, shell, responsive states | Visual review with design references; no broken nav; accessibility fallback |
| 3 | Peta Interaktif, layers, filtering, inspector, query URL | Real 3-scale data; select demo unit; consistency/export test |
| 4 | Ringkasan, Analisis P0, Verifikasi | Model swipe or accessible toggle, real records, no silent scope mixing |
| 5 | Landing + tour | 5 scenes, skip CTA, 7 states, keyboard/reduced motion, action-driven completion |
| 6 | Analisis P1 and Potensi Ekonomi | 243 scenarios, 2 scope protocols, area/value semantics, golden formulas |
| 7 | QA, accessibility, performance, error recovery, mobile | tests/screenshots at 1440,1280,768,390; report not assume pass |
| 8 | Handoff, demo, release | versioned dataset, local runbook, deployment approval, KTI consistent |

P0 is mandatory for demo; P1 next; P2 optional fullscreen export/print. Prioritize one vertical slice over blank routes. If time limited, deliver complete P0 and explicitly label missing P1; avoid empty navigation items. Research manuscript is separate Stage 8, no fabricating citations or results. Master lists internal draft 5 Dec and official KTI 19 Dec 2026 23:59 WIB; verify against original organizer guide. Do not automatically publish contest work (originality concerns).

## 6. Definition of done
All exposed routes work; all controls real; UI in Indonesian; actual data; stable version links; scientific HOLD visible; test and screenshot evidence; no full-page footer; no accessibility blockers found in audited flows; reproducible build/ETL. No claim of compliant WCAG or performance without measured results. `docs/ACCEPTANCE.md` is the detailed checklist. `docs/STATUS.md` must be updated after every phase.
