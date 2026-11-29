import { getDatasetManifest } from "@/lib/data/repository";
import { handleApiError, jsonSuccess } from "@/lib/data/api-response";

export async function GET() {
  try {
    const manifest = await getDatasetManifest();
    return jsonSuccess(manifest, manifest.dataset_version);
  } catch (err) {
    return handleApiError(err);
  }
}
