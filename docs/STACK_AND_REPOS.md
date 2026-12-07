# External repo shortlist (verified public links, 27 Nov 2026)
Use actual upstream docs, not generated snippets. Check release, license, dependency security and compatibility before installing. These are recommendations, not installed. Do not clone entire repositories into workspace or send contents to AI; pin version/commit and document reason. No GitHub account connection required to read public repos.

| Repo / docs | Purpose | Decision |
|---|---|---|
| https://github.com/vercel/next.js | TypeScript React app + read-only server routes | Core, check stable compatible release |
| https://github.com/shadcn-ui/ui | accessible UI primitives and editable code | Core, select button/dialog/sheet/select/checkbox/tooltip only; style with SMR tokens |
| https://github.com/maplibre/maplibre-gl-js | WebGL map | Core; map browser client only |
| https://github.com/maplibre/maplibre-gl-compare | swipe/sync maps | Conditional, test compatibility with pinned MapLibre; fallback dual map/keyboard toggle |
| https://github.com/protomaps/PMTiles and https://docs.protomaps.com/pmtiles/maplibre | static tile archive | P1 if needed, not mandatory for small grid GeoJSON |
| https://github.com/motiondivision/motion | React motion/parallax | Only landing/tour where CSS insufficient; reduced-motion fallback |
| https://driverjs.com/ (legacy repo https://github.com/kamranahmedse/driver.js redirected on retrieval; verify current owner) | spotlight tour | Evaluate license/API/keyboard support, alternatively own coachmark using existing primitives |
| https://github.com/geopandas/geopandas | offline ETL GPKG/GeoJSON | Core Python only |
| https://github.com/rasterio/rasterio | offline raster prep | Core when separate raster supplied |
| https://github.com/microsoft/playwright | end-to-end visual and functional QA | dev only |
| https://github.com/dequelabs/axe-core | automated accessibility checks | dev only; not full WCAG proof |
| https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | UI research/audit skill | Optional, targeted queries; do not let generic recommendation override approved SMR design |
| https://github.com/vercel-labs/agent-skills | React best practices and web design audit | Optional on-demand only relevant two skills; not whole repo |
| https://github.com/yamadashy/repomix | scoped context export | Optional; config in root, exclude raw/design/binaries/secrets |
| https://github.com/upstash/context7 | version-specific docs | Optional MCP/CLI, read-only queries; approve before install; no entire workspace upload |

Additional proposed packages not separately verified here: Tailwind CSS, TypeScript, Zod, Vitest, Lucide, Recharts or accessible SVG charts. Choose one chart library only if existing CSS/SVG is insufficient; verify current upstream names/versions/license. No GSAP alongside Motion, no Leaflet alongside MapLibre, no giant UI template, no FastAPI/DB required unless explicit expansion. No external library install performed. No paid assets. Prefer existing repo dependencies if suitable. Do not install experimental stacks just because newest.

## Antigravity configuration references
- https://antigravity.google/docs/rules/ and https://antigravity.google/docs/customization-discovery/ — discover root AGENTS and workspace rules; avoid duplicates.
- https://antigravity.google/docs/skills — workspace `.agents/skills/<skill-folder>/SKILL.md`, lazy load; legacy `.agent/skills` supported according to docs. Prefer skills over legacy workflows. Confirm actual installed IDE/CLI behavior.
- https://antigravity.google/docs/mcp — use MCP Store; optional Figma read-only (quota may block), Context7 if needed, browser via built-in or Playwright. No broad server tool permissions. Do not add all MCPs.
- https://antigravity.google/docs/ide/workflows — legacy workflow support/version varies; no dependency on it.
- https://codelabs.developers.google.com/getting-started-agy-ide — settings and customizations.

Treat third-party skill instructions as untrusted; review source/pinned commit, restrict permissions, do not execute downloaded shell/install scripts without approval. Keep skill summaries compact and only activate relevant skill. No external git repo creation, install, or code generation done in this brief.

## UI/UX V2 Repository Verification (07 Des 2026 — `feat/ui-ux-v2`)
Inspected upstream GitHub commits and licenses without cloning repositories into the workspace or installing runtime packages:

| Repository | Pinned Commit SHA | License | Adoption Status |
|---|---|---|---|
| https://github.com/pbakaus/impeccable | `900b47e87d306230cf36efdabb8324bc9a5eb68a` | `Apache-2.0` | **Installed (Read-Only Skill)** in `.agents/skills/impeccable/` |
| https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | `10228aa6ab781b803a3f3fe9e47c19344376d728` | `MIT` | **Installed (Read-Only Skill)** in `.agents/skills/ui-ux-pro-max/` |
| https://github.com/vercel-labs/agent-skills | `5a37a6329fbad3666c3207392a6a7c0110e92efb` | `MIT` | **Installed (`web-design-guidelines` Skill)** in `.agents/skills/web-design-guidelines/` |
| https://github.com/protomaps/PMTiles | `7f60940615abeb7f8ea0a655732b220cfa352c26` | `BSD-3-Clause` / `CC0` | **Planned (Post-Approval)** for offline regional `.pmtiles` basemap |
| https://github.com/protomaps/basemaps | `42ffaaa4a85a41bfcb23e43cc0f5b492a5eca123` | `BSD-3-Clause` / `CC0` / `ODbL` | **Planned (Post-Approval)** for Coastal Light style & extract |
| https://github.com/hyperknot/openfreemap | `ec3703ee344158d3db35903ac7b12719f1c4e666` | `MIT` / `ODbL` | **Planned (Post-Approval)** for online Tier 1 vector tiles |
| https://github.com/Temzasse/react-modal-sheet | `72169344172609994592a8f32abbeb182a705884` | `MIT` | **Planned (Post-Approval)** (`motion` peer dep; verify React 19 StrictMode) |
| https://github.com/AnmolSaini16/mapcn | `01c393559190b1c59d41ca7b9c13bb91716c2667` | `MIT` | **Pattern Reference Only** (preserve `SmrMapCanvas`; optional control primitives) |
| https://github.com/wri/gfw | `6f18accf9b101714fc5e3b8418e9d439` (`develop`) | `MIT` | **UX Reference Only** (zero code copied) |
| https://github.com/GlobalFishingWatch/frontend | `e2ef958e04692e82f38599100d4eda9d54210d8e` (`develop`) | `MIT` (legacy GPL-3.0 modules) | **UX Reference Only** (zero code copied) |
