import type { NextRequest } from "next/server";
import { getDatasetManifest, getScenarioById } from "@/lib/data/repository";
import { handleApiError, jsonSuccess, searchParamsToObject } from "@/lib/data/api-response";
import { ScenarioIdSchema, ScenarioQuerySchema } from "@/lib/schemas";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const scenarioId = ScenarioIdSchema.parse(id);
    const query = ScenarioQuerySchema.parse(searchParamsToObject(request.nextUrl.searchParams));

    const [manifest, scenarioData] = await Promise.all([
      getDatasetManifest(),
      getScenarioById(scenarioId),
    ]);

    const summaryOnly = request.nextUrl.searchParams.get("summary_only") === "1";
    const summariesByScope = (scenarioData.summaries_by_scope ?? {}) as Record<string, unknown>;
    const activeSummary = summariesByScope[query.scope] ?? null;

    if (summaryOnly) {
      return jsonSuccess(
        {
          dataset_version: manifest.dataset_version,
          requested_scope: query.scope,
          scope_summary: activeSummary,
          scenario_id: scenarioData.scenario_id,
          parameters: scenarioData.parameters,
          summaries_by_scope: summariesByScope,
        },
        manifest.dataset_version
      );
    }

    return jsonSuccess(
      {
        dataset_version: manifest.dataset_version,
        requested_scope: query.scope,
        scope_summary: activeSummary,
        ...scenarioData,
      },
      manifest.dataset_version
    );
  } catch (err) {
    return handleApiError(err);
  }
}
