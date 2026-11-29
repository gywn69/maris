import { getDatasetManifest, getScenariosIndex } from "@/lib/data/repository";
import { handleApiError, jsonSuccess } from "@/lib/data/api-response";

export async function GET() {
  try {
    const [manifest, indexData] = await Promise.all([getDatasetManifest(), getScenariosIndex()]);
    return jsonSuccess(
      {
        dataset_version: manifest.dataset_version,
        ...indexData,
      },
      manifest.dataset_version
    );
  } catch (err) {
    return handleApiError(err);
  }
}
