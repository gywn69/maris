import type { NextRequest } from "next/server";
import { getDatasetManifest, getVerificationRegister } from "@/lib/data/repository";
import { handleApiError, jsonSuccess, searchParamsToObject } from "@/lib/data/api-response";
import { VerificationQuerySchema } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  try {
    const query = VerificationQuerySchema.parse(searchParamsToObject(request.nextUrl.searchParams));
    const [manifest, register] = await Promise.all([
      getDatasetManifest(),
      getVerificationRegister(),
    ]);

    const filterRow = (row: Record<string, unknown>, prioField: string): boolean => {
      if (query.desa !== "ALL" && row.desa !== query.desa) {
        return false;
      }
      if (query.priority && row[prioField] !== query.priority) {
        return false;
      }
      return true;
    };

    const filteredAsset28 = register.baseline_asset_review_28.filter((r) =>
      filterRow(r, "verification_priority")
    );
    const filteredCrosscheck44 = register.visual_crosscheck_44.filter((r) =>
      filterRow(r, "priority")
    );

    const start = (query.page - 1) * query.limit;
    const end = start + query.limit;

    return jsonSuccess(
      {
        dataset_version: manifest.dataset_version,
        scope_separation_note_id: register.scope_separation_note_id,
        counts: register.counts,
        filters: query,
        baseline_asset_review_28:
          query.queue === "crosscheck44"
            ? undefined
            : {
                total_filtered: filteredAsset28.length,
                items: filteredAsset28.slice(start, end),
              },
        visual_crosscheck_44:
          query.queue === "asset28"
            ? undefined
            : {
                total_filtered: filteredCrosscheck44.length,
                items: filteredCrosscheck44.slice(start, end),
              },
      },
      manifest.dataset_version
    );
  } catch (err) {
    return handleApiError(err);
  }
}
