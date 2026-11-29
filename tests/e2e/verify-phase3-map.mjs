import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const PORT = 3128;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(process.cwd(), "test-results", "phase3-screenshots");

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

async function settleMapPaint(page, ms = 700) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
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
  serverProc.stdout.on("data", (d) => {
    serverLogs += d.toString();
  });
  serverProc.stderr.on("data", (d) => {
    serverLogs += d.toString();
  });

  try {
    await waitForServer(`${BASE_URL}/api/v1/manifest`);

    const browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: ["--enable-webgl", "--ignore-gpu-blocklist"],
    });

    try {
      const externalRequests = [];
      const consoleErrors = [];
      const payloadEntries = [];

      const desktopCtx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
      });

      const page = await desktopCtx.newPage();
      let trackingInitialLoad = true;

      page.on("request", (req) => {
        const url = req.url();
        if (!url.startsWith(BASE_URL) && !url.startsWith("data:") && !url.startsWith("blob:")) {
          externalRequests.push(url);
        }
      });

      page.on("response", async (res) => {
        if (!trackingInitialLoad) return;
        try {
          const url = new URL(res.url());
          if (url.origin === BASE_URL && res.status() === 200) {
            const buf = await res.body();
            payloadEntries.push({
              pathname: url.pathname + url.search,
              contentType: res.headers()["content-type"] ?? "",
              bytes: buf.byteLength,
            });
          }
        } catch {
          // ignore cancelled preflights
        }
      });

      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        consoleErrors.push(err.message);
      });

      // =========================================================================
      // 1. Default 300 m Workspace at 1440x900 + Payload & Map Init Measurement
      // =========================================================================
      const navStart = performance.now();
      await page.goto(`${BASE_URL}/peta`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-map-ready="true"]', { timeout: 20000 });
      const totalReadyMs = Math.round(performance.now() - navStart);
      await settleMapPaint(page, 1200);
      trackingInitialLoad = false;

      const workerLoadedOk = payloadEntries.some(
        (p) => p.pathname.includes("/vendor/maplibre-gl-worker.mjs") && p.bytes > 100000
      );
      assert(workerLoadedOk, "Self-hosted MapLibre Web Worker must load with 200 OK");

      const baselineState = await page.evaluate(() => {
        const wrapper = document.querySelector('[data-testid="smr-map-wrapper"]');
        const canvas = document.querySelector("canvas.maplibregl-canvas");
        const aside = document.querySelector('aside[aria-label="Panel lapisan peta dan legenda"]');
        const legendButtons = aside
          ? Array.from(aside.querySelectorAll("button[aria-pressed]"))
              .filter((b) => b instanceof HTMLElement && b.offsetParent !== null)
              .map((b) => b.textContent?.replace(/\s+/g, " ").trim())
          : [];
        return {
          mapReady: wrapper?.getAttribute("data-map-ready"),
          mapInitMs: Number(wrapper?.getAttribute("data-map-init-ms") || "0"),
          mapZoom: Number(wrapper?.getAttribute("data-map-zoom") || "0"),
          canvasSize: canvas ? [canvas.width, canvas.height] : null,
          asideText: aside?.textContent?.replace(/\s+/g, " ") ?? "",
          legendButtons,
          footerCount: document.querySelectorAll("footer").length,
          plusJakartaLoaded: document.fonts.check('16px "Plus Jakarta Sans"'),
          ibmPlexMonoLoaded: document.fonts.check('14px "IBM Plex Mono"'),
        };
      });

      assert(baselineState.mapReady === "true", "MapLibre primary map must reach ready state");
      assert(
        baselineState.canvasSize &&
          baselineState.canvasSize[0] === 1440 &&
          baselineState.canvasSize[1] === 900,
        `Expected 1440x900 MapLibre canvas, got ${JSON.stringify(baselineState.canvasSize)}`
      );
      assert(baselineState.footerCount === 0, "Global footer bar must remain 0");
      assert(baselineState.plusJakartaLoaded && baselineState.ibmPlexMonoLoaded, "Self-hosted fonts must load");
      assert(baselineState.asideText.includes("792 unit"), "Baseline must render 792 spatial units");
      assert(baselineState.asideText.includes("6.181,68 ha"), "Baseline area must equal 6.181,68 ha");

      // Verify exact golden category counts: 28 / 144 / 260 / 36 / 324
      const expectedLegendCounts = ["28", "144", "260", "36", "324"];
      for (let i = 0; i < expectedLegendCounts.length; i++) {
        assert(
          baselineState.legendButtons[i]?.includes(expectedLegendCounts[i]),
          `Legend item ${i} expected count ${expectedLegendCounts[i]}, got ${baselineState.legendButtons[i]}`
        );
      }

      // Verify explicit Stage 5 unavailable layer notices in layer panel
      assert(
        baselineState.asideText.includes("Belum tersedia"),
        "Unavailable Stage 5 layers must be explicitly labeled in layer panel"
      );

      // Capture Default Workspace & 1440x900 Breakpoint Screenshots
      await page.screenshot({
        path: path.join(OUT_DIR, "phase3_1_default_workspace.png"),
        fullPage: false,
      });
      await page.screenshot({
        path: path.join(OUT_DIR, "phase3_peta_1440x900.png"),
        fullPage: false,
      });

      const axeDefaultDesktop = await new AxeBuilder({ page }).analyze();
      assert(
        axeDefaultDesktop.violations.length === 0,
        `axe violations on default 1440x900 /peta: ${JSON.stringify(axeDefaultDesktop.violations)}`
      );

      // =========================================================================
      // 2. Verify Map Zoom NEVER Changes Analytical Resolution
      // =========================================================================
      const zoomBefore = baselineState.mapZoom;
      await page.getByRole("button", { name: "Perbesar peta" }).click();
      await page.waitForTimeout(350);
      await page.getByRole("button", { name: "Perbesar peta" }).click();
      await page.waitForTimeout(350);
      const afterZoomCheck = await page.evaluate(() => {
        const wrapper = document.querySelector('[data-testid="smr-map-wrapper"]');
        const aside = document.querySelector('aside[aria-label="Panel lapisan peta dan legenda"]');
        return {
          zoom: Number(wrapper?.getAttribute("data-map-zoom") || "0"),
          asideText: aside?.textContent ?? "",
          url: window.location.search,
        };
      });
      assert(afterZoomCheck.zoom > zoomBefore, `Expected zoom > ${zoomBefore}, got ${afterZoomCheck.zoom}`);
      assert(
        afterZoomCheck.asideText.includes("792 unit") && !afterZoomCheck.url.includes("scale="),
        "Zooming map must NEVER automatically change analytical resolution"
      );
      await page.getByRole("button", { name: "Kembalikan tampilan ke seluruh wilayah kajian" }).click();
      await page.waitForTimeout(450);

      // =========================================================================
      // 3. Verify Explicit Multiscale Counts (150 m = 2.962, 600 m = 225, 300 m = 792)
      // =========================================================================
      const tScale150 = performance.now();
      await page.getByRole("radio", { name: "150 m" }).click();
      await page.waitForFunction(() =>
        document
          .querySelector('aside[aria-label="Panel lapisan peta dan legenda"]')
          ?.textContent?.includes("2.962 unit")
      );
      const scaleSwitch150Ms = Math.round(performance.now() - tScale150);
      assert(page.url().includes("scale=150"), "URL must sync scale=150");

      await page.getByRole("radio", { name: "600 m" }).click();
      await page.waitForFunction(() =>
        document
          .querySelector('aside[aria-label="Panel lapisan peta dan legenda"]')
          ?.textContent?.includes("225 unit")
      );
      assert(page.url().includes("scale=600"), "URL must sync scale=600");

      await page.getByRole("radio", { name: "300 m" }).click();
      await page.waitForFunction(() =>
        document
          .querySelector('aside[aria-label="Panel lapisan peta dan legenda"]')
          ?.textContent?.includes("792 unit")
      );

      // =========================================================================
      // 4. Village Filter, Category Filter, Filtered CSV Export & Reset
      // =========================================================================
      await page.getByRole("combobox", { name: "Desa Wilayah Kajian" }).click();
      await page.getByRole("option", { name: "Desa Kuala Karang" }).click();
      await page.waitForFunction(() =>
        document
          .querySelector('aside[aria-label="Panel lapisan peta dan legenda"]')
          ?.textContent?.includes("291 unit")
      );

      await page.getByRole("combobox", { name: "Desa Wilayah Kajian" }).click();
      await page.getByRole("option", { name: "Desa Tanjung Bunga" }).click();
      await page.waitForFunction(() =>
        document
          .querySelector('aside[aria-label="Panel lapisan peta dan legenda"]')
          ?.textContent?.includes("501 unit")
      );

      const tFilterStart = performance.now();
      await page
        .locator('aside[aria-label="Panel lapisan peta dan legenda"] button[aria-pressed]:visible')
        .first()
        .click();
      await page.waitForFunction(() => window.location.search.includes("category=ASSET_REVIEW"));
      const categoryFilterMs = Math.round(performance.now() - tFilterStart);

      // Verify filtered CSV export matches active Tanjung Bunga + ASSET_REVIEW filter
      const filteredCsvHref = await page
        .getByRole("link", { name: /Unduh Daftar Terfilter/i })
        .getAttribute("href");
      assert(
        filteredCsvHref?.includes("desa=Tanjung+Bunga") &&
          filteredCsvHref?.includes("category=ASSET_REVIEW"),
        `Filtered CSV href did not reflect active filters: ${filteredCsvHref}`
      );
      const tbAssetLegendText = await page
        .locator('aside[aria-label="Panel lapisan peta dan legenda"] button[aria-pressed]:visible')
        .first()
        .textContent();
      assert(
        tbAssetLegendText?.includes("23"),
        `Expected 23 Tanjung Bunga ASSET_REVIEW units (5 KK + 23 TB = 28), got: ${tbAssetLegendText}`
      );

      const filteredCsvRes = await fetch(`${BASE_URL}${filteredCsvHref}`);
      assert(filteredCsvRes.status === 200, "Filtered CSV export must return 200");
      const filteredCsvLines = (await filteredCsvRes.text()).trim().split(/\r?\n/);
      assert(
        filteredCsvLines.length === 24, // 1 header + 23 Tanjung Bunga ASSET_REVIEW units (5 KK + 23 TB = 28)
        `Expected 24 CSV lines (1 header + 23 TB asset-review units), got ${filteredCsvLines.length}`
      );

      // Reset filters back to baseline
      await page.getByRole("button", { name: "Reset" }).click();
      await page.waitForFunction(
        () =>
          window.location.search === "" &&
          document
            .querySelector('aside[aria-label="Panel lapisan peta dan legenda"]')
            ?.textContent?.includes("792 unit")
      );

      // =========================================================================
      // 5. Unit Search & Canonical TB_300_980_33197 Evidence Inspector + Screenshots #2 & #4
      // =========================================================================
      await page.fill("#unit-search-input", "TB_300_980_33197");
      const tSelectUnit = performance.now();
      await page.getByRole("button", { name: "Cari dan pilih ID unit" }).click();
      await page.waitForSelector('[data-testid="evidence-inspector"]', { timeout: 10000 });
      const unitSelectInspectorMs = Math.round(performance.now() - tSelectUnit);
      await settleMapPaint(page, 850);

      const inspectorTextPlain = await page
        .locator('[data-testid="evidence-inspector"]')
        .textContent();
      assert(inspectorTextPlain?.includes("TB_300_980_33197"), "Inspector must display TB_300_980_33197");
      assert(inspectorTextPlain?.includes("Desa Tanjung Bunga"), "Inspector must display Desa Tanjung Bunga");
      assert(inspectorTextPlain?.includes("9,00 ha (unit terpotong)"), "Inspector must display 9,00 ha");
      assert(inspectorTextPlain?.includes("0,820") && inspectorTextPlain?.includes("0,553"), "Inspector must show Stage 6E.5 median NDVI");
      assert(inspectorTextPlain?.includes("NOT_AUTHORIZED"), "Inspector must show NOT_AUTHORIZED");

      await page.screenshot({
        path: path.join(OUT_DIR, "phase3_2_selected_tb_unit.png"),
        fullPage: false,
      });

      // Expand Progressive Technical Disclosure -> Screenshot #4
      await page.getByTestId("technical-disclosure-trigger").click();
      await page.waitForSelector('[data-testid="technical-disclosure-content"]', { state: "visible" });
      await page.waitForTimeout(200);

      const techText = await page.getByTestId("technical-disclosure-content").textContent();
      assert(techText?.includes("0,568") && techText?.includes("-0,153"), "Technical drawer must show Stage 6D mean NDVI");
      assert(techText?.includes("0,09 ha (raster nominal)"), "Technical drawer must label nominal raster ha");
      assert(techText?.includes("9,0000 ha (unit terpotong)"), "Technical drawer must label clipped unit ha");
      assert(
        techText?.includes("Tidak dihitung (tanpa LBS terpetakan)") && !techText?.includes("Rp0"),
        "Technical drawer must preserve null monetary value instead of Rp0"
      );
      assert(techText?.includes("HOLD (Data tidak tersedia)"), "Technical drawer must keep verified loss/NPV on HOLD");

      // Selected-unit CSV export check
      const singleUnitHref = await page
        .getByRole("link", { name: /Unduh Unit Ini \(CSV\)/i })
        .getAttribute("href");
      const singleCsvRes = await fetch(`${BASE_URL}${singleUnitHref}`);
      assert(singleCsvRes.status === 200, "Selected-unit CSV export must return 200");
      const singleCsvLines = (await singleCsvRes.text()).trim().split(/\r?\n/);
      assert(
        singleCsvLines.length === 2 && singleCsvLines[1].includes("TB_300_980_33197"),
        "Selected-unit CSV must return 1 header + TB_300_980_33197 row"
      );

      await page.screenshot({
        path: path.join(OUT_DIR, "phase3_4_technical_expanded.png"),
        fullPage: false,
      });

      // =========================================================================
      // 6. Scale Change Clears Stale Unit & Offers Parent 600 m Jump
      // =========================================================================
      await page.getByRole("radio", { name: "600 m" }).click();
      await page.waitForFunction(() => !window.location.search.includes("unit="));
      const scaleBannerVisible = await page
        .getByText(/dikosongkan saat beralih ke skala/i)
        .isVisible();
      assert(scaleBannerVisible, "Scale change must explicitly notify cleared cross-scale unit");

      // =========================================================================
      // 7. URL Query State Survives Full Browser Reload
      // =========================================================================
      await page.goto(
        `${BASE_URL}/peta?desa=Tanjung+Bunga&model=GMW23&unit=TB_300_980_33197`,
        { waitUntil: "networkidle" }
      );
      await page.waitForSelector('[data-testid="evidence-inspector"]');
      await page.reload({ waitUntil: "networkidle" });
      await page.waitForSelector('[data-map-ready="true"]');
      await page.waitForSelector('[data-testid="evidence-inspector"]');
      const reloadCheck = await page.evaluate(() => ({
        aside:
          document.querySelector('aside[aria-label="Panel lapisan peta dan legenda"]')
            ?.textContent ?? "",
        inspector:
          document.querySelector('[data-testid="evidence-inspector"]')?.textContent ?? "",
      }));
      assert(
        reloadCheck.aside.includes("501 unit") &&
          reloadCheck.inspector.includes("TB_300_980_33197"),
        "URL state (village, model, selected unit) must survive browser reload"
      );

      // =========================================================================
      // 8. Synchronized Model & Temporal Comparison + Screenshot #3
      // =========================================================================
      await page.goto(
        `${BASE_URL}/peta?compare=1&leftModel=GMW23&rightModel=CGMD23`,
        { waitUntil: "networkidle" }
      );
      await page.waitForSelector('[data-testid="comparison-toolbar"]');
      await page.waitForFunction(
        () => document.querySelectorAll("canvas.maplibregl-canvas").length === 2
      );
      await settleMapPaint(page, 950);

      const compareToolbarText = await page
        .getByTestId("comparison-toolbar")
        .textContent();
      assert(
        compareToolbarText?.includes("148 / 756"),
        `GMW23 vs CGMD23 comparison must show 148 / 756 differing adequate units, got: ${compareToolbarText}`
      );

      // Keyboard swipe slider interaction
      const swipeSlider = page.getByLabel(
        "Pembagi geser perbandingan peta kiri dan kanan"
      );
      await swipeSlider.focus();
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      const sliderVal = await swipeSlider.inputValue();
      assert(Number(sliderVal) === 52, `Expected swipe slider keyboard move to 52, got ${sliderVal}`);

      await page.screenshot({
        path: path.join(OUT_DIR, "phase3_3_model_comparison.png"),
        fullPage: false,
      });

      // Verify Temporal Comparison tab & Stage 5 Raw Unavailable tab
      await page.getByRole("radio", { name: "Citra Temporal" }).click();
      await page.waitForTimeout(250);
      assert(
        page.url().includes("compareTab=temporal"),
        "Temporal comparison tab must sync URL"
      );

      await page.getByRole("radio", { name: "Mangrove Mentah (Stage 5)" }).click();
      await page.waitForTimeout(250);
      const rawUnavailVisible = await page
        .getByText(/Perbandingan Luasan Mangrove Mentah 30 m \(Stage 5\)/i)
        .isVisible();
      assert(
        rawUnavailVisible,
        "Raw Stage 5 mangrove comparison must explicitly render UnavailableDataState"
      );

      // =========================================================================
      // 9. Opaque Accessibility Mode (#F4F7F6) + Screenshot #6
      // =========================================================================
      await page.goto(`${BASE_URL}/peta?unit=TB_300_980_33197`, {
        waitUntil: "networkidle",
      });
      await page.waitForSelector('[data-map-ready="true"]');
      await page.waitForSelector('[data-testid="evidence-inspector"]');
      await settleMapPaint(page, 700);

      const tModelSwitch = performance.now();
      await page.locator('button[aria-label="Model Keputusan"]').click();
      await page.getByRole("option", { name: "Model CGMD 2023" }).click();
      await page.waitForFunction(() => window.location.search.includes("model=CGMD23"));
      const modelSwitchMs = Math.round(performance.now() - tModelSwitch);

      // Switch back to SMR23 and activate Kontras Padat (#F4F7F6)
      await page.locator('button[aria-label="Model Keputusan"]').click();
      await page.getByRole("option", { name: "SMR (Gabungan Bukti)" }).click();
      await page.getByRole("button", { name: /Kontras Padat/i }).click();
      await page.waitForTimeout(200);

      const opaqueState = await page.evaluate(() => {
        const panel = document.querySelector('[data-glass-variant="panel"]');
        const inspector = document.querySelector('[data-glass-variant="inspector"]');
        return {
          modeAttr: document.documentElement.getAttribute("data-glass-mode"),
          panelBg: panel ? getComputedStyle(panel).backgroundColor : null,
          panelBlur: panel ? getComputedStyle(panel).backdropFilter : null,
          inspectorBg: inspector ? getComputedStyle(inspector).backgroundColor : null,
        };
      });
      assert(
        opaqueState.modeAttr === "opaque" &&
          opaqueState.panelBg === "rgb(244, 247, 246)" &&
          opaqueState.inspectorBg === "rgb(244, 247, 246)" &&
          opaqueState.panelBlur === "none",
        `Opaque mode failed check: ${JSON.stringify(opaqueState)}`
      );

      await page.screenshot({
        path: path.join(OUT_DIR, "phase3_6_opaque_mode.png"),
        fullPage: false,
      });

      // Restore glass mode before tablet screenshot
      await page.getByRole("button", { name: /Mode Padat Aktif/i }).click();

      // =========================================================================
      // 10. Tablet Breakpoint 1024x768 Screenshot
      // =========================================================================
      await page.setViewportSize({ width: 1024, height: 768 });
      await page.goto(`${BASE_URL}/peta`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-map-ready="true"]');
      await settleMapPaint(page, 850);
      await page.screenshot({
        path: path.join(OUT_DIR, "phase3_peta_1024x768.png"),
        fullPage: false,
      });

      await desktopCtx.close();

      // =========================================================================
      // 11. Mobile Breakpoint 390x844 + Mobile Bottom-Sheet Inspector (#5) + Escape
      // =========================================================================
      const mobileCtx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        hasTouch: true,
        isMobile: true,
      });
      const mobilePage = await mobileCtx.newPage();
      mobilePage.on("request", (req) => {
        const url = req.url();
        if (!url.startsWith(BASE_URL) && !url.startsWith("data:") && !url.startsWith("blob:")) {
          externalRequests.push(url);
        }
      });
      mobilePage.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });

      await mobilePage.goto(`${BASE_URL}/peta`, { waitUntil: "networkidle" });
      await mobilePage.waitForSelector('[data-map-ready="true"]');
      await settleMapPaint(mobilePage, 850);
      await mobilePage.screenshot({
        path: path.join(OUT_DIR, "phase3_peta_390x844.png"),
        fullPage: false,
      });

      // Select canonical TB_300_980_33197 on mobile -> opens bottom sheet inspector
      await mobilePage.getByRole("button", { name: "Contoh TB_300_980_33197" }).click();
      await mobilePage.waitForSelector('[role="dialog"] [data-testid="evidence-inspector"]', {
        state: "visible",
      });
      await mobilePage.waitForTimeout(350);

      const axeMobileSheet = await new AxeBuilder({ page: mobilePage }).analyze();
      assert(
        axeMobileSheet.violations.length === 0,
        `axe violations on mobile 390x844 bottom sheet: ${JSON.stringify(axeMobileSheet.violations)}`
      );

      await mobilePage.screenshot({
        path: path.join(OUT_DIR, "phase3_5_mobile_inspector.png"),
        fullPage: false,
      });

      // Verify Escape dismisses mobile bottom sheet cleanly
      await mobilePage.keyboard.press("Escape");
      await mobilePage.waitForSelector('[role="dialog"]', { state: "hidden" });

      await mobileCtx.close();

      // =========================================================================
      // 12. Genuine No-WebGL Browser Context Fallback Verification
      // =========================================================================
      const noWebglCtx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
      });
      await noWebglCtx.addInitScript(() => {
        const origGetContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          if (
            type === "webgl" ||
            type === "webgl2" ||
            type === "experimental-webgl"
          ) {
            return null;
          }
          return origGetContext.call(this, type, ...args);
        };
      });

      const noWebglPage = await noWebglCtx.newPage();
      noWebglPage.on("pageerror", (err) => consoleErrors.push(err.message));
      await noWebglPage.goto(`${BASE_URL}/peta`, { waitUntil: "networkidle" });
      await noWebglPage.waitForSelector('[data-testid="no-webgl-fallback"]');

      const fallbackText = await noWebglPage
        .getByTestId("no-webgl-fallback")
        .textContent();
      assert(
        fallbackText?.includes("WebGL Tidak Tersedia pada Perangkat Ini") &&
          fallbackText?.includes("792 unit"),
        "No-WebGL context must automatically activate accessible paginated fallback table"
      );

      await noWebglPage
        .locator('[data-testid="no-webgl-fallback"] button:has-text("Pilih Unit")')
        .first()
        .click();
      await noWebglPage.waitForSelector('[data-testid="evidence-inspector"]');
      await noWebglCtx.close();

      // =========================================================================
      // Final Zero-External / Zero-Error Assertions & Performance Summary
      // =========================================================================
      assert(
        externalRequests.length === 0,
        `Zero external runtime requests allowed, saw: ${JSON.stringify(externalRequests)}`
      );
      assert(
        consoleErrors.length === 0,
        `Zero console/page errors allowed, saw: ${JSON.stringify(consoleErrors)}`
      );

      const totalInitialBytes = payloadEntries.reduce((acc, p) => acc + p.bytes, 0);
      const jsBytes = payloadEntries
        .filter((p) => p.pathname.startsWith("/_next/static/") && p.pathname.endsWith(".js"))
        .reduce((acc, p) => acc + p.bytes, 0);
      const fontBytes = payloadEntries
        .filter((p) => p.pathname.startsWith("/fonts/"))
        .reduce((acc, p) => acc + p.bytes, 0);
      const apiUnitsBytes = payloadEntries
        .filter((p) => p.pathname.startsWith("/api/v1/units"))
        .reduce((acc, p) => acc + p.bytes, 0);
      const imageryBytes = payloadEntries
        .filter((p) => p.pathname.includes(".webp"))
        .reduce((acc, p) => acc + p.bytes, 0);

      const report = {
        status: "PASS",
        testEnvironment: {
          browser: "Google Chrome Headless (WebGL enabled)",
          server: "Next.js 15.5.29 production start on 127.0.0.1 (no artificial network throttling)",
          viewportsVerified: ["1440x900", "1024x768", "390x844", "1280x800 (WebGL disabled)"],
        },
        payloadBreakdownBytes: {
          totalInitialResourcesUncompressedBytes: totalInitialBytes,
          totalInitialResourcesKB: Number((totalInitialBytes / 1024).toFixed(1)),
          jsBundlesKB: Number((jsBytes / 1024).toFixed(1)),
          selfHostedFontsKB: Number((fontBytes / 1024).toFixed(1)),
          baseline300mGeoJsonKB: Number((apiUnitsBytes / 1024).toFixed(1)),
          sentinel2RgbWebpKB: Number((imageryBytes / 1024).toFixed(1)),
          resourceCount: payloadEntries.length,
        },
        measuredTimingsMs: {
          navigationToMapReadyMs: totalReadyMs,
          mapLibreLoadEventMs: baselineState.mapInitMs,
          scaleSwitch300mTo150mMs: scaleSwitch150Ms,
          categoryFilterToggleMs: categoryFilterMs,
          modelSwitchSmrToCgmdMs: modelSwitchMs,
          unitSelectAndInspectorRenderMs: unitSelectInspectorMs,
        },
        externalRequestsCount: externalRequests.length,
        consoleErrorsCount: consoleErrors.length,
        screenshotsSaved: [
          "phase3_peta_1440x900.png",
          "phase3_peta_1024x768.png",
          "phase3_peta_390x844.png",
          "phase3_1_default_workspace.png",
          "phase3_2_selected_tb_unit.png",
          "phase3_3_model_comparison.png",
          "phase3_4_technical_expanded.png",
          "phase3_5_mobile_inspector.png",
          "phase3_6_opaque_mode.png",
        ],
      };

      console.log(JSON.stringify(report, null, 2));
    } finally {
      await browser.close();
    }
  } catch (err) {
    console.error("E2E Phase 3 Verification FAILED:", err);
    if (serverLogs) {
      console.error("Next.js Server Logs:\n", serverLogs);
    }
    process.exitCode = 1;
  } finally {
    serverProc.kill("SIGTERM");
  }
}

main();
