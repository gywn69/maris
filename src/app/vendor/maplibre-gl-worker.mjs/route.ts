import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const dynamic = "force-static";

export async function GET() {
  const workerPath = path.join(
    process.cwd(),
    "node_modules",
    "maplibre-gl",
    "dist",
    "maplibre-gl-worker.mjs"
  );
  const raw = await fs.readFile(workerPath, "utf-8");
  const cleaned = raw.replace(/\/\/# sourceMappingURL=.*$/m, "");

  return new NextResponse(cleaned, {
    status: 200,
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
