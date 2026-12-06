import { AppShell } from "@/components/layout/app-shell";
import { UnavailableDataState } from "@/components/ui/states";
import { VerifikasiView } from "@/components/verifikasi/verifikasi-view";
import { loadVerifikasiData, type VerifikasiPageData } from "@/lib/data/analytical";
import { DatasetUnavailableError } from "@/lib/data/repository";
import { UnitIdSchema, VerificationPrioritySchema, VillageFilterSchema } from "@/lib/schemas";

interface VerifikasiPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function pickSingle(raw: string | string[] | undefined): string | undefined {
  return Array.isArray(raw) ? raw[0] : raw;
}

export default async function VerifikasiPage({ searchParams }: VerifikasiPageProps) {
  let data: VerifikasiPageData | null = null;
  try {
    data = await loadVerifikasiData();
  } catch (err) {
    if (!(err instanceof DatasetUnavailableError)) throw err;
  }

  const sp = (await searchParams) ?? {};
  const rawQueue = pickSingle(sp.queue);
  const initialQueue = rawQueue === "crosscheck44" ? "crosscheck44" : "asset28";

  const desaParsed = VillageFilterSchema.safeParse(pickSingle(sp.desa));
  const initialDesa = desaParsed.success ? desaParsed.data : "ALL";

  const prioParsed = VerificationPrioritySchema.safeParse(pickSingle(sp.priority));
  const initialPriority = prioParsed.success ? prioParsed.data : "ALL";

  const unitParsed = UnitIdSchema.safeParse(pickSingle(sp.unit));
  const candidateUnit = unitParsed.success ? unitParsed.data : "TB_300_980_33197";
  const unitExistsInRegister = data
    ? data.register.baseline_asset_review_28.some((r) => r.unit_id === candidateUnit) ||
      data.register.visual_crosscheck_44.some((r) => r.unit_id === candidateUnit)
    : false;
  const initialUnitId = unitExistsInRegister ? candidateUnit : "TB_300_980_33197";

  return (
    <AppShell>
      {!data ? (
        <div className="py-4">
          <UnavailableDataState
            layerName="Register Verifikasi Stage 6E / 6E.5"
            reason="Dataset publik belum tersedia pada lingkungan lokal."
            alternativeNote="Jalankan skrip ETL sesuai panduan pada docs/BOOTSTRAP.md."
          />
        </div>
      ) : (
        <VerifikasiView
          data={data}
          initialQueue={initialQueue}
          initialDesa={initialDesa}
          initialPriority={initialPriority}
          initialUnitId={initialUnitId}
        />
      )}
    </AppShell>
  );
}
