"use client";

import * as React from "react";
import Link from "next/link";
import { HelpCircle } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";

export interface HelpTriggerProps {
  compact?: boolean;
}

export function HelpTrigger({ compact = false }: HelpTriggerProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        {compact ? (
          <IconButton
            ariaLabel="Bantuan membaca kategori skrining SMR"
            variant="glass"
            className="h-[44px] w-[44px] border border-ocean/15 bg-white/85 lg:h-[38px] lg:w-[38px]"
          >
            <HelpCircle className="h-4 w-4 text-tidal-deep" aria-hidden="true" />
          </IconButton>
        ) : (
          <Button variant="secondary" size="sm">
            <HelpCircle className="h-4 w-4 text-tidal-deep" aria-hidden="true" />
            <span>Cara Membaca</span>
          </Button>
        )}
      </DialogTrigger>

      <DialogContent
        title="Panduan Membaca Skrining Pesisir SMR"
        description="Prinsip kehati-hatian ilmiah untuk Kuala Karang dan Tanjung Bunga (Teluk Pakedai)."
      >
        <div className="space-y-3 text-body leading-relaxed text-ink">
          <div className="rounded-2xl border border-ocean/12 bg-[#F7F3EA] p-4">
            <p className="font-semibold text-ink">
              1. Prioritas pemeriksaan, bukan izin intervensi
            </p>
            <p className="mt-1 text-support text-ink-secondary">
              SMR menyaring ketidaksesuaian antarproduk pemetaan mangrove (GMW 2023, CGMD 2023, dukungan GMW 2025) dan poligon aset produktif (BIG/RBI). Seluruh 792 unit berstatus{" "}
              <span className="font-mono font-medium text-ink">NOT_AUTHORIZED</span> hingga verifikasi lapangan, hidrologi, dan tenurial dilakukan.
            </p>
          </div>

          <div className="rounded-2xl border border-ocean/12 bg-[#F7F3EA] p-4">
            <p className="font-semibold text-ink">
              2. Tidak ada indikasi bukan berarti aman
            </p>
            <p className="mt-1 text-support text-ink-secondary">
              Unit berkategori &ldquo;Tidak ada indikasi dalam skrining&rdquo; (324 unit pada 300 m) hanya menandakan ketiadaan sinyal mangrove atau tambak pada cakupan sumber saat ini, bukan bukti bebas risiko pesisir atau ketiadaan aktivitas masyarakat.
            </p>
          </div>

          <div className="rounded-2xl border border-ocean/12 bg-[#F7F3EA] p-4">
            <p className="font-semibold text-ink">
              3. Bedakan luas unit terpotong dan piksel nominal
            </p>
            <p className="mt-1 text-support text-ink-secondary">
              Luas unit keputusan dihitung planar pada <span className="font-mono">EPSG:32749</span> (misalnya 9,00 ha pada grid penuh 300 m), sedangkan irisan ketidaksepakatan raster 30 m dinyatakan sebagai luas piksel nominal (misalnya 0,09 ha per piksel).
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
          <Button variant="outline" size="sm" asChild>
            <Link href="/tentang">Buka Metodologi Lengkap</Link>
          </Button>
          <DialogClose asChild>
            <Button variant="primary" size="sm">
              Mengerti
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
