import { getDatasetManifest, getEconomyContext } from "@/lib/data/repository";
import { handleApiError, jsonSuccess } from "@/lib/data/api-response";

export async function GET() {
  try {
    const [manifest, economy] = await Promise.all([getDatasetManifest(), getEconomyContext()]);
    return jsonSuccess(
      {
        dataset_version: manifest.dataset_version,
        ...economy,
      },
      manifest.dataset_version
    );
  } catch (err) {
    return handleApiError(err);
  }
}
