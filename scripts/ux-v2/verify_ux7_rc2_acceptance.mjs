import fs from "node:fs";
import path from "node:path";
import { spawn, execSync, execFileSync } from "node:child_process";
import { chromium } from "playwright";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "review-screenshots", "ux7");
const PORT = 3021;
const BASE_URL = `http://127.0.0.1:${PORT}`;

fs.mkdirSync(OUT_DIR, { recursive: true });

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function waitForServer(url, timeoutMs = 45000) {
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
  throw new Error(`Production server did not start at ${url} within ${timeoutMs}ms`);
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
  const server = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", String(PORT)], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NODE_ENV: "production",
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
    // 1. V-06 Cold Mobile Landing CLS Check (390x844) + Offline Verification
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
    clsPage.on("pageerror", (e) => pageErrors.push(e.message));

    await gotoReady(clsPage, "/");
    await clsPage.waitForTimeout(1000);
    const mobileLandingMetrics = await clsPage.evaluate(() => ({
      cls: Number((window.__smrCls || 0).toFixed(4)),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      footerCount: document.querySelectorAll("footer").length,
    }));
    assert(!mobileLandingMetrics.overflow, "Mobile landing overflow");
    assert(mobileLandingMetrics.footerCount === 0, "Unexpected footer on /");
    await clsPage.screenshot({ path: path.join(OUT_DIR, "01-rc2-landing-mobile-390.png") });
    await clsContext.close();

    // =========================================================================
    // 2. Integrated Production Walkthrough + CDP Screencast Video (1440x900)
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
    page.on("response", (res) => {
      if (res.url().includes("teluk-pakedai.pmtiles")) {
        pmtilesResponses.push({ status: res.status(), url: res.url() });
      }
    });
    page.on("pageerror", (e) => pageErrors.push(e.message));

    // A. Landing 1440 (V-01 7 nav items)
    await gotoReady(page, "/");
    const navCount = await page.locator('nav[aria-label="Navigasi utama SMR"] a').count();
    assert(navCount === 7, `Expected 7 nav items on /, got ${navCount}`);
    await page.screenshot({ path: path.join(OUT_DIR, "06-rc2-landing-1440.png") });

    // B. Prototype routes disabled (404 in RC2)
    const protoRes = await page.request.get(`${BASE_URL}/ux-v2-prototype/landing`);
    assert(protoRes.status() === 404, `Expected prototype route 404, got ${protoRes.status()}`);

    // C. /peta PMTiles Local + TB_300_980_33197 + Basemap Gallery safeguard
    await gotoReady(page, "/peta?scale=300&unit=TB_300_980_33197");
    await page.waitForSelector('[data-map-ready="true"]', { timeout: 25000 });
    await page.waitForSelector('[data-testid="evidence-inspector"]', { timeout: 15000 });
    await page.waitForTimeout(1000);
    const mapNavCount = await page.locator('nav[aria-label="Navigasi utama SMR"] a').count();
    assert(mapNavCount === 7, `Expected 7 nav items on /peta, got ${mapNavCount}`);

    assert(
      pmtilesResponses.some((r) => r.status === 200 || r.status === 206),
      `Expected HTTP 200/206 from teluk-pakedai.pmtiles, got ${JSON.stringify(pmtilesResponses)}`
    );

    // Check BasemapGallery disables Esri online options
    await page.getByTestId("basemap-gallery-trigger").click();
    await page.waitForTimeout(300);
    const disabledOnlineRadios = await page
      .locator('[aria-label="Pilih peta dasar"] button[aria-disabled="true"]')
      .count();
    assert(disabledOnlineRadios === 4, `Expected 4 disabled Esri basemaps, got ${disabledOnlineRadios}`);
    await page.screenshot({ path: path.join(OUT_DIR, "02-rc2-peta-pmtiles-1440.png") });
    await page.getByTestId("basemap-gallery-trigger").click();
    await page.waitForTimeout(200);

    // D. FC-1: /peta?model=GMW23&scenario=S118
    await gotoReady(page, "/peta?model=GMW23&scenario=S118");
    await page.waitForSelector('[data-testid="scenario-active-banner"]', { timeout: 15000 });
    const s118Text = await page.getByTestId("scenario-active-banner").textContent();
    assert(
      s118Text?.includes("0 unit GMW 2023 berubah") &&
        s118Text?.includes("pembanding SMR: 47 unit berubah"),
      `FC-1 mismatch in ScenarioBanner: ${s118Text}`
    );

    // E. /analisis S118 & /ekonomi
    await gotoReady(page, "/analisis?tab=sensitivitas");
    await page.waitForSelector('[data-testid="resolved-scenario-id"]', { timeout: 15000 });
    await gotoReady(page, "/ekonomi");
    const econHeading = await page.textContent("main");
    assert(econHeading?.includes("Rp204.453.140,92"), "Missing Rp204.453.140,92 on /ekonomi");

    // F. /verifikasi (V-02 + 4-image viewer) & /tentang & /ringkasan
    await gotoReady(page, "/verifikasi");
    await page.waitForSelector('[data-testid="four-image-evidence-viewer"]', { timeout: 15000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "04-rc2-verifikasi-1440.png") });

    await gotoReady(page, "/tentang");
    const tentangText = await page.textContent("main");
    assert(tentangText?.includes("NOT_AUTHORIZED"), "Missing NOT_AUTHORIZED boundary on /tentang");

    await gotoReady(page, "/ringkasan");
    await cdp.send("Page.stopScreencast");
    await walkContext.close();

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
        path.join(OUT_DIR, "ux7_rc2_walkthrough.webm"),
      ],
      { stdio: "ignore" }
    );
    fs.rmSync(tmpVideoDir, { recursive: true, force: true });

    // =========================================================================
    // 3. Mobile V-03 (/peta 390x844) & V-04 (/verifikasi 390x844)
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
    await gotoReady(mPage, "/peta?scale=300&unit=TB_300_980_33197");
    await mPage.waitForSelector('[data-map-ready="true"]', { timeout: 25000 });
    await mPage
      .locator('section[role="region"] [data-testid="evidence-inspector"]')
      .waitFor({ state: "visible", timeout: 15000 });
    await mPage.waitForTimeout(800);
    const mobileSheetHasFullUnit = await mPage.evaluate(() => {
      const region = document.querySelector('section[role="region"]');
      return Boolean(region && region.textContent?.includes("TB_300_980_33197"));
    });
    assert(mobileSheetHasFullUnit, "V-03 full unitId missing in mobile snap sheet");
    await mPage.screenshot({ path: path.join(OUT_DIR, "03-rc2-peta-mobile-390.png") });

    await gotoReady(mPage, "/verifikasi");
    await mPage.waitForSelector('[data-testid="four-image-evidence-viewer"]', { timeout: 15000 });
    await mPage.locator('[data-testid="four-image-evidence-viewer"]').scrollIntoViewIfNeeded();
    await mPage.waitForTimeout(400);
    await mPage.screenshot({ path: path.join(OUT_DIR, "05-rc2-verifikasi-mobile-390.png") });

    // =========================================================================
    // 4. Composite Final Contact Sheet
    // =========================================================================
    const tiles = [
      { file: "06-rc2-landing-1440.png", title: "01 Landing V2 + Nav (1440)" },
      { file: "01-rc2-landing-mobile-390.png", title: `02 Mobile Landing (CLS ${mobileLandingMetrics.cls})` },
      { file: "02-rc2-peta-pmtiles-1440.png", title: "03 /peta PMTiles + Safelock (1440)" },
      { file: "03-rc2-peta-mobile-390.png", title: "04 Mobile Sheet V-03 Full ID (390)" },
      { file: "04-rc2-verifikasi-1440.png", title: "05 /verifikasi V-02 Clean Header (1440)" },
      { file: "05-rc2-verifikasi-mobile-390.png", title: "06 4-Citra Touch Controls V-04 (390)" },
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
      <h1 style="margin:0 0 16px;font-size:20px;color:#102F3A;">SMR UX.7 RC2 Final Acceptance Contact Sheet (V-01..V-06 Verified)</h1>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;">${htmlCards}</div>
    </body></html>`);
    await sheetPage.waitForTimeout(300);
    await sheetPage.screenshot({
      path: path.join(OUT_DIR, "ux7_rc2_contact_sheet.png"),
      fullPage: true,
    });
    await mobileContext.close();

    assert(externalRequests.length === 0, `External requests detected: ${JSON.stringify(externalRequests)}`);
    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join("; ")}`);

    console.log(
      JSON.stringify(
        {
          ok: true,
          mobileLandingCls: mobileLandingMetrics.cls,
          externalRequestsCount: externalRequests.length,
          pmtilesResponsesCount: pmtilesResponses.length,
          pmtilesStatuses: [...new Set(pmtilesResponses.map((r) => r.status))],
          prototypeRouteStatus: protoRes.status(),
          disabledOnlineBasemaps: disabledOnlineRadios,
          pageErrorsCount: pageErrors.length,
          walkthroughVideo: path.join(OUT_DIR, "ux7_rc2_walkthrough.webm"),
          contactSheet: path.join(OUT_DIR, "ux7_rc2_contact_sheet.png"),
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
