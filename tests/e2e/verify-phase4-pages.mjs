import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const PORT = 3129;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(process.cwd(), "review-screenshots", "phase4");

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Server at ${url} did not become ready within ${timeoutMs}ms`);
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function measureRoute(browser, routePath, viewport, screenshotName) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const externalRequests = [];
  const consoleErrors = [];
  let bytes = 0;
  let resourceCount = 0;

  page.on("request", (req) => {
    const url = req.url();
    if (!url.startsWith(BASE_URL) && !url.startsWith("data:") && !url.startsWith("blob:")) {
      externalRequests.push(url);
    }
  });

  page.on("response", async (res) => {
    try {
      const url = new URL(res.url());
      if (url.origin === BASE_URL && res.status() === 200) {
        const buf = await res.body();
        bytes += buf.byteLength;
        resourceCount += 1;
      }
    } catch {
      // ignore cancelled
    }
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  const t0 = performance.now();
  await page.goto(`${BASE_URL}${routePath}`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const loadMs = Math.round(performance.now() - t0);

  const checks = await page.evaluate(() => {
    const docScrollW = document.documentElement.scrollWidth;
    const winW = window.innerWidth;
    const overflow = docScrollW > winW + 1;
    const overflowDebug = overflow
      ? Array.from(document.querySelectorAll("*"))
          .filter((el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return r.right > winW + 1 && cs.display !== "table" && !el.closest(".overflow-x-auto");
          })
          .slice(0, 6)
          .map((el) => ({
            tag: el.tagName,
            cls: String(el.className).slice(0, 60),
            w: Math.round(el.getBoundingClientRect().width),
            right: Math.round(el.getBoundingClientRect().right),
          }))
      : [];
    const footerCount = document.querySelectorAll("footer").length;
    const imgs = Array.from(document.querySelectorAll("img"));
    const brokenImgs = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
    const hasJakarta = Array.from(document.fonts).some(
      (f) => f.family.includes("Plus Jakarta Sans") && f.status === "loaded"
    );
    const hasMono = Array.from(document.fonts).some(
      (f) => f.family.includes("IBM Plex Mono") && f.status === "loaded"
    );
    return { overflow, docScrollW, winW, overflowDebug, footerCount, brokenImgs, hasJakarta, hasMono };
  });

  assert(
    !checks.overflow,
    `Horizontal overflow on ${routePath} at ${viewport.width}x${viewport.height}: docScrollW=${checks.docScrollW} winW=${checks.winW} debug=${JSON.stringify(checks.overflowDebug)}`
  );
  assert(checks.footerCount === 0, `Forbidden <footer> found on ${routePath}`);
  assert(checks.brokenImgs.length === 0, `Broken images on ${routePath}: ${checks.brokenImgs.join(", ")}`);
  assert(checks.hasJakarta, `Plus Jakarta Sans font not loaded on ${routePath}`);
  assert(checks.hasMono, `IBM Plex Mono font not loaded on ${routePath}`);

  const axeRes = await new AxeBuilder({ page }).analyze();
  assert(
    axeRes.violations.length === 0,
    `axe-core violations on ${routePath} (${viewport.width}x${viewport.height}): ${JSON.stringify(
      axeRes.violations
    )}`
  );

  await page.screenshot({
    path: path.join(OUT_DIR, screenshotName),
    fullPage: false,
  });

  assert(externalRequests.length === 0, `External requests on ${routePath}: ${externalRequests.join(", ")}`);
  assert(consoleErrors.length === 0, `Console errors on ${routePath}: ${consoleErrors.join(" | ")}`);

  await ctx.close();
  return {
    routePath,
    viewport: `${viewport.width}x${viewport.height}`,
    loadMs,
    transferKB: Number((bytes / 1024).toFixed(1)),
    resourceCount,
  };
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  const serverProc = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(PORT), "-H", "127.0.0.1"],
    {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "production" },
    }
  );

  let serverLogs = "";
  serverProc.stdout.on("data", (d) => (serverLogs += d.toString()));
  serverProc.stderr.on("data", (d) => (serverLogs += d.toString()));

  try {
    await waitForServer(`${BASE_URL}/api/v1/manifest`);

    const browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: ["--enable-webgl", "--ignore-gpu-blocklist"],
    });

    try {
      const measurements = [];
      const viewports = [
        { width: 1440, height: 900 },
        { width: 1024, height: 768 },
        { width: 390, height: 844 },
      ];

      for (const vp of viewports) {
        measurements.push(
          await measureRoute(browser, "/ringkasan", vp, `ringkasan_${vp.width}x${vp.height}.png`)
        );
        measurements.push(
          await measureRoute(browser, "/analisis", vp, `analisis_${vp.width}x${vp.height}.png`)
        );
        measurements.push(
          await measureRoute(browser, "/verifikasi", vp, `verifikasi_${vp.width}x${vp.height}.png`)
        );
      }

      // =======================================================================
      // Interactive checks on 1440x900: /analisis matrix & /peta comparison deep link
      // =======================================================================
      const deskCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await deskCtx.newPage();

      await page.goto(`${BASE_URL}/analisis`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);

      // Switch to CGMD23 -> SMR23 pair and Area basis, then click a matrix cell
      await page.getByRole("radio", { name: "CGMD23 → SMR23" }).click();
      await page.getByRole("radio", { name: "Berbasis Luas (ha)" }).click();
      const transitionBtn = page.getByRole("button", {
        name: /Perlu pemeriksaan habitat ke Bukti belum kuat atau berbeda/i,
      });
      await transitionBtn.click();
      await page.waitForTimeout(150);

      await page.screenshot({
        path: path.join(OUT_DIR, "analisis_interaction_matrix_1440x900.png"),
        fullPage: false,
      });

      // Click deep link to /peta comparison mode
      await page.getByRole("link", { name: "Bandingkan di Peta (Geser)" }).click();
      await page.waitForSelector('[data-testid="comparison-toolbar"]', { timeout: 20000 });
      const petaUrlFromAnalisis = page.url();
      assert(
        petaUrlFromAnalisis.includes("compare=1") &&
          petaUrlFromAnalisis.includes("leftModel=CGMD23"),
        `Expected /peta comparison state from /analisis, got: ${petaUrlFromAnalisis}`
      );
      const compareToolbarText = await page.getByTestId("comparison-toolbar").textContent();
      assert(
        compareToolbarText?.includes("136 / 756"),
        `Expected 136 / 756 differing units on /peta CGMD23 vs SMR23 comparison, got: ${compareToolbarText}`
      );
      const compareSliderVisible = await page
        .getByLabel("Pembagi geser perbandingan peta kiri dan kanan")
        .isVisible();
      assert(compareSliderVisible, "Expected swipe slider on /peta from /analisis deep link");

      // =======================================================================
      // Interactive checks on /ringkasan -> /peta filtered category deep link
      // =======================================================================
      await page.goto(`${BASE_URL}/ringkasan`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      await page.getByRole("radio", { name: "Kuala Karang (291)" }).click();
      await page.getByRole("link", { name: /Buka di Peta — Perlu pemeriksaan aset/i }).click();
      await page.waitForSelector('[data-map-ready="true"]', { timeout: 20000 });
      const petaUrlFromRingkasan = page.url();
      assert(
        petaUrlFromRingkasan.includes("category=ASSET_REVIEW") &&
          petaUrlFromRingkasan.includes("desa=Kuala+Karang"),
        `Expected filtered /peta URL from /ringkasan, got: ${petaUrlFromRingkasan}`
      );

      // =======================================================================
      // Interactive checks on /verifikasi -> Atlas modal, keyboard Escape, CSV & /peta unit link
      // =======================================================================
      await page.goto(`${BASE_URL}/verifikasi`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);

      // Expand technical disclosure for canonical TB_300_980_33197
      await page.getByTestId("verifikasi-technical-trigger").click();
      const techText = await page.getByTestId("verifikasi-technical-content").textContent();
      assert(
        techText?.includes("0,820") &&
          techText?.includes("0,553") &&
          techText?.includes("Tidak dihitung (tanpa LBS terpetakan)"),
        "Canonical technical evidence missing in /verifikasi"
      );

      // Open Evidence Atlas modal & verify atlas_06.png
      await page.getByRole("button", { name: "Buka Lembar Atlas Penuh" }).click();
      await page.waitForSelector('[role="dialog"]');
      await page.waitForTimeout(250);
      const atlasSrc = await page
        .locator('[role="dialog"] img')
        .getAttribute("src");
      assert(atlasSrc?.includes("atlas_06.png"), `Expected atlas_06.png, got ${atlasSrc}`);

      const axeAtlas = await new AxeBuilder({ page }).analyze();
      assert(
        axeAtlas.violations.length === 0,
        `axe-core violations on atlas dialog: ${JSON.stringify(axeAtlas.violations)}`
      );

      await page.screenshot({
        path: path.join(OUT_DIR, "verifikasi_atlas_dialog_1440x900.png"),
        fullPage: false,
      });

      // Escape dismisses dialog cleanly
      await page.keyboard.press("Escape");
      await page.waitForSelector('[role="dialog"]', { state: "hidden" });

      // Test selected-record CSV export live HTTP response
      const unitExportHref = await page
        .getByRole("link", { name: "Unduh CSV Unit Ini" })
        .getAttribute("href");
      const csvRes = await fetch(`${BASE_URL}${unitExportHref}`);
      assert(csvRes.status === 200, `CSV export failed with ${csvRes.status}`);
      assert(
        csvRes.headers.get("X-SMR-Dataset-Version") === "research-snapshot-2026-11-27-r2",
        "Missing dataset version header on CSV export"
      );
      const csvLines = (await csvRes.text()).trim().split(/\r?\n/);
      assert(csvLines.length === 2 && csvLines[1].includes("TB_300_980_33197"), "Unexpected selected CSV lines");

      // Click "Lihat Unit di Peta" and verify TB_300_980_33197 opens in EvidenceInspector
      await page.getByRole("link", { name: "Lihat Unit di Peta" }).click();
      await page.waitForSelector('[data-testid="evidence-inspector"]', { timeout: 20000 });
      const inspectorText = await page.getByTestId("evidence-inspector").textContent();
      assert(
        inspectorText?.includes("TB_300_980_33197"),
        "Deep link from /verifikasi did not select TB_300_980_33197 on /peta"
      );

      await deskCtx.close();

      console.log(
        JSON.stringify(
          {
            status: "PASS",
            outDir: OUT_DIR,
            routeMeasurements: measurements,
            interactionsVerified: [
              "analisis_pair_switch_and_matrix_cell_selection",
              "analisis_to_peta_compare_deep_link",
              "ringkasan_village_filter_to_peta_deep_link",
              "verifikasi_tb_300_980_33197_technical_disclosure",
              "verifikasi_atlas_06_dialog_axe_and_escape",
              "verifikasi_selected_csv_export_200",
              "verifikasi_to_peta_unit_deep_link",
            ],
          },
          null,
          2
        )
      );
    } finally {
      await browser.close();
    }
  } catch (err) {
    console.error("E2E Phase 4 Verification FAILED:", err);
    if (serverLogs) console.error("Next.js Server Logs:\n", serverLogs);
    process.exitCode = 1;
  } finally {
    serverProc.kill("SIGTERM");
  }
}

main();
