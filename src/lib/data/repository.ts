import fs from "node:fs/promises";
import path from "node:path";
import { DEFAULT_DATASET_VERSION } from "@/lib/data/version";
import type { ProtocolType, ScaleMeters } from "@/lib/schemas";

export { DEFAULT_DATASET_VERSION };

export class DatasetUnavailableError extends Error {
  public readonly code = "DATASET_UNAVAILABLE" as const;
  public readonly status = 503 as const;

  constructor(message = "Paket data publik belum tersedia. Jalankan skrip ETL terlebih dahulu sesuai panduan bootstrap.") {
    super(message);
    this.name = "DatasetUnavailableError";
  }
}

export class ResourceNotFoundError extends Error {
  public readonly code = "NOT_FOUND" as const;
  public readonly status = 404 as const;

  constructor(message: string) {
    super(message);
    this.name = "ResourceNotFoundError";
  }
}

const jsonCache = new Map<string, unknown>();

function getDatasetsRoot(): string {
  return path.resolve(process.cwd(), "public", "datasets");
}

function getActiveVersion(): string {
  const envVer = process.env.SMR_DATASET_VERSION?.trim();
  if (envVer && /^[a-zA-Z0-9._-]+$/.test(envVer)) {
    return envVer;
  }
  return DEFAULT_DATASET_VERSION;
}

/**
 * Safely resolves a path strictly inside `public/datasets/<version>` and blocks path traversal.
 */
function resolveSafeDatasetPath(...segments: string[]): string {
  const root = getDatasetsRoot();
  const versionDir = path.resolve(root, getActiveVersion());
  if (!versionDir.startsWith(root + path.sep)) {
    throw new DatasetUnavailableError("Konfigurasi versi dataset tidak valid.");
  }
  const target = path.resolve(versionDir, ...segments);
  if (target !== versionDir && !target.startsWith(versionDir + path.sep)) {
    throw new ResourceNotFoundError("Jalur sumber daya data tidak diizinkan.");
  }
  return target;
}

async function readVersionedJson<T>(relativeSegments: string[]): Promise<T> {
  const filePath = resolveSafeDatasetPath(...relativeSegments);
  const cacheKey = filePath;
  if (jsonCache.has(cacheKey)) {
    return jsonCache.get(cacheKey) as T;
  }

  let raw: string;
  try {
    raw = await fs.readFile(filePath, "utf-8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      // Distinguish whether the entire dataset version directory is missing (503) vs a specific item (404)
      const manifestPath = resolveSafeDatasetPath("dataset_manifest.json");
      try {
        await fs.access(manifestPath);
      } catch {
        throw new DatasetUnavailableError();
      }
      throw new ResourceNotFoundError("Data yang diminta tidak ditemukan pada versi dataset aktif.");
    }
    throw new DatasetUnavailableError("Gagal membaca berkas dataset terverifikasi.");
  }

  const parsed = JSON.parse(raw) as T;
  jsonCache.set(cacheKey, parsed);
  return parsed;
}

export interface DatasetManifest {
  dataset_version: string;
  release_date: string;
  crs: {
    authoritative_planar_crs: string;
    web_geojson_crs: string;
    axis_order: string;
    area_policy: string;
  };
  source_periods: Record<string, string>;
  available_layers: {
    decision_units: Record<string, unknown>;
    reference_vectors: Record<string, string>;
    imagery_overlays: Record<
      string,
      {
        id: string;
        webp_url: string;
        png_url: string;
        crs: string;
        bounds: [number, number, number, number];
        maplibre_coordinates: [[number, number], [number, number], [number, number], [number, number]];
        width: number;
        height: number;
        valid_pixels: number;
        label_id: string;
        attribution_id: string;
        caveat_id: string;
      }
    >;
    unavailable_layers: Array<{
      id: string;
      label_id: string;
      available: boolean;
      reason_id: string;
    }>;
  };
  scientific_hold_gates: Record<string, string>;
  generated_files_count: number;
  version_dir_total_files: number;
  public_datasets_total_files: number;
  generated_files_total_bytes: number;
}

export async function getDatasetManifest(): Promise<DatasetManifest> {
  return readVersionedJson<DatasetManifest>(["dataset_manifest.json"]);
}

export async function getPilotSummary(): Promise<Record<string, unknown>> {
  return readVersionedJson<Record<string, unknown>>(["summary.json"]);
}

export interface GeoJsonFeature {
  type: "Feature";
  id: string;
  properties: Record<string, unknown>;
  geometry: {
    type: string;
    coordinates: unknown;
  };
}

export interface GeoJsonFeatureCollection {
  type: "FeatureCollection";
  features: GeoJsonFeature[];
}

export async function getUnitsGeoJson(
  scale: ScaleMeters,
  protocol: ProtocolType
): Promise<GeoJsonFeatureCollection> {
  return readVersionedJson<GeoJsonFeatureCollection>(["units", `${scale}m`, `${protocol}.geojson`]);
}

export async function getUnitsDetailMap(
  scale: ScaleMeters,
  protocol: ProtocolType
): Promise<Record<string, Record<string, unknown>>> {
  return readVersionedJson<Record<string, Record<string, unknown>>>([
    "details",
    `units_${scale}m_${protocol}.json`,
  ]);
}

export async function getSingleUnitDetail(
  unitId: string,
  scale: ScaleMeters,
  protocol: ProtocolType
): Promise<Record<string, unknown>> {
  const detailsMap = await getUnitsDetailMap(scale, protocol);
  const record = detailsMap[unitId];
  if (!record) {
    throw new ResourceNotFoundError(
      `Unit spasial '${unitId}' tidak ditemukan pada skala ${scale} m (${protocol}).`
    );
  }
  return record;
}

export async function getScenariosIndex(): Promise<Record<string, unknown>> {
  return readVersionedJson<Record<string, unknown>>(["scenarios", "index.json"]);
}

export async function getScenarioById(scenarioId: string): Promise<Record<string, unknown>> {
  return readVersionedJson<Record<string, unknown>>(["scenarios", "by_id", `${scenarioId}.json`]);
}

export async function getEconomyContext(): Promise<Record<string, unknown>> {
  return readVersionedJson<Record<string, unknown>>(["economy", "context.json"]);
}

export async function getVerificationRegister(): Promise<{
  scope_separation_note_id: string;
  counts: Record<string, number>;
  baseline_asset_review_28: Array<Record<string, unknown>>;
  visual_crosscheck_44: Array<Record<string, unknown>>;
}> {
  return readVersionedJson(["verification", "register.json"]);
}

export function clearDatasetCacheForTests(): void {
  jsonCache.clear();
}
