import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";

const PORT = 3134;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve(process.cwd(), "review-screenshots", "phase7");

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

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

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const videoTmpDir = path.join(OUT_DIR, "_video_tmp");
  await fs.mkdir(videoTmpDir, { recursive: true });

  const serverProc = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(PORT), "-H", "127.0.0.1"],
    {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "production" },
    }
  );

  const externalRequests = [];
  const consoleErrors = [];

  const attachGuards = (page) => {
    page.on("request", (req) => {
      const u = req.url();
      if (!u.startsWith(BASE_URL) && !u.startsWith("data:") && !u.startsWith("blob:")) {
        externalRequests.push(u);
      }
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));
  };

  const checkLayoutAndFonts = async (page, label, { requireMono = true } = {}) => {
    const info = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      footerCount: document.querySelectorAll("footer").length,
      hasJakarta: Array.from(document.fonts).some(
        (f) => f.family.includes("Plus Jakarta Sans") && f.status === "loaded"
      ),
      hasMono: Array.from(document.fonts).some(
        (f) => f.family.includes("IBM Plex Mono") && f.status === "loaded"
      ),
    }));
    assert(!info.overflow, `Horizontal overflow on ${label}`);
    assert(info.footerCount === 0, `Forbidden <footer> on ${label}`);
    assert(info.hasJakarta, `Plus Jakarta Sans not loaded on ${label}`);
    if (requireMono) {
      assert(info.hasMono, `IBM Plex Mono not loaded on ${label}`);
    }
  };

  const checkAxe = async (page, label) => {
    const res = await new AxeBuilder({ page }).analyze();
    assert(
      res.violations.length === 0,
      `axe-core violations on ${label}: ${JSON.stringify(res.violations)}`
    );
  };

  try {
    await waitForServer(`${BASE_URL}/api/v1/manifest`);

    const browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: ["--enable-webgl", "--ignore-gpu-blocklist"],
    });

    try {
      // =========================================================================
      // PART A: Desktop 1440x900 + CDP Continuous Video Across All 3 User Profiles
      // =========================================================================
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
      });
      const page = await ctx.newPage();
      attachGuards(page);

      const cdp = await ctx.newCDPSession(page);
      const recordedFrames = [];
      cdp.on("Page.screencastFrame", async (ev) => {
        const idx = recordedFrames.length;
        const framePath = path.join(videoTmpDir, `frame_${String(idx).padStart(5, "0")}.png`);
        recordedFrames.push({ path: framePath, ts: ev.metadata?.timestamp ?? Date.now() / 1000 });
        await fs.writeFile(framePath, Buffer.from(ev.data, "base64"));
        await cdp.send("Page.screencastFrameAck", { sessionId: ev.sessionId }).catch(() => {});
      });

      await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 2 });

      // Profile 1 (Community): / landing -> guided tour -> plain-language TB_300_980_33197 -> /ringkasan
      await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      await checkLayoutAndFonts(page, "landing-1440");
      await checkAxe(page, "landing-1440");
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_landing_1440x900.png") });
      await page.locator("#temuan").scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await page.locator("#nilai").scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);

      await page.goto(`${BASE_URL}/ringkasan`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      await checkLayoutAndFonts(page, "ringkasan-1440");
      await checkAxe(page, "ringkasan-1440");
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_ringkasan_1440x900.png") });

      // /tentang 9-row scientific boundaries matrix
      await page.goto(`${BASE_URL}/tentang`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      const tentangText = await page.textContent("body");
      assert(tentangText?.includes("Matriks 9 Batas Tafsir Ilmiah SMR"), "Missing 9-boundary matrix on /tentang");
      assert(tentangText?.includes("792 / 792 unit: NOT_AUTHORIZED"), "Missing NOT_AUTHORIZED badge on /tentang");
      await checkLayoutAndFonts(page, "tentang-1440");
      await checkAxe(page, "tentang-1440");
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_tentang_1440x900.png") });

      // Profile 2 (Government/Stakeholder): /analisis -> /peta compare -> /ekonomi (50%, k=0, null)
      await page.goto(`${BASE_URL}/analisis`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      await checkLayoutAndFonts(page, "analisis-1440");
      await checkAxe(page, "analisis-1440");
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_analisis_1440x900.png") });

      await page.goto(`${BASE_URL}/analisis?tab=multiskala`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      await checkLayoutAndFonts(page, "analisis-multiskala-1440");
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_multiscale_1440x900.png") });

      await page.goto(`${BASE_URL}/ekonomi`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      await page.getByRole("radio", { name: /50% Aktif/i }).click();
      await page.getByRole("button", { name: "k=0" }).click();
      await page.waitForSelector('[data-testid="breakeven-undefined-state"]', { timeout: 5000 });
      await checkLayoutAndFonts(page, "ekonomi-1440");
      await checkAxe(page, "ekonomi-1440");
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_ekonomi_1440x900.png") });

      // Profile 3 (Researcher): /analisis?tab=sensitivitas S118 -> /peta?scenario=S118&unit=TB_300_980_33197
      await page.goto(`${BASE_URL}/analisis?tab=sensitivitas`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      await page.getByRole("radio", { name: "90%" }).click();
      await page.getByRole("radio", { name: "60%", exact: true }).nth(1).click();
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-testid="resolved-scenario-id"]')
            ?.textContent?.includes("S118"),
        { timeout: 10000 }
      );
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_sensitivity_s118_1440x900.png") });

      await page.goto(`${BASE_URL}/peta?scale=300&protocol=absolute&scenario=S118&unit=TB_300_980_33197`, {
        waitUntil: "networkidle",
      });
      await page.waitForSelector('[data-testid="scenario-active-banner"]', { timeout: 15000 });
      await page.waitForSelector('[data-testid="inspector-scenario-banner"]', { timeout: 15000 });
      await page.waitForSelector('[data-map-ready="true"]', { timeout: 25000 });
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-testid="scenario-active-banner"]')
            ?.textContent?.includes("47 unit SMR berubah"),
        { timeout: 10000 }
      );
      const inspectorText = await page.getByTestId("evidence-inspector").textContent();
      assert(inspectorText?.includes("Konteks Baseline (S121)"), "Inspector under S118 must label Baseline S121");
      const csvHref = await page.getByRole("link", { name: /Unduh Unit Ini \(CSV\)/i }).getAttribute("href");
      assert(csvHref?.includes("scenario=S118"), `Expected scenario=S118 in CSV href, got ${csvHref}`);
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      });
      await page.waitForTimeout(800);
      await checkLayoutAndFonts(page, "peta-s118-1440");
      await checkAxe(page, "peta-s118-1440");
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_peta_s118_1440x900.png") });

      // Tour cleanly clears scenario during walkthrough & restores on skip/Esc
      await page.getByRole("button", { name: "Panduan", exact: true }).click();
      await page.waitForSelector('[data-tour-step="welcome"]', { timeout: 5000 });
      const bannerDuringTour = await page.getByTestId("scenario-active-banner").count();
      assert(bannerDuringTour === 0, "Scenario banner must clear cleanly when guided tour opens");
      await page.getByRole("button", { name: "Mulai tur" }).click();
      await page.waitForSelector('[data-tour-step="step1_layer"]', { timeout: 5000 });
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_peta_tour_1440x900.png") });
      await page.keyboard.press("Escape");
      await page.waitForSelector('[data-testid="scenario-active-banner"]', { timeout: 5000 });

      // Focus restoration on /verifikasi EvidenceAtlasDialog + Esc
      await page.goto(`${BASE_URL}/verifikasi`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      await checkLayoutAndFonts(page, "verifikasi-1440");
      await checkAxe(page, "verifikasi-1440");
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_verifikasi_1440x900.png") });
      const atlasBtn = page.getByRole("button", { name: "Buka Lembar Atlas Penuh" });
      await atlasBtn.focus();
      await atlasBtn.click();
      await page.waitForSelector('[role="dialog"]', { timeout: 5000 });
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_verifikasi_atlas_dialog_1440x900.png") });
      await page.keyboard.press("Escape");
      await page.waitForSelector('[role="dialog"]', { state: "hidden", timeout: 5000 });

      // Incompatible ?scale=150&scenario=S118 triggers clear notice
      await page.goto(`${BASE_URL}/peta?scale=150&scenario=S118`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-map-ready="true"]', { timeout: 25000 });
      const mismatchNotice = await page.textContent("body");
      assert(
        mismatchNotice?.includes("hanya berlaku pada skala baseline 300 m"),
        "Expected scenarioScaleMismatch notice on ?scale=150&scenario=S118"
      );

      // No-WebGL fallback reflects active scenario (S118 + HABITAT_REVIEW = 191 units vs baseline 144)
      await page.goto(`${BASE_URL}/peta?scale=300&scenario=S118&category=HABITAT_REVIEW`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-testid="scenario-active-banner"]', { timeout: 15000 });
      await page.waitForSelector('[data-map-ready="true"]', { timeout: 25000 });
      await page.getByRole("button", { name: "Daftar Tabel" }).click();
      await page.waitForSelector('[data-testid="no-webgl-fallback"]', { timeout: 10000 });
      const fallbackText = await page.getByTestId("no-webgl-fallback").textContent();
      assert(fallbackText?.includes("191 unit"), `Expected 191 HABITAT_REVIEW units under S118 in fallback, got: ${fallbackText?.slice(0, 120)}`);
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_peta_fallback_1440x900.png") });

      // Model Comparison screenshot
      await page.goto(`${BASE_URL}/peta?scale=300&compare=1&unit=TB_300_980_33197`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-map-ready="true"]', { timeout: 25000 });
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(OUT_DIR, "phase7_peta_compare_1440x900.png") });

      // Stop screencast & encode continuous video
      await cdp.send("Page.stopScreencast");
      await ctx.close();

      assert(recordedFrames.length >= 12, `Expected >=12 screencast frames, got ${recordedFrames.length}`);
      const concatLines = [];
      for (let i = 0; i < recordedFrames.length; i += 1) {
        const cur = recordedFrames[i];
        const next = recordedFrames[i + 1];
        const dur = next ? Math.max(0.05, Math.min(1.0, next.ts - cur.ts)) : 0.5;
        concatLines.push(`file '${cur.path.replace(/\\/g, "/")}'`);
        concatLines.push(`duration ${dur.toFixed(3)}`);
      }
      concatLines.push(`file '${recordedFrames[recordedFrames.length - 1].path.replace(/\\/g, "/")}'`);
      const concatFile = path.join(videoTmpDir, "frames.txt");
      await fs.writeFile(concatFile, concatLines.join("\n"), "utf-8");

      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-f",
          "concat",
          "-safe",
          "0",
          "-i",
          concatFile,
          "-vf",
          "scale=1280:800:force_original_aspect_ratio=decrease,pad=1280:800:(ow-iw)/2:(oh-ih)/2",
          "-c:v",
          "libvpx",
          "-crf",
          "26",
          "-b:v",
          "0",
          "-pix_fmt",
          "yuv420p",
          path.join(OUT_DIR, "phase7_demo_full_workflows.webm"),
        ],
        { stdio: "ignore" }
      );
      await fs.rm(videoTmpDir, { recursive: true, force: true });

      // =========================================================================
      // PART B: Mobile 390x844 Across All 7 Routes + 404 + Tablet 1024x768 + A11y Modes
      // =========================================================================
      const mobCtx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
      });
      const mobPage = await mobCtx.newPage();
      attachGuards(mobPage);

      for (const [route, slug] of [
        ["/", "landing"],
        ["/peta", "peta"],
        ["/ringkasan", "ringkasan"],
        ["/analisis", "analisis"],
        ["/verifikasi", "verifikasi"],
        ["/ekonomi", "ekonomi"],
        ["/tentang", "tentang"],
      ]) {
        await mobPage.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
        if (route === "/peta") {
          await mobPage.waitForSelector('[data-map-ready="true"]', { timeout: 25000 });
        }
        await mobPage.evaluate(() => document.fonts.ready);
        await checkLayoutAndFonts(mobPage, `mobile-${slug}-390`);
        await checkAxe(mobPage, `mobile-${slug}-390`);
        await mobPage.screenshot({ path: path.join(OUT_DIR, `phase7_${slug}_390x844.png`) });
      }
      await mobCtx.close();

      // Tablet 1024x768 checks
      const tabCtx = await browser.newContext({
        viewport: { width: 1024, height: 768 },
        deviceScaleFactor: 1,
      });
      const tabPage = await tabCtx.newPage();
      attachGuards(tabPage);
      await tabPage.goto(`${BASE_URL}/peta`, { waitUntil: "networkidle" });
      await tabPage.waitForSelector('[data-map-ready="true"]', { timeout: 25000 });
      await tabPage.evaluate(() => document.fonts.ready);
      await checkLayoutAndFonts(tabPage, "tablet-peta-1024");
      await tabPage.screenshot({ path: path.join(OUT_DIR, "phase7_peta_1024x768.png") });
      await tabCtx.close();

      // Reduced-motion + High-Contrast Opaque mode check
      const rmCtx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      const rmPage = await rmCtx.newPage();
      attachGuards(rmPage);
      await rmPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
      await rmPage.getByRole("button", { name: /Kontras Padat/i }).click();
      await checkLayoutAndFonts(rmPage, "landing-reduced-motion");
      await rmPage.screenshot({ path: path.join(OUT_DIR, "phase7_landing_reduced_1440x900.png") });

      // Clean 404 route check on isolated page (browser emits expected 404 console notice)
      const nfPage = await rmCtx.newPage();
      const nfPageErrors = [];
      nfPage.on("pageerror", (err) => nfPageErrors.push(err.message));
      const notFoundRes = await nfPage.goto(`${BASE_URL}/halaman-tidak-ada`, { waitUntil: "networkidle" });
      assert(notFoundRes?.status() === 404, `Expected 404 on unknown route, got ${notFoundRes?.status()}`);
      assert(nfPageErrors.length === 0, `Page error on 404 route: ${nfPageErrors.join(" | ")}`);
      await rmCtx.close();

      assert(externalRequests.length === 0, `External requests detected: ${externalRequests.join(", ")}`);
      assert(consoleErrors.length === 0, `Console errors detected: ${consoleErrors.join(" | ")}`);

      console.log(
        JSON.stringify(
          {
            status: "PASS",
            outDir: OUT_DIR,
            screencastFramesEncoded: recordedFrames.length,
            externalRequestsCount: externalRequests.length,
            consoleErrorsCount: consoleErrors.length,
          },
          null,
          2
        )
      );
    } finally {
      await browser.close();
    }
  } finally {
    serverProc.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error("Phase 7 E2E Verification FAILED:", err);
  process.exit(1);
});
