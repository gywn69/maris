/** @type {import('next').NextConfig} */
const SNAPSHOT_DIR = "./public/datasets/research-snapshot-2026-11-27-r2";

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  outputFileTracingIncludes: {
    "/api/v1/manifest": [`${SNAPSHOT_DIR}/dataset_manifest.json`],
    "/api/v1/summary": [
      `${SNAPSHOT_DIR}/dataset_manifest.json`,
      `${SNAPSHOT_DIR}/summary.json`,
    ],
    "/api/v1/units": [
      `${SNAPSHOT_DIR}/dataset_manifest.json`,
      `${SNAPSHOT_DIR}/units/**/*.geojson`,
    ],
    "/api/v1/unit/[id]": [
      `${SNAPSHOT_DIR}/dataset_manifest.json`,
      `${SNAPSHOT_DIR}/details/*.json`,
    ],
    "/api/v1/scenarios": [
      `${SNAPSHOT_DIR}/dataset_manifest.json`,
      `${SNAPSHOT_DIR}/scenarios/index.json`,
    ],
    "/api/v1/scenarios/[id]": [
      `${SNAPSHOT_DIR}/dataset_manifest.json`,
      `${SNAPSHOT_DIR}/scenarios/by_id/*.json`,
    ],
    "/api/v1/economy": [
      `${SNAPSHOT_DIR}/dataset_manifest.json`,
      `${SNAPSHOT_DIR}/economy/context.json`,
    ],
    "/api/v1/verification": [
      `${SNAPSHOT_DIR}/dataset_manifest.json`,
      `${SNAPSHOT_DIR}/verification/register.json`,
    ],
    "/api/v1/export": [
      `${SNAPSHOT_DIR}/dataset_manifest.json`,
      `${SNAPSHOT_DIR}/details/*.json`,
      `${SNAPSHOT_DIR}/scenarios/by_id/*.json`,
      `${SNAPSHOT_DIR}/verification/register.json`,
      `${SNAPSHOT_DIR}/units/**/*.geojson`,
    ],
    "/peta": [
      `${SNAPSHOT_DIR}/dataset_manifest.json`,
      `${SNAPSHOT_DIR}/summary.json`,
      `${SNAPSHOT_DIR}/scenarios/index.json`,
    ],
    "/verifikasi": [
      `${SNAPSHOT_DIR}/dataset_manifest.json`,
      `${SNAPSHOT_DIR}/verification/register.json`,
      `${SNAPSHOT_DIR}/details/units_300m_absolute.json`,
    ],
  },
};

export default nextConfig;
