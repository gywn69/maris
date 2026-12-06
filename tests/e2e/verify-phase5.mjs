import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const PORT = 3132;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(process.cwd(), "review-screenshots", "phase5");

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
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

  let serverLogs = "";
  serverProc.stderr.on("data", (d) => (serverLogs += d.toString()));

  const externalRequests = [];
  const consoleErrors = [];

  function attachGuards(page) {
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
  }

  try {
    await waitForServer(`${BASE_URL}/api/v1/manifest`);

    const browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: ["--enable-webgl", "--ignore-gpu-blocklist"],
    });

    try {
      // =========================================================================
      // 1. Desktop 1440x900 Landing Page: 5 Scenes, Full-page, Reduced Motion & Opaque + Video
      // =========================================================================
      const videoCtx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
      });
      const page = await videoCtx.newPage();
      attachGuards(page);

      const cdp = await videoCtx.newCDPSession(page);
      const recordedFrames = [];
      cdp.on("Page.screencastFrame", async (ev) => {
        const idx = recordedFrames.length;
        const framePath = path.join(videoTmpDir, `frame_${String(idx).padStart(5, "0")}.png`);
        recordedFrames.push({ path: framePath, ts: ev.metadata?.timestamp ?? Date.now() / 1000 });
        await fs.writeFile(framePath, Buffer.from(ev.data, "base64"));
        await cdp.send("Page.screencastFrameAck", { sessionId: ev.sessionId }).catch(() => {});
      });

      const landingResources = [];
      page.on("response", (res) => {
        try {
          const url = new URL(res.url());
          if (url.origin === BASE_URL) landingResources.push(url.pathname);
        } catch {
          // ignore
        }
      });

      await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
      await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);

      // Verify zero MapLibre loaded on landing page & zero footer
      const hasMaplibreOnLanding = landingResources.some((p) => p.includes("maplibre"));
      assert(!hasMaplibreOnLanding, "Landing page must not load MapLibre JS chunks");
      const landingChecks = await page.evaluate(() => ({
        footerCount: document.querySelectorAll("footer").length,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        hasJakarta: Array.from(document.fonts).some(
          (f) => f.family.includes("Plus Jakarta Sans") && f.status === "loaded"
        ),
      }));
      assert(landingChecks.footerCount === 0, "Landing page must have 0 <footer> elements");
      assert(!landingChecks.overflow, "Landing page 1440x900 horizontal overflow");
      assert(landingChecks.hasJakarta, "Plus Jakarta Sans must load on landing page");

      // Capture Scene 1..5 screenshots while recording continuous scroll video
      await page.screenshot({ path: path.join(OUT_DIR, "landing_scene1_1440x900.png") });
      await page.screenshot({
        path: path.join(OUT_DIR, "landing_fullpage_1440x900.png"),
        fullPage: true,
      });

      // Smooth continuous scroll through Scenes 1 -> 5 for authentic video playback
      const maxScrollY = await page.evaluate(
        () => Math.max(800, document.documentElement.scrollHeight - window.innerHeight)
      );
      for (let y = 0; y <= maxScrollY; y += 180) {
        await page.evaluate((pos) => window.scrollTo(0, pos), y);
        await page.waitForTimeout(55);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(200);

      for (const [idx, selector] of [
        [2, "#permasalahan"],
        [3, "#cara-kerja"],
        [4, "#temuan"],
        [5, "#nilai"],
      ]) {
        await page.locator(selector).scrollIntoViewIfNeeded();
        await page.waitForTimeout(450);
        if (idx === 3) {
          await page.getByRole("button", { name: /Aset produktif terpetakan/i }).click();
          await page.waitForTimeout(250);
        }
        if (idx === 4) {
          await page.getByRole("radio", { name: /Statistik Luas/i }).click();
          await page.waitForTimeout(200);
        }
        await page.screenshot({ path: path.join(OUT_DIR, `landing_scene${idx}_1440x900.png`) });
      }

      const axeLanding = await new AxeBuilder({ page }).analyze();
      assert(
        axeLanding.violations.length === 0,
        `axe violations on / 1440x900: ${JSON.stringify(axeLanding.violations)}`
      );

      // Navigate from Scene 5 CTA ("Ikuti panduan interaktif") -> /peta?tour=1 while recording video
      await page.getByRole("link", { name: "Ikuti panduan interaktif" }).click();
      await page.waitForSelector('[data-testid="guided-tour-root"][data-tour-step="welcome"]', {
        timeout: 20000,
      });
      await page.waitForSelector('[data-map-ready="true"]', { timeout: 20000 });
      await page.waitForTimeout(550);
      await page.screenshot({ path: path.join(OUT_DIR, "tour_00_welcome.png") });

      // Step 1: Welcome -> Start Tour -> Activate Screening Layer via actual checkbox!
      await page.getByRole("button", { name: "Mulai tur" }).click();
      await page.waitForSelector('[data-tour-step="step1_layer"]');
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT_DIR, "tour_01_layer.png") });

      // Click actual checkbox in Layer panel (confirms real state change & advances to step 2!)
      await page.locator('[data-tour="layer-screening-toggle"] button[role="checkbox"]').click();
      await page.waitForSelector('[data-tour-step="step2_legend"]');
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT_DIR, "tour_02_legend.png") });

      // Test Back navigation (Step 2 -> Step 1 -> back to Step 2)
      await page.getByTestId("guided-tour-root").getByRole("button", { name: "Kembali", exact: true }).click();
      await page.waitForSelector('[data-tour-step="step1_layer"]');
      await page.getByRole("button", { name: "Lanjut ke langkah berikutnya" }).click();
      await page.waitForSelector('[data-tour-step="step2_legend"]');

      // Step 2 -> Step 3: Select canonical TB_300_980_33197 via search form
      await page.getByRole("button", { name: "Saya paham" }).click();
      await page.waitForSelector('[data-tour-step="step3_select_unit"]');
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT_DIR, "tour_03_select_unit.png") });

      await page.fill("#unit-search-input", "TB_300_980_33197");
      await page.getByRole("button", { name: "Cari dan pilih ID unit" }).click();
      await page.waitForSelector('[data-tour-step="step4_rationale"]', { timeout: 15000 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT_DIR, "tour_04_rationale.png") });

      // Step 4 -> Step 5: Open real technical disclosure trigger on EvidenceInspector
      await page.getByRole("button", { name: "Lanjut" }).click();
      await page.waitForSelector('[data-tour-step="step5_evidence"]');
      await page.waitForTimeout(400);
      await page.getByTestId("technical-disclosure-trigger").click();
      await page.waitForSelector('[data-testid="technical-disclosure-content"]', {
        state: "visible",
      });
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT_DIR, "tour_05_evidence.png") });

      const techContent = await page.getByTestId("technical-disclosure-content").textContent();
      assert(
        techContent?.includes("Tidak dihitung (tanpa LBS terpetakan)") &&
          techContent?.includes("0,568"),
        "Step 5 technical disclosure must show canonical TB_300_980_33197 values"
      );

      // Complete tour & check localStorage persistence
      await page.getByRole("button", { name: "Selesaikan panduan" }).click();
      await page.waitForSelector('[data-tour-step="complete"]');
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT_DIR, "tour_06_complete.png") });

      const tourStored = await page.evaluate(() => window.localStorage.getItem("smr-tour-status"));
      assert(tourStored === "completed", `Expected smr-tour-status=completed, got ${tourStored}`);

      const axeTour = await new AxeBuilder({ page }).analyze();
      assert(
        axeTour.violations.length === 0,
        `axe violations on /peta tour: ${JSON.stringify(axeTour.violations)}`
      );

      // Test Restart from Complete -> Welcome -> Jelajahi peta
      await page.getByRole("button", { name: "Ulangi tur" }).click();
      await page.waitForSelector('[data-tour-step="welcome"]');
      await page.getByRole("button", { name: "Lewati tur" }).click();
      await page.waitForSelector('[data-testid="guided-tour-root"]', { state: "detached" });

      // Stop screencast & encode real-time browser video via local ffmpeg
      await cdp.send("Page.stopScreencast");
      await videoCtx.close();

      const targetVideoPath = path.join(OUT_DIR, "phase5_demo_landing_and_tour.webm");
      assert(recordedFrames.length >= 10, `Expected >= 10 screencast frames, got ${recordedFrames.length}`);
      const concatLines = [];
      for (let i = 0; i < recordedFrames.length; i += 1) {
        const cur = recordedFrames[i];
        const next = recordedFrames[i + 1];
        const dur = next ? Math.max(0.04, Math.min(1.5, next.ts - cur.ts)) : 0.6;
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
          targetVideoPath,
        ],
        { stdio: "ignore" }
      );
      await fs.rm(videoTmpDir, { recursive: true, force: true });

      // =========================================================================
      // 2. Landing 1024x768 & 390x844 + Reduced Motion + Opaque Mode
      // =========================================================================
      for (const vp of [
        { width: 1024, height: 768 },
        { width: 390, height: 844 },
      ]) {
        const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
        const p = await ctx.newPage();
        attachGuards(p);
        await p.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
        await p.evaluate(() => document.fonts.ready);
        const ov = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        assert(!ov, `Horizontal overflow on / at ${vp.width}x${vp.height}`);
        const axe = await new AxeBuilder({ page: p }).analyze();
        assert(axe.violations.length === 0, `axe violations on / at ${vp.width}x${vp.height}`);
        await p.screenshot({ path: path.join(OUT_DIR, `landing_${vp.width}x${vp.height}.png`) });
        await ctx.close();
      }

      // Reduced-motion context
      const rmCtx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      const rmPage = await rmCtx.newPage();
      attachGuards(rmPage);
      await rmPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
      await rmPage.evaluate(() => document.fonts.ready);
      await rmPage.screenshot({ path: path.join(OUT_DIR, "landing_reduced_motion_1440x900.png") });
      await rmCtx.close();

      // Opaque accessibility mode
      const opCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const opPage = await opCtx.newPage();
      attachGuards(opPage);
      await opPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
      await opPage.evaluate(() => document.fonts.ready);
      await opPage.getByRole("button", { name: /Kontras Padat/i }).click();
      await opPage.waitForTimeout(200);
      await opPage.screenshot({ path: path.join(OUT_DIR, "landing_opaque_1440x900.png") });
      await opCtx.close();

      // =========================================================================
      // 3. State Restoration on Escape, Non-Interruption on Shared URLs, Mobile & No-WebGL Tour
      // =========================================================================
      const stateCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const statePage = await stateCtx.newPage();
      attachGuards(statePage);

      // Shared URL must NOT auto-open tour
      await statePage.goto(`${BASE_URL}/peta?desa=Kuala+Karang&model=GMW23`, {
        waitUntil: "networkidle",
      });
      await statePage.waitForSelector('[data-map-ready="true"]', { timeout: 20000 });
      assert(
        (await statePage.locator('[data-testid="guided-tour-root"]').count()) === 0,
        "Shared /peta URL must not auto-start guided tour"
      );

      // Launch tour from workspace "Panduan" button, advance to Step 1, then Escape -> restores Kuala Karang & GMW23!
      await statePage.getByRole("button", { name: "Panduan", exact: true }).click();
      await statePage.waitForSelector('[data-tour-step="welcome"]');
      await statePage.getByRole("button", { name: "Mulai tur" }).click();
      await statePage.waitForSelector('[data-tour-step="step1_layer"]');
      await statePage.keyboard.press("Escape");
      await statePage.waitForSelector('[data-testid="guided-tour-root"]', { state: "detached" });

      const restoredUrl = statePage.url();
      assert(
        restoredUrl.includes("desa=Kuala+Karang") && restoredUrl.includes("model=GMW23"),
        `Expected Escape to restore pre-tour state (Kuala Karang + GMW23), got ${restoredUrl}`
      );
      await stateCtx.close();

      // Mobile 390x844 tour verification
      const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const mobPage = await mobCtx.newPage();
      attachGuards(mobPage);
      await mobPage.goto(`${BASE_URL}/peta?tour=1`, { waitUntil: "networkidle" });
      await mobPage.waitForSelector('[data-tour-step="welcome"]');
      await mobPage.getByRole("button", { name: "Mulai tur" }).click();
      await mobPage.waitForSelector('[data-tour-step="step1_layer"]');
      await mobPage.waitForTimeout(350);
      await mobPage.screenshot({ path: path.join(OUT_DIR, "tour_mobile_390x844.png") });
      const axeMobTour = await new AxeBuilder({ page: mobPage }).analyze();
      assert(
        axeMobTour.violations.length === 0,
        `axe violations on mobile tour: ${JSON.stringify(axeMobTour.violations)}`
      );
      await mobCtx.close();

      // No-WebGL fallback tour verification
      const noWgCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await noWgCtx.addInitScript(() => {
        const orig = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
          return orig.call(this, type, ...args);
        };
      });
      const noWgPage = await noWgCtx.newPage();
      attachGuards(noWgPage);
      await noWgPage.goto(`${BASE_URL}/peta?tour=1`, { waitUntil: "networkidle" });
      await noWgPage.waitForSelector('[data-testid="no-webgl-fallback"]');
      await noWgPage.waitForSelector('[data-tour-step="welcome"]');
      await noWgPage.getByRole("button", { name: "Mulai tur" }).click();
      await noWgPage.waitForSelector('[data-tour-step="step1_layer"]');
      await noWgPage.getByRole("button", { name: "Aktifkan lapisan" }).click();
      await noWgPage.waitForSelector('[data-tour-step="step2_legend"]');
      await noWgPage.getByRole("button", { name: "Saya paham" }).click();
      await noWgPage.waitForSelector('[data-tour-step="step3_select_unit"]');
      await noWgPage.getByRole("button", { name: "Pilih TB_300_980_33197" }).click();
      await noWgPage.waitForSelector('[data-tour-step="step4_rationale"]');
      await noWgCtx.close();

      assert(externalRequests.length === 0, `External requests detected: ${externalRequests.join(", ")}`);
      assert(consoleErrors.length === 0, `Console errors detected: ${consoleErrors.join(" | ")}`);

      console.log(
        JSON.stringify(
          {
            status: "PASS",
            outDir: OUT_DIR,
            videoPath: path.join(OUT_DIR, "phase5_demo_landing_and_tour.webm"),
            externalRequestsCount: externalRequests.length,
            consoleErrorsCount: consoleErrors.length,
            checksVerified: [
              "landing_5_scenes_1440_1024_390",
              "landing_no_maplibre_chunk",
              "landing_reduced_motion_and_opaque",
              "tour_7_states_real_actions_and_back_restart",
              "tour_escape_state_restoration",
              "tour_non_interruption_on_shared_url",
              "tour_mobile_390_axe_zero",
              "tour_no_webgl_fallback",
              "continuous_scroll_and_tour_video_recorded",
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
    console.error("E2E Phase 5 Verification FAILED:", err);
    if (serverLogs) console.error("Server logs:\n", serverLogs);
    process.exitCode = 1;
  } finally {
    serverProc.kill("SIGTERM");
  }
}

main();
