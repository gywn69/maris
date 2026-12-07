import fs from "node:fs";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import { chromium } from "playwright";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "review-screenshots", "ux-v2-prototype");
const PORT = 3015;
const BASE_URL = `http://127.0.0.1:${PORT}`;

fs.mkdirSync(OUT_DIR, { recursive: true });

async function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Dev server did not become ready at ${url} within ${timeoutMs}ms`);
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
    // process may have exited already
  }
}

async function waitForPageReady(page, selector, timeoutMs = 20000) {
  await page.evaluate(() => document.fonts.ready);
  if (selector) {
    try {
      await page.waitForSelector(selector, { timeout: timeoutMs });
    } catch {
      // continue after grace wait if tiles take slightly longer
    }
  }
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await page.waitForTimeout(1600);
}

async function main() {
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  const server = spawn(process.execPath, [nextBin, "dev", "-p", String(PORT), "-H", "127.0.0.1"], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  let serverLogs = "";
  server.stdout?.on("data", (d) => {
    serverLogs += d.toString();
  });
  server.stderr?.on("data", (d) => {
    serverLogs += d.toString();
  });

  const stats = {
    esriTile200: 0,
    esriTileFail: 0,
    consoleErrors: [],
    overflowChecks: [],
    loadingZeroCountLeak: false,
  };

  let browser;
  try {
    await waitForServer(`${BASE_URL}/api/v1/manifest`);

    browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: [
        "--enable-webgl",
        "--ignore-gpu-blocklist",
      ],
    });

    const attachMonitors = (page) => {
      page.on("response", (res) => {
        if (res.url().includes("arcgisonline.com")) {
          if (res.status() >= 200 && res.status() < 400) stats.esriTile200 += 1;
          else stats.esriTileFail += 1;
        }
      });
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          stats.consoleErrors.push(msg.text());
        }
      });
    };

    // 1. Desktop Landing (1440x900 + fullPage + Mobile 390x844)
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      attachMonitors(page);
      await page.goto(`${BASE_URL}/ux-v2-prototype/landing`, { waitUntil: "networkidle" });
      await waitForPageReady(page, '[data-hero-map-idle="true"]');
      await page.screenshot({ path: path.join(OUT_DIR, "01_landing_desktop_1440x900.png") });
      await page.screenshot({
        path: path.join(OUT_DIR, "01b_landing_desktop_full_1440.png"),
        fullPage: true,
      });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      stats.overflowChecks.push({ screen: "landing_desktop", overflow });
      await ctx.close();
    }

    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      attachMonitors(page);
      await page.goto(`${BASE_URL}/ux-v2-prototype/landing`, { waitUntil: "networkidle" });
      await waitForPageReady(page, '[data-hero-map-idle="true"]');
      await page.screenshot({ path: path.join(OUT_DIR, "01c_landing_mobile_390x844.png") });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      stats.overflowChecks.push({ screen: "landing_mobile", overflow });
      await ctx.close();
    }

    // 2. Desktop WebGIS Default Exploration (1440x900)
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      attachMonitors(page);
      await page.goto(`${BASE_URL}/ux-v2-prototype/peta`, { waitUntil: "networkidle" });
      await waitForPageReady(page, '[data-map-idle="true"]');
      await page.screenshot({
        path: path.join(OUT_DIR, "02_webgis_desktop_exploration_1440x900.png"),
      });
      await ctx.close();
    }

    // 3. Mobile WebGIS Exploration (390x844)
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      attachMonitors(page);
      await page.goto(`${BASE_URL}/ux-v2-prototype/peta`, { waitUntil: "networkidle" });
      await waitForPageReady(page, '[data-map-idle="true"]');
      await page.screenshot({
        path: path.join(OUT_DIR, "03_webgis_mobile_exploration_390x844.png"),
      });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      stats.overflowChecks.push({ screen: "webgis_mobile", overflow });
      await ctx.close();
    }

    // 4. Mobile Selected-Location Bottom Sheet (390x844)
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      attachMonitors(page);
      await page.goto(
        `${BASE_URL}/ux-v2-prototype/peta?unit=TB_300_980_33197&sheet=medium`,
        { waitUntil: "networkidle" }
      );
      await page.locator('section >> text="Perlu pemeriksaan aset"').waitFor({ state: "visible", timeout: 20000 });
      await waitForPageReady(page, '[data-map-idle="true"]');
      await page.screenshot({
        path: path.join(OUT_DIR, "04_webgis_mobile_selected_sheet_390x844.png"),
      });
      await ctx.close();
    }

    // 5. Desktop Selected-Location Inspector (1440x900)
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      attachMonitors(page);
      await page.goto(`${BASE_URL}/ux-v2-prototype/peta?unit=TB_300_980_33197`, {
        waitUntil: "networkidle",
      });
      await page.locator('aside[aria-label="Detail lokasi terpilih"] >> text="Perlu pemeriksaan aset"').waitFor({ state: "visible", timeout: 20000 });
      await waitForPageReady(page, '[data-map-idle="true"]');
      await page.screenshot({
        path: path.join(OUT_DIR, "05_webgis_desktop_inspector_1440x900.png"),
      });
      await ctx.close();
    }

    // 6. Desktop Comparison State (1440x900)
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      attachMonitors(page);
      await page.goto(`${BASE_URL}/ux-v2-prototype/peta?compare=1`, {
        waitUntil: "networkidle",
      });
      await waitForPageReady(page, '[data-map-idle="true"]');
      await page.screenshot({
        path: path.join(OUT_DIR, "06_webgis_desktop_comparison_1440x900.png"),
      });
      await ctx.close();
    }

    // 7. Basemap Selector Gallery (1440x900)
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      attachMonitors(page);
      await page.goto(`${BASE_URL}/ux-v2-prototype/peta?gallery=1`, {
        waitUntil: "networkidle",
      });
      await waitForPageReady(page, '[data-map-idle="true"]');
      await page.screenshot({
        path: path.join(OUT_DIR, "07_basemap_gallery_desktop_1440x900.png"),
      });
      await ctx.close();
    }

    // 8. Side-by-Side Esri Imagery vs Light Gray (1440x900)
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      attachMonitors(page);
      await page.goto(`${BASE_URL}/ux-v2-prototype/basemap-compare`, {
        waitUntil: "networkidle",
      });
      await waitForPageReady(page, '[data-compare-idle="true"]');
      await page.screenshot({
        path: path.join(OUT_DIR, "08_esri_imagery_vs_lightgray_1440x900.png"),
      });
      await ctx.close();
    }

    // Zero-count loading verification check
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      await page.goto(`${BASE_URL}/ux-v2-prototype/peta?loading=1`, {
        waitUntil: "domcontentloaded",
      });
      await page.waitForTimeout(800);
      const legendText = await page.locator("aside").innerText();
      if (/\b0\b|0 petak|0,00 ha/i.test(legendText)) {
        stats.loadingZeroCountLeak = true;
      }
      await ctx.close();
    }

    // 9. Generate High-Res Contact Sheet (09_contact_sheet_ux_v2.png)
    {
      const cards = [
        { file: "01_landing_desktop_1440x900.png", title: "01 · Landing Desktop (1440×900)" },
        { file: "02_webgis_desktop_exploration_1440x900.png", title: "02 · Desktop Exploration (1440×900)" },
        { file: "03_webgis_mobile_exploration_390x844.png", title: "03 · Mobile Exploration (390×844)" },
        { file: "04_webgis_mobile_selected_sheet_390x844.png", title: "04 · Mobile Selected Sheet (390×844)" },
        { file: "05_webgis_desktop_inspector_1440x900.png", title: "05 · Desktop Inspector (1440×900)" },
        { file: "06_webgis_desktop_comparison_1440x900.png", title: "06 · Desktop Comparison (1440×900)" },
        { file: "07_basemap_gallery_desktop_1440x900.png", title: "07 · Basemap Gallery (1440×900)" },
        { file: "08_esri_imagery_vs_lightgray_1440x900.png", title: "08 · Esri Imagery vs Light Gray" },
      ];

      const htmlCards = cards
        .map((c) => {
          const b64 = fs.readFileSync(path.join(OUT_DIR, c.file)).toString("base64");
          return `
            <div class="card">
              <div class="hdr">${c.title}</div>
              <div class="imgwrap"><img src="data:image/png;base64,${b64}" /></div>
            </div>`;
        })
        .join("\n");

      const html = `<!doctype html>
      <html>
      <head>
        <meta charset="utf-8" />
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
        </style>
      </head>
      <body>
        <div class="top">
          <h1>SMR UX.3 — High-Fidelity Visual Prototype &amp; Esri Basemap Contact Sheet</h1>
          <div class="sub">Teluk Pakedai (Kuala Karang &amp; Tanjung Bunga) · feat/ui-ux-v2</div>
        </div>
        <div class="grid">${htmlCards}</div>
      </body>
      </html>`;

      const ctx = await browser.newContext({ viewport: { width: 2200, height: 960 } });
      const page = await ctx.newPage();
      await page.setContent(html, { waitUntil: "load" });
      await page.screenshot({
        path: path.join(OUT_DIR, "09_contact_sheet_ux_v2.png"),
        fullPage: true,
      });
      await ctx.close();
    }

    console.log(JSON.stringify(stats, null, 2));
  } finally {
    if (browser) await browser.close();
    killProcessTree(server.pid);
    if (serverLogs && (stats.consoleErrors.length > 0 || !fs.existsSync(path.join(OUT_DIR, "09_contact_sheet_ux_v2.png")))) {
      console.error("--- NEXT SERVER LOGS ---\n" + serverLogs);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
