import fs from "node:fs";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import { chromium } from "playwright";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "review-screenshots", "ux4");
const PORT = 3016;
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
  throw new Error(`Server did not start at ${url} within ${timeoutMs}ms`);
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

async function waitMapIdle(page, timeoutMs = 20000) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector('[data-map-ready="true"]', { timeout: timeoutMs });
  try {
    await page.waitForSelector('[data-map-idle="true"]', { timeout: 8000 });
  } catch {
    // continue after grace wait if remote tiles slow
  }
  await page.waitForTimeout(1000);
}

async function checkWidthLayout(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => {
    const overflow =
      document.documentElement.scrollWidth > window.innerWidth + 1;
    const footerCount = document.querySelectorAll("footer").length;
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      overflow,
      scrollWidth: document.documentElement.scrollWidth,
      footerCount,
    };
  });
  assert(
    !metrics.overflow,
    `Horizontal overflow at ${width}x${height}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.width}`
  );
  assert(metrics.footerCount === 0, `Expected 0 footers at ${width}x${height}`);
  return metrics;
}

async function main() {
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  const server = spawn(
    process.execPath,
    [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"],
    {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "production" },
      windowsHide: true,
    }
  );

  let serverLogs = "";
  server.stdout?.on("data", (d) => {
    serverLogs += d.toString();
  });
  server.stderr?.on("data", (d) => {
    serverLogs += d.toString();
  });

  const report = {
    status: "PASS",
    widthsChecked: [],
    functionalChecks: {},
    offlineExternalRequests: [],
    consoleErrors: [],
    screenshots: [],
  };

  let browser;
  try {
    await waitForServer(`${BASE_URL}/api/v1/manifest`);

    browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: ["--enable-webgl", "--ignore-gpu-blocklist"],
    });

    const attachErrorMonitor = (page) => {
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          report.consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        report.consoleErrors.push(err.message);
      });
    };

    // =========================================================================
    // 1. Desktop Default Map (1440x900) + Width Checks (1440, 1280, 1024)
    // =========================================================================
    {
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
      });
      const page = await ctx.newPage();
      attachErrorMonitor(page);

      await page.goto(`${BASE_URL}/peta`, { waitUntil: "networkidle" });
      await waitMapIdle(page);

      // Verify right inspector closed by default & human-first legend labels present
      const defaultUi = await page.evaluate(() => {
        const inspector = document.querySelector('[data-testid="evidence-inspector"]');
        const asideText =
          document.querySelector('aside[aria-label="Panel lapisan peta dan legenda"]')
            ?.textContent ?? "";
        return {
          inspectorOpen: Boolean(inspector),
          asideText,
        };
      });
      assert(!defaultUi.inspectorOpen, "Desktop inspector must be closed by default");
      assert(
        defaultUi.asideText.includes("Periksa lahan produktif") &&
          defaultUi.asideText.includes("Periksa habitat mangrove") &&
          defaultUi.asideText.includes("Bukti belum meyakinkan") &&
          defaultUi.asideText.includes("Data belum cukup") &&
          defaultUi.asideText.includes("Belum ditemukan indikasi") &&
          defaultUi.asideText.includes("792 unit") &&
          defaultUi.asideText.includes("6.181,68 ha") &&
          defaultUi.asideText.includes("bukan berarti lokasi aman"),
        "Legend must render all 5 human-first labels, 792 unit, 6.181,68 ha, and safety warning"
      );
      report.functionalChecks.desktopDefault = true;

      await page.screenshot({
        path: path.join(OUT_DIR, "01_desktop_default_1440x900.png"),
      });
      report.screenshots.push("01_desktop_default_1440x900.png");

      for (const [w, h] of [
        [1440, 900],
        [1280, 800],
        [1024, 768],
      ]) {
        report.widthsChecked.push(await checkWidthLayout(page, w, h));
      }

      // Check scale switching (150m -> 600m -> 300m), protocol, village, category, scenario, basemap
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.getByTestId("desktop-analysis-trigger").click();
      await page.getByRole("radio", { name: "150 m" }).click();
      await page.waitForFunction(() =>
        document
          .querySelector('aside[aria-label="Panel lapisan peta dan legenda"]')
          ?.textContent?.includes("2.962 unit")
      );
      assert(page.url().includes("scale=150"), "URL must sync scale=150");
      await page.getByRole("radio", { name: "300 m" }).click();
      await page.waitForFunction(() =>
        document
          .querySelector('aside[aria-label="Panel lapisan peta dan legenda"]')
          ?.textContent?.includes("792 unit")
      );
      await page.getByRole("radio", { name: "Relatif (%)" }).click();
      await page.waitForFunction(() => window.location.search.includes("protocol=relative"));
      await page.getByRole("radio", { name: "Absolut" }).click();
      await page.waitForFunction(() => !window.location.search.includes("protocol=relative"));
      await page.getByTestId("desktop-analysis-trigger").click();
      report.functionalChecks.scaleAndProtocol = true;

      // Village & category filtering
      await page.getByRole("radio", { name: "T. Bunga" }).click();
      await page.waitForFunction(() =>
        document
          .querySelector('aside[aria-label="Panel lapisan peta dan legenda"]')
          ?.textContent?.includes("501 unit")
      );
      await page.getByRole("button", { name: /^Periksa lahan produktif/i }).click();
      await page.waitForFunction(() => window.location.search.includes("category=ASSET_REVIEW"));
      await page.getByRole("button", { name: "Reset" }).click();
      await page.waitForFunction(() =>
        document
          .querySelector('aside[aria-label="Panel lapisan peta dan legenda"]')
          ?.textContent?.includes("792 unit")
      );
      report.functionalChecks.villageAndCategoryFilter = true;

      // Basemap switching preserves selected unit, model, and filter
      await page.goto(
        `${BASE_URL}/peta?desa=Tanjung+Bunga&model=GMW23&unit=TB_300_980_33197`,
        { waitUntil: "networkidle" }
      );
      await page.waitForSelector('[data-testid="evidence-inspector"]', { timeout: 15000 });
      await page.getByTestId("basemap-gallery-trigger").click();
      await page.getByRole("radio", { name: /Peta terang/i }).click();
      await page.waitForTimeout(300);
      assert(
        page.url().includes("basemap=terang") &&
          page.url().includes("desa=Tanjung+Bunga") &&
          page.url().includes("model=GMW23") &&
          page.url().includes("unit=TB_300_980_33197"),
        `Basemap switch must preserve unit/model/desa, got ${page.url()}`
      );
      report.functionalChecks.basemapPreservesState = true;

      // Scenario S118 verification
      await page.goto(`${BASE_URL}/peta?scenario=S118&unit=TB_300_980_33197`, {
        waitUntil: "networkidle",
      });
      await page.waitForSelector('[data-testid="scenario-active-banner"]', { timeout: 15000 });
      await page.waitForSelector('[data-testid="inspector-scenario-banner"]', { timeout: 15000 });
      report.functionalChecks.scenarioOverlay = true;

      await ctx.close();
    }

    // =========================================================================
    // 2. Desktop Selected-Location State (1440x900)
    // =========================================================================
    {
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
      });
      const page = await ctx.newPage();
      attachErrorMonitor(page);

      await page.goto(`${BASE_URL}/peta?unit=TB_300_980_33197`, {
        waitUntil: "networkidle",
      });
      await page.waitForSelector('[data-testid="evidence-inspector"]:visible', { timeout: 15000 });
      await waitMapIdle(page);

      const inspText = await page.locator('[data-testid="evidence-inspector"]:visible').textContent();
      assert(
        inspText?.includes("TB_300_980_33197") &&
          inspText?.includes("Periksa lahan produktif") &&
          inspText?.includes("Buka Atlas Bukti Hlm. 6") &&
          inspText?.includes("NOT_AUTHORIZED"),
        "Selected inspector must display canonical details, human-first wording, and Evidence Atlas link"
      );

      await page.screenshot({
        path: path.join(OUT_DIR, "02_desktop_selected_1440x900.png"),
      });
      report.screenshots.push("02_desktop_selected_1440x900.png");
      await ctx.close();
    }

    // =========================================================================
    // 3. Desktop Comparison State (1440x900): SMR23 vs CGMD23 (136/756) + Highlight
    // =========================================================================
    {
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
      });
      const page = await ctx.newPage();
      attachErrorMonitor(page);

      await page.goto(`${BASE_URL}/peta?compare=1`, {
        waitUntil: "networkidle",
      });
      await page.waitForSelector('[data-testid="comparison-toolbar"]', { timeout: 15000 });
      await page.waitForFunction(
        () => document.querySelectorAll("canvas.maplibregl-canvas").length === 2
      );
      await waitMapIdle(page);

      const cmpText = await page.getByTestId("comparison-toolbar").textContent();
      assert(
        cmpText?.includes("136 / 756"),
        `Default SMR vs CGMD comparison must show 136 / 756, got: ${cmpText}`
      );
      // Enable highlight disagreement units for visual clarity in screenshot
      await page.getByRole("button", { name: /Sorot beda/i }).click();
      await page.waitForTimeout(350);
      report.functionalChecks.comparison136 = true;

      await page.screenshot({
        path: path.join(OUT_DIR, "03_desktop_comparison_1440x900.png"),
      });
      report.screenshots.push("03_desktop_comparison_1440x900.png");

      // Also verify temporal comparison tab
      await page.getByRole("radio", { name: "Citra Temporal" }).click();
      await page.waitForFunction(() => window.location.search.includes("compareTab=temporal"));
      report.functionalChecks.temporalCompare = true;

      await ctx.close();
    }

    // =========================================================================
    // 4. Tablet (768x1024) + Mobile Widths (360, 390, 430) & Sheets & Comparison
    // =========================================================================
    {
      const ctx = await browser.newContext({
        viewport: { width: 768, height: 1024 },
        hasTouch: true,
        isMobile: true,
      });
      const page = await ctx.newPage();
      attachErrorMonitor(page);

      await page.goto(`${BASE_URL}/peta`, { waitUntil: "networkidle" });
      await waitMapIdle(page);
      report.widthsChecked.push(await checkWidthLayout(page, 768, 1024));
      await page.screenshot({
        path: path.join(OUT_DIR, "04_tablet_768x1024.png"),
      });
      report.screenshots.push("04_tablet_768x1024.png");

      // Mobile widths 360, 390, 430
      for (const w of [360, 390, 430]) {
        report.widthsChecked.push(await checkWidthLayout(page, w, 844));
        // Verify all 4 collapsed sheet actions are visible inside viewport
        const actionsVisible = await page.evaluate(() => {
          const sheet = document.querySelector("section[aria-label]");
          if (!sheet) return false;
          const btns = Array.from(sheet.querySelectorAll("button"));
          return btns.every((b) => {
            const r = b.getBoundingClientRect();
            return r.width > 0 && r.bottom <= window.innerHeight + 1;
          });
        });
        assert(
          actionsVisible,
          `Collapsed sheet actions clipped at mobile width ${w}px`
        );
      }
      report.functionalChecks.mobileCollapsedSheetVisible = true;

      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(300);
      await page.screenshot({
        path: path.join(OUT_DIR, "05_mobile_exploration_390x844.png"),
      });
      report.screenshots.push("05_mobile_exploration_390x844.png");

      // Mobile selected-location sheet
      await page.goto(`${BASE_URL}/peta?unit=TB_300_980_33197`, {
        waitUntil: "networkidle",
      });
      await page.waitForSelector('[data-testid="evidence-inspector"]:visible', { timeout: 15000 });
      await waitMapIdle(page);
      await page.screenshot({
        path: path.join(OUT_DIR, "06_mobile_selected_sheet_390x844.png"),
      });
      report.screenshots.push("06_mobile_selected_sheet_390x844.png");

      // Mobile comparison
      await page.goto(`${BASE_URL}/peta?compare=1`, {
        waitUntil: "networkidle",
      });
      await page.waitForSelector('[data-testid="comparison-toolbar"]', { timeout: 15000 });
      await page.waitForFunction(
        () => document.querySelectorAll("canvas.maplibregl-canvas").length === 2
      );
      await waitMapIdle(page);
      await page.screenshot({
        path: path.join(OUT_DIR, "07_mobile_comparison_390x844.png"),
      });
      report.screenshots.push("07_mobile_comparison_390x844.png");
      report.functionalChecks.mobileComparison = true;

      await ctx.close();
    }

    // =========================================================================
    // 5. Offline Basemap State (1440x900) with ZERO external requests
    // =========================================================================
    {
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
      });
      const page = await ctx.newPage();
      attachErrorMonitor(page);

      page.on("request", (req) => {
        const u = req.url();
        if (!u.startsWith(BASE_URL) && !u.startsWith("data:") && !u.startsWith("blob:")) {
          report.offlineExternalRequests.push(u);
        }
      });

      await page.goto(`${BASE_URL}/peta?basemap=luring`, {
        waitUntil: "networkidle",
      });
      await waitMapIdle(page);

      assert(
        report.offlineExternalRequests.length === 0,
        `Offline basemap must make 0 external requests, saw: ${JSON.stringify(report.offlineExternalRequests)}`
      );
      report.functionalChecks.offlineBasemapZeroExternal = true;

      await page.screenshot({
        path: path.join(OUT_DIR, "08_offline_basemap_1440x900.png"),
      });
      report.screenshots.push("08_offline_basemap_1440x900.png");
      await ctx.close();
    }

    // =========================================================================
    // 6. No-WebGL Fallback Verification
    // =========================================================================
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.addInitScript(() => {
        const orig = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") {
            return null;
          }
          return orig.call(this, type, ...args);
        };
      });
      const page = await ctx.newPage();
      await page.goto(`${BASE_URL}/peta`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-testid="no-webgl-fallback"]', { timeout: 10000 });
      report.functionalChecks.noWebglFallback = true;
      await ctx.close();
    }

    // =========================================================================
    // 7. Contact Sheet (09_contact_sheet_ux4.png)
    // =========================================================================
    {
      const cards = [
        { file: "01_desktop_default_1440x900.png", title: "01 · Desktop Default (1440×900)" },
        { file: "02_desktop_selected_1440x900.png", title: "02 · Desktop Selected Unit (1440×900)" },
        { file: "03_desktop_comparison_1440x900.png", title: "03 · Desktop Comparison SMR vs CGMD (136/756)" },
        { file: "04_tablet_768x1024.png", title: "04 · Tablet Exploration (768×1024)" },
        { file: "05_mobile_exploration_390x844.png", title: "05 · Mobile Exploration (390×844)" },
        { file: "06_mobile_selected_sheet_390x844.png", title: "06 · Mobile Selected Sheet (390×844)" },
        { file: "07_mobile_comparison_390x844.png", title: "07 · Mobile Comparison (390×844)" },
        { file: "08_offline_basemap_1440x900.png", title: "08 · Offline PMTiles Basemap (0 External Req)" },
      ];

      const htmlCards = cards
        .map((c) => {
          const b64 = fs.readFileSync(path.join(OUT_DIR, c.file)).toString("base64");
          return `<div class="card"><div class="hdr">${c.title}</div><div class="imgwrap"><img src="data:image/png;base64,${b64}" /></div></div>`;
        })
        .join("\n");

      const html = `<!doctype html>
      <html>
      <head><meta charset="utf-8" />
      <style>
        body { margin: 0; padding: 36px; background: #0E2730; color: #F4F7F6; font-family: system-ui, sans-serif; }
        .top { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 24px; border-bottom: 1px solid rgba(183,213,203,0.25); padding-bottom: 14px; }
        h1 { margin: 0; font-size: 26px; font-weight: 700; }
        .sub { font-size: 14px; color: #B7D5CB; }
        .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
        .card { background: #143743; border: 1px solid rgba(183,213,203,0.22); border-radius: 10px; overflow: hidden; display: flex; flex-direction: column; }
        .hdr { padding: 10px 14px; font-size: 13px; font-weight: 700; border-bottom: 1px solid rgba(183,213,203,0.16); color: #FFFFFF; }
        .imgwrap { background: #0A1D24; padding: 10px; display: flex; align-items: center; justify-content: center; height: 340px; }
        img { max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 4px; }
      </style></head>
      <body>
        <div class="top">
          <h1>SMR UX.4 — Approved Spatial Experience (/peta) Contact Sheet</h1>
          <div class="sub">Teluk Pakedai (Kuala Karang &amp; Tanjung Bunga) · feat/ui-ux-v2</div>
        </div>
        <div class="grid">${htmlCards}</div>
      </body></html>`;

      const ctx = await browser.newContext({ viewport: { width: 2200, height: 960 } });
      const page = await ctx.newPage();
      await page.setContent(html, { waitUntil: "load" });
      await page.screenshot({
        path: path.join(OUT_DIR, "09_contact_sheet_ux4.png"),
        fullPage: true,
      });
      report.screenshots.push("09_contact_sheet_ux4.png");
      await ctx.close();
    }

    assert(
      report.consoleErrors.length === 0,
      `Console/page errors detected: ${JSON.stringify(report.consoleErrors)}`
    );

    console.log(JSON.stringify(report, null, 2));
  } finally {
    if (browser) await browser.close();
    killProcessTree(server.pid);
    if (serverLogs && report.consoleErrors.length > 0) {
      console.error(serverLogs);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
