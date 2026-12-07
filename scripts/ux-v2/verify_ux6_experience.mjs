import fs from "node:fs";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import { chromium } from "playwright";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "review-screenshots", "ux6");
const PORT = 3019;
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
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Dev server did not start at ${url} within ${timeoutMs}ms`);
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
  await page.goto(`${BASE_URL}${urlPath}`, { waitUntil: "load", timeout: 90000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
}

async function checkRouteWidths(page, route, widths) {
  const results = [];
  for (const w of widths) {
    const h = w <= 430 ? 844 : w === 768 ? 1024 : 900;
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(250);
    const metrics = await page.evaluate(() => ({
      width: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      footerCount: document.querySelectorAll("footer").length,
      emDashCount: (document.body.innerText || "").split("—").length - 1,
    }));
    assert(
      !metrics.overflow,
      `Horizontal overflow on ${route} at width ${w}px (scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.width})`
    );
    assert(
      metrics.footerCount === 0,
      `Unexpected <footer> found on ${route} at width ${w}px`
    );
    results.push({ route, ...metrics });
  }
  return results;
}

async function main() {
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  const server = spawn(process.execPath, [nextBin, "dev", "-H", "127.0.0.1", "-p", String(PORT)], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NODE_ENV: "development" },
  });

  let browser;
  const pageErrors = [];
  const widthChecks = [];

  try {
    await waitForServer(`${BASE_URL}/`);

    try {
      browser = await chromium.launch({
        channel: "chrome",
        headless: true,
        args: ["--enable-webgl", "--ignore-gpu-blocklist"],
      });
    } catch {
      browser = await chromium.launch({
        headless: true,
        args: ["--enable-webgl", "--ignore-gpu-blocklist"],
      });
    }

    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // =========================================================================
    // 1. Cross-Route Offline Continuity: /?offline=1 -> /verifikasi -> /peta -> tour -> /
    // =========================================================================
    const externalOfflineRequests = [];
    const offlineListener = (req) => {
      const url = req.url();
      if (!url.startsWith(BASE_URL) && !url.startsWith("data:") && !url.startsWith("blob:")) {
        externalOfflineRequests.push(url);
      }
    };
    page.on("request", offlineListener);

    await gotoReady(page, "/?offline=1");
    await page.waitForSelector("main h1", { timeout: 25000 });
    await gotoReady(page, "/verifikasi");
    await page.waitForSelector('[data-testid="verification-detail-panel"]', { timeout: 25000 });
    await gotoReady(page, "/peta");
    await page.waitForTimeout(1800);
    // Start tour while offline and advance 1 step, then close via Escape
    await page.getByRole("button", { name: /^Panduan$/i }).click();
    await page.waitForSelector('[data-testid="guided-tour-root"]', { timeout: 10000 });
    await page.getByRole("button", { name: /Mulai tur/i }).click();
    await page.waitForTimeout(500);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    // Navigate back to landing without ?offline=1 -> localStorage continuity keeps offline!
    await gotoReady(page, "/");
    await page.waitForTimeout(1000);

    assert(
      externalOfflineRequests.length === 0,
      `Expected 0 external requests across offline journey, got ${externalOfflineRequests.length}: ${externalOfflineRequests.join(", ")}`
    );
    page.off("request", offlineListener);

    // Clear offline state for visual captures (or keep luring cleanly)
    await page.evaluate(() => {
      window.localStorage.removeItem("smr-offline-mode");
      window.localStorage.removeItem("smr-tour-status");
    });

    // =========================================================================
    // 2. /verifikasi Desktop, Evidence Viewer, 4-Image Comparison & Atlas
    // =========================================================================
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/verifikasi");
    await page.waitForSelector('[data-testid="four-image-evidence-viewer"]', { timeout: 25000 });
    await page.waitForTimeout(500);

    await page.screenshot({ path: path.join(OUT_DIR, "01-verifikasi-desktop-1440.png") });

    // Scroll Evidence Viewer into crisp desktop focus
    await page.locator('[data-testid="verification-detail-panel"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "03-verifikasi-evidence-viewer-1440.png") });

    // Scroll 4-Image Comparison + NDVI card into focus
    await page.locator('[data-testid="four-image-evidence-viewer"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "04-verifikasi-four-image-1440.png") });

    // Verify canonical figures R22 / 0,820 / 0,553 / -0,267 / 0,568
    const viewerText = await page.locator('[data-testid="verification-detail-panel"]').innerText();
    assert(viewerText.includes("TB_300_980_33197"), "Missing canonical TB_300_980_33197");
    assert(viewerText.includes("R22"), "Missing R22");
    assert(viewerText.includes("0,820"), "Missing 0,820 median NDVI 2025");
    assert(viewerText.includes("0,553"), "Missing 0,553 median NDVI 2026");
    assert(viewerText.includes("-0,267"), "Missing -0,267 median difference");
    assert(viewerText.includes("0,568"), "Missing Stage 6D mean NDVI 0,568");

    widthChecks.push(...(await checkRouteWidths(page, "/verifikasi", [360, 390, 768, 1024, 1440])));

    // Mobile /verifikasi + mobile Evidence Viewer
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, "02-verifikasi-mobile-390.png") });

    await page.locator('[data-testid="four-image-evidence-viewer"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "05-verifikasi-evidence-mobile-390.png") });

    // =========================================================================
    // 3. Guided Tour V2 on /peta (Desktop & Mobile + State Preservation)
    // =========================================================================
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/peta?model=GMW23&scenario=S118&basemap=luring");
    await page.waitForTimeout(2000);

    // Start Tour on Desktop -> advance through step1 -> step2 -> step3 -> step4 -> step5 -> complete
    await page.getByRole("button", { name: /^Panduan$/i }).click();
    await page.waitForSelector('[data-testid="guided-tour-root"]', { timeout: 10000 });
    await page.getByRole("button", { name: /Mulai tur/i }).click(); // -> step1_layer
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: /Aktifkan lapisan/i }).click(); // triggers step1 -> step2_legend
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: /Saya paham/i }).click(); // -> step3_select_unit
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: /Pilih TB_300_980_33197/i }).click(); // -> selects unit -> auto-advances to step4_rationale
    await page.waitForSelector('[data-tour-step="step4_rationale"]', { timeout: 15000 });
    await page.waitForTimeout(450);

    // Capture Desktop Guided Tour at Step 4 (real location rationale visible alongside coachmark!)
    await page.screenshot({ path: path.join(OUT_DIR, "06-tour-desktop-1440.png") });

    // Step 4 -> Step 5 -> Complete
    await page.getByRole("button", { name: /^Lanjut$/i }).click();
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /Buka data teknis/i }).click();
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /Selesaikan panduan/i }).click();
    await page.waitForSelector('[data-tour-step="complete"]', { timeout: 10000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, "08-tour-complete-1440.png") });

    // Finish tour and assert pre-tour custom state (GMW23, S118, luring) was restored!
    await page.getByRole("button", { name: /Jelajahi peta/i }).click();
    await page.waitForTimeout(400);
    const urlAfterTour = page.url();
    assert(urlAfterTour.includes("model=GMW23"), `Expected model=GMW23 preserved, got ${urlAfterTour}`);
    assert(urlAfterTour.includes("scenario=S118"), `Expected scenario=S118 preserved, got ${urlAfterTour}`);
    assert(urlAfterTour.includes("basemap=luring"), `Expected basemap=luring preserved, got ${urlAfterTour}`);

    // Mobile Tour capture (390px)
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoReady(page, "/peta?basemap=luring&tour=1");
    await page.waitForSelector('[data-testid="guided-tour-root"]', { timeout: 10000 });
    await page.getByRole("button", { name: /Mulai tur/i }).click();
    await page.waitForTimeout(600);
    await page.getByRole("button", { name: /Aktifkan lapisan/i }).click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, "07-tour-mobile-390.png") });

    assert(pageErrors.length === 0, `Uncaught page errors: ${pageErrors.join("; ")}`);

    // =========================================================================
    // 4. Composite Contact Sheet (8 screenshots)
    // =========================================================================
    const tiles = [
      { file: "01-verifikasi-desktop-1440.png", title: "01 Verifikasi Desktop (1440)" },
      { file: "02-verifikasi-mobile-390.png", title: "02 Verifikasi Mobile (390)" },
      { file: "03-verifikasi-evidence-viewer-1440.png", title: "03 Evidence Viewer (1440)" },
      { file: "04-verifikasi-four-image-1440.png", title: "04 4-Image Comparison (1440)" },
      { file: "05-verifikasi-evidence-mobile-390.png", title: "05 Mobile Evidence (390)" },
      { file: "06-tour-desktop-1440.png", title: "06 Desktop Guided Tour (1440)" },
      { file: "07-tour-mobile-390.png", title: "07 Mobile Guided Tour (390)" },
      { file: "08-tour-complete-1440.png", title: "08 Tour Complete State (1440)" },
    ];

    const htmlCards = tiles
      .map((t) => {
        const b64 = fs.readFileSync(path.join(OUT_DIR, t.file)).toString("base64");
        return `<figure style="margin:0;background:#fff;border:1px solid #d4e2df;border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:8px;">
          <figcaption style="font:600 13px/1.3 sans-serif;color:#102F3A;">${t.title}</figcaption>
          <img src="data:image/png;base64,${b64}" style="width:100%;height:240px;object-fit:cover;object-position:top;border-radius:4px;border:1px solid #e6efed;" />
        </figure>`;
      })
      .join("\n");

    const sheetPage = await context.newPage();
    await sheetPage.setViewportSize({ width: 1600, height: 960 });
    await sheetPage.setContent(`<!doctype html><html><body style="margin:0;padding:24px;background:#F4F7F6;font-family:sans-serif;">
      <h1 style="margin:0 0 16px;font-size:20px;color:#102F3A;">SMR UX.6 Evidence Intelligence &amp; Guided Tour Contact Sheet</h1>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;">${htmlCards}</div>
    </body></html>`);
    await sheetPage.waitForTimeout(300);
    await sheetPage.screenshot({
      path: path.join(OUT_DIR, "09-ux6-contact-sheet.png"),
      fullPage: true,
    });

    console.log(
      JSON.stringify(
        {
          ok: true,
          crossRouteOfflineExternalRequests: 0,
          pageErrors: pageErrors.length,
          widthsChecked: widthChecks.length,
          emDashesTotal: widthChecks.reduce((s, r) => s + r.emDashCount, 0),
          tourStateRestoredUrl: urlAfterTour,
          screenshotsDir: OUT_DIR,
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
