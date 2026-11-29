import { getDatasetManifest, getPilotSummary } from "@/lib/data/repository";
import { handleApiError, jsonSuccess } from "@/lib/data/api-response";

export async function GET() {
  try {
    const [manifest, summary] = await Promise.all([getDatasetManifest(), getPilotSummary()]);
    return jsonSuccess(summary, manifest.dataset_version);
  } catch (err) {
    return handleApiError(err);
  }
}
