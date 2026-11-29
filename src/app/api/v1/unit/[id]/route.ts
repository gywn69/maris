import type { NextRequest } from "next/server";
import { getDatasetManifest, getSingleUnitDetail } from "@/lib/data/repository";
import { handleApiError, jsonSuccess, searchParamsToObject } from "@/lib/data/api-response";
import { UnitDetailQuerySchema, UnitIdSchema } from "@/lib/schemas";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const unitId = UnitIdSchema.parse(id);
    const query = UnitDetailQuerySchema.parse(searchParamsToObject(request.nextUrl.searchParams));

    const [manifest, detail] = await Promise.all([
      getDatasetManifest(),
      getSingleUnitDetail(unitId, query.scale, query.protocol),
    ]);

    return jsonSuccess(
      {
        dataset_version: manifest.dataset_version,
        scale_m: query.scale,
        protocol: query.protocol,
        unit: detail,
      },
      manifest.dataset_version
    );
  } catch (err) {
    return handleApiError(err);
  }
}
