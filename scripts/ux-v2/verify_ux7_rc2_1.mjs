import fs from "node:fs";
import path from "node:path";
import { spawn, execSync, execFileSync } from "node:child_process";
import { chromium } from "playwright";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "review-screenshots", "ux7-rc2-1");
const MODE = process.argv.includes("--prod") ? "prod" : "dev";
const PORT = MODE === "prod" ? 3021 : 3022;
const BASE_URL = `http://127.0.0.1:${PORT}`;

fs.mkdirSync(OUT_DIR, { recursive: true });

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function waitForServer(url, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Server (${MODE}) did not start at ${url} within ${timeoutMs}ms`);
}

function killProcessTree(pid) {
  if (!pid) return;
  try {
    if (process.platform === "win32") {
      execSync(`taskkill /PID ${pid} /T /F`, { stdio: "ignore" });
    } else {
      process.kill(-pid, "SIGTERM");
    }
  } catch {
    // ignore
  }
}

async function gotoReady(page, urlPath) {
  await page.goto(`${BASE_URL}${urlPath}`, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
}

async function main() {
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  const nextArgs =
    MODE === "prod"
      ? [nextBin, "start", "-H", "127.0.0.1", "-p", String(PORT)]
      : [nextBin, "dev", "-H", "127.0.0.1", "-p", String(PORT)];

  const server = spawn(process.execPath, nextArgs, {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      ...(MODE === "prod" ? { NODE_ENV: "production" } : {}),
      NEXT_PUBLIC_SMR_OFFLINE_DEFAULT: "1",
      NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS: "1",
      NEXT_PUBLIC_SMR_DISABLE_PROTOTYPES: "1",
    },
  });

  let browser;
  const externalRequests = [];
  const pmtilesResponses = [];
  const pageErrors = [];

  try {
    await waitForServer(`${BASE_URL}/api/v1/manifest`);

    browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: [
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost",
      ],
    });

    // =========================================================================
    // 1. Mobile Landing CLS + Regional Backdrop (390x844)
    // =========================================================================
    const clsContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    });
    const clsPage = await clsContext.newPage();
    await clsPage.addInitScript(() => {
      window.__smrCls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__smrCls += entry.value;
          }
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    clsPage.on("request", (req) => {
      const u = req.url();
      if (!u.startsWith(BASE_URL) && !u.startsWith("data:") && !u.startsWith("blob:")) {
        externalRequests.push({ route: "/mobile-cls", url: u });
      }
    });
    clsPage.on("console", (msg) => {
      if (msg.type() === "error" || msg.type() === "warning") {
        console.error(`[cls:browser:${msg.type()}] ${msg.text()}`);
      }
    });
    clsPage.on("requestfailed", (req) => {
      console.error(`[cls:requestfailed] ${req.url()} -> ${req.failure()?.errorText}`);
    });
    clsPage.on("response", (res) => {
      if (res.status() >= 400) {
        console.error(`[cls:http:${res.status()}] ${res.url()}`);
      }
    });
    clsPage.on("pageerror", (e) => {
      console.error(`[cls:pageerror] ${e.message}`);
      pageErrors.push(e.message);
    });

    await gotoReady(clsPage, "/");
    try {
      await clsPage.waitForSelector('[data-testid="landing-map-backdrop"][data-map-ready="true"]', {
        timeout: 30000,
      });
    } catch (err) {
      const diag = await clsPage.evaluate(() => {
        const el = document.querySelector('[data-testid="landing-map-backdrop"]');
        const canvas = el?.querySelector("canvas");
        return {
          hasEl: Boolean(el),
          mapReady: el?.getAttribute("data-map-ready"),
          elRect: el ? el.getBoundingClientRect().toJSON() : null,
          canvasCount: el?.querySelectorAll("canvas").length ?? 0,
          canvasRect: canvas ? canvas.getBoundingClientRect().toJSON() : null,
          captionText: document.body.innerText.match(/Konteks.*|Citra kajian.*/)?.[0] ?? null,
        };
      });
      console.error("[diag-cls-timeout]", JSON.stringify(diag, null, 2));
      throw err;
    }
    await clsPage.waitForTimeout(500);
    const mobileLandingMetrics = await clsPage.evaluate(() => ({
      cls: Number((window.__smrCls || 0).toFixed(4)),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      footerCount: document.querySelectorAll("footer").length,
    }));
    assert(!mobileLandingMetrics.overflow, "Mobile landing overflow");
    assert(mobileLandingMetrics.footerCount === 0, "Unexpected footer on /");
    await clsPage.screenshot({ path: path.join(OUT_DIR, "01-rc2-1-landing-mobile-390.png") });
    await clsContext.close();

    // =========================================================================
    // 2. Desktop Walkthrough + Loading Transition Check + CDP Video (1440x900)
    // =========================================================================
    const tmpVideoDir = path.join(OUT_DIR, "_tmp_video");
    fs.mkdirSync(tmpVideoDir, { recursive: true });
    const walkContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await walkContext.newPage();
    const cdp = await walkContext.newCDPSession(page);
    const recordedFrames = [];
    cdp.on("Page.screencastFrame", async (ev) => {
      const idx = recordedFrames.length;
      const framePath = path.join(tmpVideoDir, `frame_${String(idx).padStart(5, "0")}.png`);
      recordedFrames.push({ path: framePath, ts: ev.metadata?.timestamp ?? Date.now() / 1000 });
      fs.writeFileSync(framePath, Buffer.from(ev.data, "base64"));
      await cdp.send("Page.screencastFrameAck", { sessionId: ev.sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 2 });

    page.on("request", (req) => {
      const u = req.url();
      if (!u.startsWith(BASE_URL) && !u.startsWith("data:") && !u.startsWith("blob:")) {
        externalRequests.push({ route: page.url(), url: u });
      }
    });
    page.on("requestfailed", (req) => {
      console.error(`[requestfailed] ${req.url()} -> ${req.failure()?.errorText}`);
    });
    page.on("response", (res) => {
      if (res.status() >= 400) {
        console.error(`[http:${res.status()}] ${res.url()}`);
      }
      if (res.url().includes("teluk-pakedai.pmtiles")) {
        pmtilesResponses.push({ status: res.status(), url: res.url() });
      }
    });
    page.on("console", (msg) => {
      if (msg.type() === "error" || msg.type() === "warning") {
        console.error(`[browser:${msg.type()}] ${msg.text()}`);
      }
    });
    page.on("pageerror", (e) => {
      console.error(`[pageerror] ${e.message}`);
      pageErrors.push(e.message);
    });

    // A. Landing 1440 with regional PMTiles backdrop & human-first wording
    await gotoReady(page, "/");
    await page.waitForSelector('[data-testid="landing-map-backdrop"][data-map-ready="true"]', {
      timeout: 30000,
    });
    await page.waitForTimeout(500);
    const landingBody = await page.textContent("main");
    assert(landingBody?.includes("Belum diverifikasi secara independen"), "Expected human-first label on landing");
    assert(landingBody?.includes("Protomaps (arsip lokal)"), "Expected regional PMTiles caption on landing");
    assert(!landingBody?.includes("Validasi independen: HOLD"), "Unexpected raw HOLD jargon on landing");
    await page.screenshot({ path: path.join(OUT_DIR, "06-rc2-1-landing-1440.png") });

    // B. P0 Loading Test on /peta?scale=300&unit=TB_300_980_33197 — NO premature error flash!
    await page.goto(`${BASE_URL}/peta?scale=300&unit=TB_300_980_33197`, {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });
    let sawPrematureError = false;
    for (let i = 0; i < 20; i += 1) {
      const text = (await page.locator("body").textContent()) ?? "";
      if (
        text.includes("Gagal memuat detail unit") ||
        text.includes("Rekam unit tidak ditemukan")
      ) {
        sawPrematureError = true;
        break;
      }
      if (text.includes("Tanjung Bunga") && text.includes("TB_300_980_33197")) {
        break;
      }
      await page.waitForTimeout(150);
    }
    assert(!sawPrematureError, "P0 FAIL: Premature 'Gagal memuat detail unit / Rekam unit tidak ditemukan' detected during initial load");

    try {
      await page.waitForSelector('[data-map-ready="true"]', { timeout: 40000 });
    } catch (waitErr) {
      const diag = await page.evaluate(() => ({
        url: window.location.href,
        hasWrapper: Boolean(document.querySelector('[data-testid="smr-map-wrapper"]')),
        mapReady: document.querySelector('[data-testid="smr-map-wrapper"]')?.getAttribute("data-map-ready"),
        hasCanvas: Boolean(document.querySelector("canvas.maplibregl-canvas")),
        alerts: Array.from(document.querySelectorAll('[role="alert"]')).map((el) => el.textContent?.trim()),
        bodySample: document.body.innerText.slice(0, 600),
      }));
      console.error("[diag-peta-timeout]", JSON.stringify(diag, null, 2));
      console.error("[pmtilesResponses]", JSON.stringify(pmtilesResponses));
      throw waitErr;
    }
    await page.waitForSelector('[data-testid="evidence-inspector"]', { timeout: 30000 });
    await page.waitForTimeout(900);

    const inspectorText = await page.getByTestId("evidence-inspector").first().textContent();
    assert(
      inspectorText?.includes("Tanjung Bunga") &&
        inspectorText?.includes("TB_300_980_33197") &&
        !inspectorText?.includes("Gagal memuat") &&
        !inspectorText?.includes("tidak ditemukan"),
      `Unexpected inspector wording: ${inspectorText?.slice(0, 200)}`
    );

    assert(
      pmtilesResponses.some((r) => r.status === 200 || r.status === 206),
      `Expected HTTP 200/206 from teluk-pakedai.pmtiles, got ${JSON.stringify(pmtilesResponses)}`
    );

    // Check grouped Esri options inside BasemapGallery
    await page.getByTestId("basemap-gallery-trigger").click();
    await page.waitForTimeout(250);
    const optionalSummary = page.locator("details summary", {
      hasText: /Peta dasar daring opsional/i,
    });
    assert((await optionalSummary.count()) >= 1, "Expected grouped Esri disclosure in BasemapGallery");
    await optionalSummary.first().click();
    await page.waitForTimeout(200);
    const disabledOnlineCount = await page
      .locator('[aria-label="Pilih peta dasar"] button[aria-disabled="true"]')
      .count();
    assert(disabledOnlineCount === 4, `Expected 4 disabled Esri options, got ${disabledOnlineCount}`);
    await page.screenshot({ path: path.join(OUT_DIR, "02-rc2-1-peta-pmtiles-1440.png") });
    await page.getByTestId("basemap-gallery-trigger").click();
    await page.waitForTimeout(200);

    // C. P0 Scenario Transition Stability (FC-1 GMW23+S118 -> Lihat di SMR -> Kembali ke Baseline)
    await gotoReady(page, "/peta?model=GMW23&scenario=S118");
    await page.waitForSelector('[data-map-ready="true"]', { timeout: 30000 });
    await page.waitForFunction(
      () => {
        const el = document.querySelector('[data-testid="scenario-active-banner"]');
        return Boolean(el && el.textContent?.includes("0 unit GMW 2023 berubah"));
      },
      null,
      { timeout: 15000 }
    );
    const s118Text = await page.getByTestId("scenario-active-banner").textContent();
    assert(
      s118Text?.includes("0 unit GMW 2023 berubah") &&
        s118Text?.includes("pembanding SMR: 47 unit berubah"),
      `FC-1 mismatch in ScenarioBanner: ${s118Text}`
    );

    // Switch to SMR in-place & confirm map canvas never unmounts
    await page.getByRole("button", { name: /Lihat di SMR/i }).click();
    let canvasAlwaysPresent = true;
    for (let i = 0; i < 10; i += 1) {
      if ((await page.locator("canvas.maplibregl-canvas").count()) === 0) {
        canvasAlwaysPresent = false;
        break;
      }
      await page.waitForTimeout(100);
    }
    assert(canvasAlwaysPresent, "P0 FAIL: Map canvas unmounted during Lihat di SMR transition");
    await page.waitForTimeout(400);
    const smrS118Text = await page.getByTestId("scenario-active-banner").textContent();
    assert(
      smrS118Text?.includes("47 unit SMR berubah"),
      `Expected SMR S118 banner after switch, got: ${smrS118Text}`
    );

    // Reset back to baseline in-place & confirm map canvas remains mounted
    await page.getByRole("button", { name: /Reset Baseline/i }).click();
    for (let i = 0; i < 10; i += 1) {
      if ((await page.locator("canvas.maplibregl-canvas").count()) === 0) {
        canvasAlwaysPresent = false;
        break;
      }
      await page.waitForTimeout(100);
    }
    assert(canvasAlwaysPresent, "P0 FAIL: Map canvas unmounted during Kembali ke Baseline transition");
    await page.waitForTimeout(400);

    // D. /verifikasi (P1 compact layout + flat image viewer + human-first labels)
    await gotoReady(page, "/verifikasi");
    await page.waitForSelector('[data-testid="verification-detail-panel"]', { timeout: 30000 });
    await page.waitForSelector('[data-testid="four-image-evidence-viewer"]', { timeout: 15000 });
    await page.waitForTimeout(500);
    const verifDetailTop = await page
      .getByTestId("verification-detail-panel")
      .evaluate((el) => el.getBoundingClientRect().top);
    assert(
      verifDetailTop < 440,
      `Expected verification detail panel high in desktop viewport, got top=${verifDetailTop}px`
    );
    const verifText = await page.textContent("main");
    assert(verifText?.includes("Lahan baku sawah"), "Expected Indonesian 'Lahan baku sawah' on /verifikasi");
    assert(!verifText?.includes("lbs_big"), "Unexpected raw 'lbs_big' identifier in public /verifikasi text");
    await page.screenshot({ path: path.join(OUT_DIR, "04-rc2-1-verifikasi-1440.png") });

    // E. Quick sanity check /ekonomi & /tentang
    await gotoReady(page, "/ekonomi");
    const econHeading = await page.textContent("main");
    assert(econHeading?.includes("Rp204.453.140,92"), "Missing Rp204.453.140,92 on /ekonomi");

    await gotoReady(page, "/tentang");
    const tentangText = await page.textContent("main");
    assert(tentangText?.includes("NOT_AUTHORIZED"), "Missing NOT_AUTHORIZED boundary on /tentang");

    await cdp.send("Page.stopScreencast");
    await walkContext.close();

    assert(recordedFrames.length >= 10, `Expected >=10 screencast frames, got ${recordedFrames.length}`);
    const concatLines = [];
    for (let i = 0; i < recordedFrames.length; i += 1) {
      const cur = recordedFrames[i];
      const next = recordedFrames[i + 1];
      const dur = next ? Math.max(0.05, Math.min(1.0, next.ts - cur.ts)) : 0.5;
      concatLines.push(`file '${cur.path.replace(/\\/g, "/")}'`);
      concatLines.push(`duration ${dur.toFixed(3)}`);
    }
    concatLines.push(`file '${recordedFrames[recordedFrames.length - 1].path.replace(/\\/g, "/")}'`);
    const concatFile = path.join(tmpVideoDir, "frames.txt");
    fs.writeFileSync(concatFile, concatLines.join("\n"), "utf-8");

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
        path.join(OUT_DIR, "ux7_rc2_1_walkthrough.webm"),
      ],
      { stdio: "ignore" }
    );
    fs.rmSync(tmpVideoDir, { recursive: true, force: true });

    // =========================================================================
    // 3. Mobile /peta & /verifikasi (390x844)
    // =========================================================================
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    });
    const mPage = await mobileContext.newPage();
    mPage.on("request", (req) => {
      const u = req.url();
      if (!u.startsWith(BASE_URL) && !u.startsWith("data:") && !u.startsWith("blob:")) {
        externalRequests.push({ route: mPage.url(), url: u });
      }
    });

    await mPage.goto(`${BASE_URL}/peta?scale=300&unit=TB_300_980_33197`, {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });
    await mPage.waitForSelector('[data-map-ready="true"]', { timeout: 25000 });
    await mPage
      .locator('section[role="region"] [data-testid="evidence-inspector"]')
      .waitFor({ state: "visible", timeout: 15000 });
    await mPage.waitForTimeout(800);
    const mobileSheetHasFullUnit = await mPage.evaluate(() => {
      const region = document.querySelector('section[role="region"]');
      return Boolean(
        region &&
          region.textContent?.includes("TB_300_980_33197") &&
          region.textContent?.includes("Tanjung Bunga")
      );
    });
    assert(mobileSheetHasFullUnit, "Mobile snap sheet missing Tanjung Bunga / full unitId");
    await mPage.screenshot({ path: path.join(OUT_DIR, "03-rc2-1-peta-mobile-390.png") });

    await gotoReady(mPage, "/verifikasi");
    await mPage.waitForSelector('[data-testid="four-image-evidence-viewer"]', { timeout: 15000 });
    await mPage.locator('[data-testid="four-image-evidence-viewer"]').scrollIntoViewIfNeeded();
    await mPage.waitForTimeout(400);
    await mPage.screenshot({ path: path.join(OUT_DIR, "05-rc2-1-verifikasi-mobile-390.png") });

    // =========================================================================
    // 4. Composite Contact Sheet
    // =========================================================================
    const tiles = [
      { file: "06-rc2-1-landing-1440.png", title: "01 Landing Regional Map (1440)" },
      { file: "01-rc2-1-landing-mobile-390.png", title: `02 Mobile Landing (CLS ${mobileLandingMetrics.cls})` },
      { file: "02-rc2-1-peta-pmtiles-1440.png", title: "03 /peta Rivers + Grouped Esri (1440)" },
      { file: "03-rc2-1-peta-mobile-390.png", title: "04 Mobile Sheet Clean Header (390)" },
      { file: "04-rc2-1-verifikasi-1440.png", title: "05 /verifikasi Compact Top (1440)" },
      { file: "05-rc2-1-verifikasi-mobile-390.png", title: "06 Mobile 4-Citra Compact (390)" },
    ];

    const htmlCards = tiles
      .map((t) => {
        const b64 = fs.readFileSync(path.join(OUT_DIR, t.file)).toString("base64");
        return `<figure style="margin:0;background:#fff;border:1px solid #d4e2df;border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:8px;">
          <figcaption style="font:600 13px/1.3 sans-serif;color:#102F3A;">${t.title}</figcaption>
          <img src="data:image/png;base64,${b64}" style="width:100%;height:260px;object-fit:cover;object-position:top;border-radius:4px;border:1px solid #e6efed;" />
        </figure>`;
      })
      .join("\n");

    const sheetPage = await mobileContext.newPage();
    await sheetPage.setViewportSize({ width: 1500, height: 920 });
    await sheetPage.setContent(`<!doctype html><html><body style="margin:0;padding:24px;background:#F4F7F6;font-family:sans-serif;">
      <h1 style="margin:0 0 16px;font-size:20px;color:#102F3A;">SMR RC2.1 Final User Acceptance Contact Sheet (${MODE.toUpperCase()})</h1>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;">${htmlCards}</div>
    </body></html>`);
    await sheetPage.waitForTimeout(300);
    await sheetPage.screenshot({
      path: path.join(OUT_DIR, "ux7_rc2_1_contact_sheet.png"),
      fullPage: true,
    });
    await mobileContext.close();

    assert(externalRequests.length === 0, `External requests detected: ${JSON.stringify(externalRequests)}`);
    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join("; ")}`);

    console.log(
      JSON.stringify(
        {
          ok: true,
          mode: MODE,
          mobileLandingCls: mobileLandingMetrics.cls,
          externalRequestsCount: externalRequests.length,
          pmtilesResponsesCount: pmtilesResponses.length,
          pmtilesStatuses: [...new Set(pmtilesResponses.map((r) => r.status))],
          disabledOnlineBasemaps: disabledOnlineCount,
          verifDetailTop,
          pageErrorsCount: pageErrors.length,
          walkthroughVideo: path.join(OUT_DIR, "ux7_rc2_1_walkthrough.webm"),
          contactSheet: path.join(OUT_DIR, "ux7_rc2_1_contact_sheet.png"),
        },
        null,
        2
      )
    );
  } finally {
    if (browser) await browser.close().catch(() => {});
    killProcessTree(server.pid);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
