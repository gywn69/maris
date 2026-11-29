import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { DatasetUnavailableError, ResourceNotFoundError } from "@/lib/data/repository";

export interface ApiErrorBody {
  error: {
    code: "INVALID_PARAMETERS" | "NOT_FOUND" | "DATASET_UNAVAILABLE" | "INTERNAL_ERROR";
    message: string;
    details?: Array<{ field: string; issue: string }>;
  };
}

export function jsonSuccess<T>(
  data: T,
  datasetVersion: string,
  cacheControl = "public, max-age=3600, stale-while-revalidate=86400"
): NextResponse<T> {
  return NextResponse.json(data, {
    status: 200,
    headers: {
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff",
      "X-SMR-Dataset-Version": datasetVersion,
    },
  });
}

export function handleApiError(err: unknown): NextResponse<ApiErrorBody> {
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_PARAMETERS",
          message: "Parameter permintaan tidak valid. Periksa filter skala, protokol, desa, atau pengenal.",
          details: err.issues.map((issue) => ({
            field: issue.path.join(".") || "query",
            issue: issue.message,
          })),
        },
      },
      {
        status: 400,
        headers: { "X-Content-Type-Options": "nosniff" },
      }
    );
  }

  if (err instanceof ResourceNotFoundError) {
    return NextResponse.json(
      {
        error: {
          code: "NOT_FOUND",
          message: err.message,
        },
      },
      {
        status: 404,
        headers: { "X-Content-Type-Options": "nosniff" },
      }
    );
  }

  if (err instanceof DatasetUnavailableError) {
    return NextResponse.json(
      {
        error: {
          code: "DATASET_UNAVAILABLE",
          message: err.message,
        },
      },
      {
        status: 503,
        headers: { "X-Content-Type-Options": "nosniff" },
      }
    );
  }

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "Terjadi kesalahan internal saat membaca data penelitian.",
      },
    },
    {
      status: 500,
      headers: { "X-Content-Type-Options": "nosniff" },
    }
  );
}

export function searchParamsToObject(searchParams: URLSearchParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of searchParams.entries()) {
    out[k] = v;
  }
  return out;
}
