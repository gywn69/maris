import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { AnalisisView } from "@/components/analisis/analisis-view";
import { RingkasanView } from "@/components/ringkasan/ringkasan-view";
import { VerifikasiView } from "@/components/verifikasi/verifikasi-view";
import {
  loadAnalisisData,
  loadRingkasanData,
  loadVerifikasiData,
  type AnalisisPageData,
  type RingkasanPageData,
  type VerifikasiPageData,
} from "@/lib/data/analytical";

describe("Phase 4 analytical pages (reconciled against real packaged snapshot)", () => {
  let ringkasanData: RingkasanPageData;
  let analisisData: AnalisisPageData;
  let verifikasiData: VerifikasiPageData;

  beforeAll(async () => {
    [ringkasanData, analisisData, verifikasiData] = await Promise.all([
      loadRingkasanData(),
      loadAnalisisData(),
      loadVerifikasiData(),
    ]);
  });

  it("RingkasanView renders golden counts 28/144/260/36/324, 6.181,677464 ha, separates unit vs area, and links to filtered /peta", () => {
    render(<RingkasanView data={ringkasanData} />);

    expect(screen.getByText("6.181,68")).toBeInTheDocument();
    expect(screen.getByText(/6\.181,677464 ha \(EPSG:32749\)/)).toBeInTheDocument();
    expect(screen.getByText("792")).toBeInTheDocument();
    expect(screen.getAllByText(/Tidak ada indikasi dalam skrining bukan berarti aman/).length).toBeGreaterThanOrEqual(1);

    // Exact 5-category counts in chart & table toggle
    const pageText = document.body.textContent ?? "";
    expect(pageText).toContain("28 unit");
    expect(pageText).toContain("144 unit");
    expect(pageText).toContain("260 unit");
    expect(pageText).toContain("36 unit");
    expect(pageText).toContain("324 unit");

    // Unit vs area distinction preserved for insufficient data (4,55% unit vs 0,15% area)
    expect(pageText).toContain("4,55%");
    expect(pageText).toContain("0,15%");

    // Village summaries
    expect(pageText).toContain("Desa Kuala Karang");
    expect(pageText).toContain("Desa Tanjung Bunga");
    expect(pageText).toContain("291");
    expect(pageText).toContain("501");

    // Direct map deep link for ASSET_REVIEW in chart view
    const mapLinks = screen.getAllByRole("link", { name: /Buka di Peta: Periksa lahan produktif/i });
    expect(mapLinks[0]?.getAttribute("href")).toContain("category=ASSET_REVIEW");

    // Table toggle works cleanly
    const toggleBtn = screen.getByRole("button", { name: /Tampilkan Tabel/i });
    fireEvent.click(toggleBtn);
    expect(screen.getByRole("button", { name: /Tampilkan Grafik/i })).toBeInTheDocument();
    const tableLinks = screen.getAllByRole("link", { name: /Lihat di Peta/i });
    expect(tableLinks[0]?.getAttribute("href")).toContain("category=ASSET_REVIEW");
  });

  it("AnalisisView renders golden Stage 6F.1 figures (756, 172, 136, 148, 528, union 28, overlap 14) without accuracy claims", () => {
    render(<AnalisisView data={analisisData} />);

    const text = document.body.textContent ?? "";
    expect(text).toContain("756");
    expect(text).toContain("172 / 756");
    expect(text).toContain("136 / 756");
    expect(text).toContain("148 / 756");
    expect(text).toContain("528 / 756");
    expect(text).toContain("28 / 14");

    // Guardrail: never claim precision, recall, F1, or accuracy
    expect(text.toLowerCase()).not.toContain("f1-score");
    expect(text.toLowerCase()).not.toContain("precision");
    expect(text.toLowerCase()).not.toContain("recall");
    expect(text).toContain("Kesesuaian antarmodel bukan bukti akurasi independen");
    expect(text).toContain("gerbang dukungan temporal bersama GMW 2025");

    // Drill-down comparison link targets /peta?compare=1
    const compareLink = screen.getByRole("link", { name: /Bandingkan di Peta \(Geser\)/i });
    expect(compareLink.getAttribute("href")).toContain("compare=1");
    expect(compareLink.getAttribute("href")).toContain("leftModel=GMW23");
    expect(compareLink.getAttribute("href")).toContain("rightModel=SMR23");
  });

  it("VerifikasiView separates 28/44/11 queues, selects TB_300_980_33197 canonically, opens atlas_06.png, and stays read-only", () => {
    render(<VerifikasiView data={verifikasiData} />);

    const text = document.body.textContent ?? "";
    expect(text.toLowerCase()).toContain("jangan dijumlahkan");
    expect(text).toContain("TB_300_980_33197");
    expect(text).toContain("R22");
    expect(text).toContain("Menunggu survei lapangan");
    expect(text).toContain("Tahap pra-intervensi");

    // Technical disclosure preserves canonical GMW23=ASSET_REVIEW, CGMD23=WEAK_REVIEW, SMR23=ASSET_REVIEW & Stage 6E.5 medians
    fireEvent.click(screen.getByTestId("verifikasi-technical-trigger"));
    const tech = screen.getByTestId("verifikasi-technical-content");
    expect(tech.textContent).toContain("GMW23:Periksa aset");
    expect(tech.textContent).toContain("CGMD23:Bukti lemah / berbeda");
    expect(tech.textContent).toContain("SMR23:Periksa aset");
    expect(tech.textContent).toContain("0,820");
    expect(tech.textContent).toContain("0,553");
    expect(tech.textContent).toContain("-0,267");
    expect(tech.textContent).toContain("Tanpa sawah baku pada cakupan ini (gunakan simulasi)");

    // Selected-unit export & /peta deep link
    const unitExport = screen.getByRole("link", { name: /Unduh CSV Unit Ini/i });
    expect(unitExport.getAttribute("href")).toContain("unitId=TB_300_980_33197");

    const mapLink = screen.getByRole("link", { name: /Lihat Unit di Peta/i });
    expect(mapLink.getAttribute("href")).toContain("unit=TB_300_980_33197");

    // Read-only guarantee: no verification submit/approve form controls
    expect(screen.queryByRole("button", { name: /Setujui|Konfirmasi Lapangan|Simpan Verifikasi/i })).toBeNull();

    // Open Evidence Atlas dialog -> verifies atlas_06.png, then close
    fireEvent.click(screen.getByRole("button", { name: /Buka Lembar Atlas Penuh/i }));
    const atlasImg = screen.getByAltText(/Lembar atlas bukti visual 6/i);
    expect(atlasImg.getAttribute("src")).toContain("atlas_06.png");
    fireEvent.click(screen.getByRole("button", { name: /Tutup dialog/i }));
  });
});
