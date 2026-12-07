import fs from "node:fs";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import { chromium } from "playwright";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "review-screenshots", "ux5");
const PORT = 3018;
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
  await page.waitForSelector("main h1", { timeout: 30000 });
  await page.waitForTimeout(800);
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

    // 1. Check explicit offline mode on / (ZERO external requests)
    const externalRequestsOffline = [];
    const reqListener = (req) => {
      const url = req.url();
      if (
        !url.startsWith(BASE_URL) &&
        !url.startsWith("data:") &&
        !url.startsWith("blob:")
      ) {
        externalRequestsOffline.push(url);
      }
    };
    page.on("request", reqListener);
    await gotoReady(page, "/?offline=1");
    await page.waitForTimeout(1000);
    assert(
      externalRequestsOffline.length === 0,
      `Expected 0 external requests on /?offline=1, got ${externalRequestsOffline.length}: ${externalRequestsOffline.join(", ")}`
    );
    page.off("request", reqListener);

    // 2. Landing page (/) online + screenshots + width checks + interactive check
    await gotoReady(page, "/");
    await page.waitForTimeout(3500);
    await page.screenshot({ path: path.join(OUT_DIR, "01-landing-hero-1440.png") });
    await page.screenshot({ path: path.join(OUT_DIR, "02-landing-full-1440.png"), fullPage: true });

    await page.getByRole("radio", { name: /Statistik Luas/i }).click();
    await page.waitForTimeout(200);
    const landingText = await page.evaluate(() => document.body.innerText);
    assert(landingText.includes("241,39 ha"), "Landing Scene 4 area toggle missing 241,39 ha");

    widthChecks.push(...(await checkRouteWidths(page, "/", [360, 390, 768, 1024, 1440])));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, "03-landing-mobile-390.png") });

    // 3. Ringkasan (/ringkasan)
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/ringkasan");
    await page.screenshot({ path: path.join(OUT_DIR, "04-ringkasan-desktop-1440.png") });
    widthChecks.push(...(await checkRouteWidths(page, "/ringkasan", [360, 390, 768, 1024, 1440])));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "05-ringkasan-mobile-390.png") });

    // 4. Analisis (/analisis — 3 modules)
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/analisis");
    await page.screenshot({ path: path.join(OUT_DIR, "06-analisis-model-1440.png") });

    // Tab 2: Sensitivitas + lazy S118 verification
    await page.getByRole("tab", { name: /Sensitivitas/i }).click();
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: /S118/i }).click();
    await page.waitForSelector('[data-testid="scenario-smr-changed-units"]', { timeout: 15000 });
    await page.waitForTimeout(500);
    const s118Changed = await page.getByTestId("scenario-smr-changed-units").innerText();
    assert(s118Changed.includes("47 unit"), `Expected S118 47 unit, got: ${s118Changed}`);
    await page.evaluate(() => window.scrollTo(0, 460));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "07-analisis-sensitivitas-1440.png") });

    // Tab 3: Multiskala
    await page.getByRole("tab", { name: /Multiskala/i }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "08-analisis-multiskala-1440.png") });
    widthChecks.push(...(await checkRouteWidths(page, "/analisis", [360, 390, 768, 1024, 1440])));

    // 5. Ekonomi (/ekonomi)
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/ekonomi");
    await page.screenshot({ path: path.join(OUT_DIR, "09-ekonomi-desktop-1440.png") });

    await page.getByRole("radio", { name: /50% Aktif/i }).click();
    const gross50 = await page.getByTestId("economy-gross-idr-value").innerText();
    assert(gross50.includes("102.226.570,46"), `Expected 50% gross, got: ${gross50}`);
    await page.getByRole("button", { name: "k=0" }).click();
    const nullBe = await page.getByTestId("breakeven-undefined-state").innerText();
    assert(nullBe.includes("Tidak terdefinisi (null · k = 0)"), `Expected k=0 null state`);

    widthChecks.push(...(await checkRouteWidths(page, "/ekonomi", [360, 390, 768, 1024, 1440])));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, "10-ekonomi-mobile-390.png") });

    // 6. Tentang (/tentang)
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/tentang");
    await page.screenshot({ path: path.join(OUT_DIR, "11-tentang-desktop-1440.png") });
    widthChecks.push(...(await checkRouteWidths(page, "/tentang", [360, 390, 768, 1024, 1440])));

    assert(pageErrors.length === 0, `Uncaught page errors: ${pageErrors.join("; ")}`);

    // 7. Build composite contact sheet of all 11 screenshots
    const tiles = [
      { file: "01-landing-hero-1440.png", title: "01 Landing Hero (1440)" },
      { file: "02-landing-full-1440.png", title: "02 Landing Full (1440)" },
      { file: "03-landing-mobile-390.png", title: "03 Landing Mobile (390)" },
      { file: "04-ringkasan-desktop-1440.png", title: "04 Ringkasan Desktop (1440)" },
      { file: "05-ringkasan-mobile-390.png", title: "05 Ringkasan Mobile (390)" },
      { file: "06-analisis-model-1440.png", title: "06 Analisis Model (1440)" },
      { file: "07-analisis-sensitivitas-1440.png", title: "07 Analisis Sensitivitas (1440)" },
      { file: "08-analisis-multiskala-1440.png", title: "08 Analisis Multiskala (1440)" },
      { file: "09-ekonomi-desktop-1440.png", title: "09 Ekonomi Desktop (1440)" },
      { file: "10-ekonomi-mobile-390.png", title: "10 Ekonomi Mobile (390)" },
      { file: "11-tentang-desktop-1440.png", title: "11 Tentang Desktop (1440)" },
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
    await sheetPage.setViewportSize({ width: 1600, height: 1120 });
    await sheetPage.setContent(`<!doctype html><html><body style="margin:0;padding:24px;background:#F4F7F6;font-family:sans-serif;">
      <h1 style="margin:0 0 16px;font-size:20px;color:#102F3A;">SMR UX.5 Review Contact Sheet (360-1440 px Verified)</h1>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;">${htmlCards}</div>
    </body></html>`);
    await sheetPage.waitForTimeout(300);
    await sheetPage.screenshot({
      path: path.join(OUT_DIR, "12-ux5-contact-sheet.png"),
      fullPage: true,
    });

    console.log(
      JSON.stringify(
        {
          ok: true,
          offlineExternalRequests: 0,
          pageErrors: pageErrors.length,
          widthsChecked: widthChecks.length,
          emDashesTotal: widthChecks.reduce((s, r) => s + r.emDashCount, 0),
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
