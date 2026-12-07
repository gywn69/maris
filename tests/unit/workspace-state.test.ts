import { describe, expect, it } from "vitest";
import {
  buildCategoryColorExpression,
  buildDisagreementFilterExpression,
  buildGridLineWidthExpression,
  buildUnitFilterExpression,
  createOfflineMapStyle,
} from "@/lib/geo/map-style";
import {
  DEFAULT_WORKSPACE_STATE,
  extractUnitScale,
  parseWorkspaceSearchParams,
  serializeWorkspaceSearchParams,
} from "@/lib/geo/workspace-state";

describe("Workspace URL state & MapLibre expression helpers", () => {
  it("extracts analytical scale from canonical unit IDs and rejects invalid IDs", () => {
    expect(extractUnitScale("KK_150_975_33185")).toBe(150);
    expect(extractUnitScale("TB_300_980_33197")).toBe(300);
    expect(extractUnitScale("TB_600_490_16598")).toBe(600);
    expect(extractUnitScale("TB_999_10_10")).toBeNull();
    expect(extractUnitScale("../manifest")).toBeNull();
  });

  it("defaults to 300 m absolute SMR23 baseline when search params are empty", () => {
    const { state, scaleMismatchUnit } = parseWorkspaceSearchParams(
      new URLSearchParams("")
    );
    expect(state).toEqual(DEFAULT_WORKSPACE_STATE);
    expect(scaleMismatchUnit).toBeNull();
    expect(serializeWorkspaceSearchParams(state)).toBe("");
  });

  it("round-trips active village, model, comparison, and matching unit ID", () => {
    const raw = new URLSearchParams(
      "desa=Tanjung+Bunga&model=GMW23&category=ASSET_REVIEW&unit=TB_300_980_33197&compare=1&compareLayout=side_by_side"
    );
    const { state, scaleMismatchUnit } = parseWorkspaceSearchParams(raw);
    expect(scaleMismatchUnit).toBeNull();
    expect(state.desa).toBe("Tanjung Bunga");
    expect(state.model).toBe("GMW23");
    expect(state.category).toBe("ASSET_REVIEW");
    expect(state.unit).toBe("TB_300_980_33197");
    expect(state.compare).toBe(true);
    expect(state.compareLayout).toBe("side_by_side");

    const serialized = serializeWorkspaceSearchParams(state);
    const reparsed = parseWorkspaceSearchParams(new URLSearchParams(serialized));
    expect(reparsed.state).toEqual(state);
  });

  it("clears cross-scale unit ID and flags scaleMismatchUnit instead of silently keeping stale ID", () => {
    const raw = new URLSearchParams("scale=150&unit=TB_300_980_33197");
    const { state, scaleMismatchUnit } = parseWorkspaceSearchParams(raw);
    expect(state.scale).toBe(150);
    expect(state.unit).toBeNull();
    expect(scaleMismatchUnit).toBe("TB_300_980_33197");
  });

  it("parses and serializes sensitivity scenario only at 300 m baseline scale", () => {
    const ok = parseWorkspaceSearchParams(new URLSearchParams("scale=300&scenario=S118"));
    expect(ok.state.scenario).toBe("S118");
    expect(serializeWorkspaceSearchParams(ok.state)).toBe("scenario=S118");

    const wrongScale = parseWorkspaceSearchParams(new URLSearchParams("scale=150&scenario=S118"));
    expect(wrongScale.state.scenario).toBeNull();
    expect(serializeWorkspaceSearchParams(wrongScale.state)).toBe("scale=150");
  });

  it("builds offline MapLibre style without external glyph or tile URLs", () => {
    const style = createOfflineMapStyle();
    expect(style.version).toBe(8);
    expect((style as unknown as Record<string, unknown>).glyphs).toBeUndefined();
    expect((style as unknown as Record<string, unknown>).sprite).toBeUndefined();
    expect(Object.keys(style.sources)).toHaveLength(0);
  });

  it("builds deterministic category color and filter expressions", () => {
    const colorExpr = buildCategoryColorExpression("SMR23");
    expect(colorExpr[0]).toBe("match");
    expect(colorExpr[1]).toEqual(["get", "SMR23"]);

    expect(buildUnitFilterExpression("ALL", "SMR23", null)).toBeNull();
    expect(buildUnitFilterExpression("Kuala Karang", "SMR23", null)).toEqual([
      "==",
      ["get", "desa"],
      "Kuala Karang",
    ]);
    expect(
      buildUnitFilterExpression("Tanjung Bunga", "GMW23", "ASSET_REVIEW")
    ).toEqual([
      "all",
      ["==", ["get", "desa"], "Tanjung Bunga"],
      ["==", ["get", "GMW23"], "ASSET_REVIEW"],
    ]);

    const diffFilter = buildDisagreementFilterExpression("SMR23", "CGMD23");
    expect(diffFilter).toEqual([
      "all",
      ["==", ["get", "adequate"], true],
      ["!=", ["get", "SMR23"], ["get", "CGMD23"]],
    ]);

    const widthExpr = buildGridLineWidthExpression("SMR23");
    expect(widthExpr[0]).toBe("interpolate");
  });

  it("round-trips basemap selection and disagreement highlight state cleanly", () => {
    const parsed = parseWorkspaceSearchParams(
      new URLSearchParams("basemap=terang&compare=1&diffOnly=1")
    );
    expect(parsed.state.basemap).toBe("terang");
    expect(parsed.state.compare).toBe(true);
    expect(parsed.state.compareLeftModel).toBe("SMR23");
    expect(parsed.state.compareRightModel).toBe("CGMD23");
    expect(parsed.state.highlightDiffOnly).toBe(true);

    const serialized = serializeWorkspaceSearchParams(parsed.state);
    expect(serialized).toContain("basemap=terang");
    expect(serialized).toContain("diffOnly=1");
  });
});
