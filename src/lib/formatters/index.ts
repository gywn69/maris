/**
 * Deterministic `id-ID` formatters and CSV formula-injection sanitizer for SMR.
 * Preserves null vs zero semantics strictly: null/undefined never renders as 0.
 */

const INDONESIAN_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export const UNKNOWN_VALUE_LABEL = "Belum tercatat";
export const UNVERIFIED_STATUS_LABEL = "Menunggu survei";
export const NULL_MONETARY_LABEL = "Tanpa sawah baku pada cakupan ini (gunakan simulasi)";

/**
 * Sanitizes internal pipeline stage codes or placeholder tokens in dynamic dataset prose
 * for public-facing UI rendering without mutating raw dataset files or API payloads.
 */
export function humanizePublicCopy(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/\bStage\s*6E\s*\/\s*6F\.1\b/gi, "skrining dasar")
    .replace(/\bStage\s*6E\.5\b/gi, "pemeriksaan citra komposit")
    .replace(/\bStage\s*6E\b/gi, "skrining dasar")
    .replace(/\bStage\s*6F\.1\b/gi, "perbandingan sumber peta")
    .replace(/\bStage\s*6F\.2\b/gi, "uji sensitivitas")
    .replace(/\bStage\s*6F\.3\b/gi, "analisis ukuran petak")
    .replace(/\bStage\s*6B\s*V2\b/gi, "komposit satelit tahunan")
    .replace(/\bStage\s*6D\b/gi, "agregasi petak")
    .replace(/\bStage\s*6G\b/gi, "model ekonomi sawah")
    .replace(/\bStage\s*5C\b/gi, "analisis garis pantai")
    .replace(/\bStage\s*5\b/gi, "piksel sumber 30 m")
    .replace(/\b6E\.5\b/g, "citra komposit")
    .replace(/\b6B\s*V2\b/gi, "komposit tahunan")
    .replace(/\b6D\b/g, "ringkasan petak")
    .replace(/\b6G\b/g, "ekonomi sawah")
    .replace(/berstatus\s+HOLD\s*\(null\)/gi, "disajikan dalam simulasi skenario")
    .replace(/Status\s+HOLD\s*\(null\)/gi, "Simulasi skenario")
    .replace(/\(HOLD\)/gi, "(tahap survei)")
    .replace(/\bHOLD\b/g, "tahap pra-intervensi")
    .replace(/\bNOT_AUTHORIZED\b/g, "tahap pra-intervensi")
    .replace(/\bPENDING\b/g, "menunggu survei lapangan")
    .replace(/\bUNKNOWN\b/g, "komposit tahunan")
    .replace(/\s*\((?:net_income_idr|local_npv_idr|avoided_loss_idr)\)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function isNullishOrNaN(value: number | null | undefined): value is null | undefined {
  return value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(value);
}

export function formatNumberId(
  value: number | null | undefined,
  options: { minimumFractionDigits?: number; maximumFractionDigits?: number; fallback?: string } = {}
): string {
  const { minimumFractionDigits = 0, maximumFractionDigits = 2, fallback = UNKNOWN_VALUE_LABEL } = options;
  if (isNullishOrNaN(value)) {
    return fallback;
  }
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(value);
}

export function formatAreaHa(
  value: number | null | undefined,
  options: { digits?: number; areaType?: "unit" | "nominal"; fallback?: string } = {}
): string {
  const { digits = 2, areaType, fallback = UNKNOWN_VALUE_LABEL } = options;
  if (isNullishOrNaN(value)) {
    return fallback;
  }
  const formatted = formatNumberId(value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  if (areaType === "nominal") {
    return `${formatted} ha (raster nominal)`;
  }
  if (areaType === "unit") {
    return `${formatted} ha (unit terpotong)`;
  }
  return `${formatted} ha`;
}

export function formatPercentId(
  value: number | null | undefined,
  digits = 2,
  fallback = UNKNOWN_VALUE_LABEL
): string {
  if (isNullishOrNaN(value)) {
    return fallback;
  }
  const formatted = formatNumberId(value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${formatted}%`;
}

export function formatCurrencyIdr(
  value: number | null | undefined,
  options: { compact?: boolean; fallback?: string } = {}
): string {
  const { compact = true, fallback = NULL_MONETARY_LABEL } = options;
  if (isNullishOrNaN(value)) {
    return fallback;
  }
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";

  if (compact && abs >= 1_000_000_000) {
    const billions = formatNumberId(abs / 1_000_000_000, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${sign}Rp${billions} miliar`;
  }
  if (compact && abs >= 1_000_000) {
    const millions = formatNumberId(abs / 1_000_000, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${sign}Rp${millions} juta`;
  }
  const whole = formatNumberId(Math.round(abs), {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return `${sign}Rp${whole}`;
}

export function formatIsoDateId(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return UNKNOWN_VALUE_LABEL;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) {
    return isoDate;
  }
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = INDONESIAN_MONTHS[monthIdx];
  if (!monthName || day < 1 || day > 31) {
    return isoDate;
  }
  return `${day} ${monthName} ${year}`;
}

/**
 * Escapes a single CSV field following RFC 4180 and neutralizes spreadsheet formula injection
 * (`=`, `+`, `-`, `@`, tab, CR) while keeping genuine negative numbers intact and preserving null as empty string.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }

  let str = String(value);
  const isStrictNegativeNumber = /^-\d+(\.\d+)?$/.test(str);
  if (!isStrictNegativeNumber && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeCsv(headers: readonly string[], rows: ReadonlyArray<Record<string, unknown>>): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(",");
  const bodyLines = rows.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(","));
  return [headerLine, ...bodyLines].join("\r\n") + "\r\n";
}
