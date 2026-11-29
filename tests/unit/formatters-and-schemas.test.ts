import { describe, expect, it } from "vitest";
import {
  escapeCsvCell,
  formatAreaHa,
  formatCurrencyIdr,
  formatIsoDateId,
  formatNumberId,
  formatPercentId,
  NULL_MONETARY_LABEL,
  serializeCsv,
  UNKNOWN_VALUE_LABEL,
} from "@/lib/formatters";
import {
  ScenarioIdSchema,
  ScaleSchema,
  UnitIdSchema,
  UnitsQuerySchema,
} from "@/lib/schemas";

describe("Deterministic id-ID formatters & null semantics", () => {
  it("formats numbers and areas in id-ID locale and distinguishes unit vs nominal ha", () => {
    expect(formatNumberId(6181.677464)).toBe("6.181,68");
    expect(formatNumberId(0.820323, { minimumFractionDigits: 3, maximumFractionDigits: 3 })).toBe("0,820");
    expect(formatNumberId(0)).toBe("0");
    expect(formatNumberId(null)).toBe(UNKNOWN_VALUE_LABEL);
    expect(formatNumberId(undefined)).toBe(UNKNOWN_VALUE_LABEL);

    expect(formatAreaHa(9, { areaType: "unit" })).toBe("9,00 ha (unit terpotong)");
    expect(formatAreaHa(0.09, { areaType: "nominal" })).toBe("0,09 ha (raster nominal)");
    expect(formatPercentId(69.830321)).toBe("69,83%");
  });

  it("formats IDR currency proxies and preserves null without fabricating Rp0", () => {
    expect(formatCurrencyIdr(null)).toBe(NULL_MONETARY_LABEL);
    expect(formatCurrencyIdr(204453140.92)).toBe("Rp204,45 juta");
    expect(formatCurrencyIdr(2620447119.5)).toBe("Rp2,62 miliar");
    expect(formatCurrencyIdr(500000)).toBe("Rp500.000");
  });

  it("formats ISO dates deterministically in Indonesian without timezone drift", () => {
    expect(formatIsoDateId("2026-11-27")).toBe("27 November 2026");
    expect(formatIsoDateId(null)).toBe(UNKNOWN_VALUE_LABEL);
  });

  it("neutralizes CSV formula injection while keeping negative numbers and null empty", () => {
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(-0.267)).toBe("-0.267");
    expect(escapeCsvCell("-0.267")).toBe("-0.267");
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+SUM(A1:A5)")).toBe("'+SUM(A1:A5)");
    expect(escapeCsvCell("@IMPORTXML()")).toBe("'@IMPORTXML()");
    expect(escapeCsvCell("-2+3+cmd")).toBe("'-2+3+cmd");

    const csv = serializeCsv(["id", "note", "val"], [
      { id: "TB_300_980_33197", note: "=HYPERLINK(\"http://evil\")", val: null },
    ]);
    expect(csv).toContain("\"'=HYPERLINK(\"\"http://evil\"\")\"");
    expect(csv.trimEnd().endsWith(",")).toBe(true);
  });
});

describe("Zod validation schemas & path traversal guards", () => {
  it("accepts valid scale, unit ID, and scenario IDs and rejects traversal or out-of-range inputs", () => {
    expect(ScaleSchema.parse("150m")).toBe(150);
    expect(ScaleSchema.parse("300")).toBe(300);
    expect(() => ScaleSchema.parse("450")).toThrow();

    expect(UnitIdSchema.parse("TB_300_980_33197")).toBe("TB_300_980_33197");
    expect(() => UnitIdSchema.parse("../../etc/passwd")).toThrow();
    expect(() => UnitIdSchema.parse("TB_300_980_33197.json")).toThrow();

    expect(ScenarioIdSchema.parse("S001")).toBe("S001");
    expect(ScenarioIdSchema.parse("S243")).toBe("S243");
    expect(() => ScenarioIdSchema.parse("S000")).toThrow();
    expect(() => ScenarioIdSchema.parse("S244")).toThrow();
    expect(() => ScenarioIdSchema.parse("../S001")).toThrow();

    const parsed = UnitsQuerySchema.parse({ desa: "Tanjung Bunga", model: "GMW23" });
    expect(parsed.scale).toBe(300);
    expect(parsed.protocol).toBe("absolute");
  });
});
