import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";

const RELEASE_NAME = process.argv[2] ?? "SMR-GEOSAC2027-v1.0.0-rc.2.1-local";
const SOURCE_RELEASE_DIR = path.resolve(process.cwd(), "dist", RELEASE_NAME);
const OUTSIDE_TEMP_DIR = path.join(os.tmpdir(), `smr-rc2-outside-smoke-${Date.now()}`);
const CHECK_TIMEOUT_MS = 30000;

function assert(cond, msg) {
  if (!cond) throw new Error(`RC2 smoke check failed: ${msg}`);
}

async function main() {
  await fs.access(path.join(SOURCE_RELEASE_DIR, "RELEASE_MANIFEST.json"));

  let serverStarted = false;
  let browser = null;
  let activeReleaseDir = OUTSIDE_TEMP_DIR;

  try {
    // Copy RC2 ONCE to an outside-workspace directory (no repeated copying or full tree rehashing)
    await fs.cp(SOURCE_RELEASE_DIR, OUTSIDE_TEMP_DIR, { recursive: true });
    await fs.access(path.join(OUTSIDE_TEMP_DIR, "START_SMR.bat"));

    // 1. Startup via START_SMR.bat + /api/v1/manifest
    execFileSync("cmd.exe", ["/c", "START_SMR.bat"], {
      cwd: activeReleaseDir,
      env: { ...process.env, SMR_NO_BROWSER: "1" },
      timeout: 60000,
      stdio: "ignore",
    });
    serverStarted = true;

    const port = (await fs.readFile(path.join(activeReleaseDir, ".smr-server.port"), "utf-8")).trim();
    const pid = (await fs.readFile(path.join(activeReleaseDir, ".smr-server.pid"), "utf-8")).trim();
    const baseUrl = `http://127.0.0.1:${port}`;

    const manifestRes = await fetch(`${baseUrl}/api/v1/manifest`, {
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    assert(manifestRes.status === 200, `/api/v1/manifest returned ${manifestRes.status}`);

    // Block all non-localhost network access
    browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: [
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost",
      ],
    });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();

    const externalReqs = [];
    const pmtilesReqs = [];
    page.on("request", (req) => {
      const u = req.url();
      if (!u.startsWith(baseUrl) && !u.startsWith("data:") && !u.startsWith("blob:")) {
        externalReqs.push(u);
      }
    });
    page.on("response", (res) => {
      if (res.url().includes("teluk-pakedai.pmtiles")) {
        pmtilesReqs.push(res.status());
      }
    });

    // 2. Landing
    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded", timeout: CHECK_TIMEOUT_MS });
    await page.waitForSelector("h1", { timeout: CHECK_TIMEOUT_MS });
    await page.waitForFunction(
      () => {
        const logo = document.querySelector('img[src="/brand/logo-maris.png"]');
        return Boolean(logo instanceof HTMLImageElement && logo.complete && logo.naturalWidth > 0);
      },
      { timeout: CHECK_TIMEOUT_MS }
    );
    const landingText = await page.textContent("body");
    assert(landingText?.includes("6.181,68 ha"), "Landing missing study area metric");

    // 3-4. Local PMTiles Map + Canonical Location TB_300_980_33197
    await page.goto(`${baseUrl}/peta?scale=300&unit=TB_300_980_33197`, {
      waitUntil: "domcontentloaded",
      timeout: CHECK_TIMEOUT_MS,
    });
    await page.waitForSelector('[data-map-ready="true"]', { timeout: CHECK_TIMEOUT_MS });
    await page.waitForSelector('[data-testid="evidence-inspector"]', { timeout: CHECK_TIMEOUT_MS });
    await page.waitForTimeout(800);
    // Verify grouped Esri disclosure inside BasemapGallery
    await page.getByTestId("basemap-gallery-trigger").click();
    const esriGroup = page.locator("details summary", { hasText: /Peta dasar daring opsional/i });
    assert((await esriGroup.count()) >= 1, "Expected grouped Esri disclosure in BasemapGallery");
    await esriGroup.first().click();
    const disabledOnline = await page
      .locator('[aria-label="Pilih peta dasar"] button[aria-disabled="true"]')
      .count();
    assert(disabledOnline === 4, `Expected 4 disabled Esri basemaps, got ${disabledOnline}`);
    await page.getByTestId("basemap-gallery-trigger").click();
    assert(
      pmtilesReqs.some((st) => st === 200 || st === 206),
      `Local PMTiles did not serve 200/206 range responses: ${JSON.stringify(pmtilesReqs)}`
    );
    const inspText = await page.getByTestId("evidence-inspector").first().textContent();
    assert(
      inspText?.includes("TB_300_980_33197") &&
        inspText?.includes("0,820") &&
        inspText?.includes("NOT_AUTHORIZED"),
      "Canonical location evidence incomplete"
    );

    // 5. Model Comparison (compare=1)
    await page.goto(`${baseUrl}/peta?scale=300&compare=1`, {
      waitUntil: "domcontentloaded",
      timeout: CHECK_TIMEOUT_MS,
    });
    await page.waitForSelector('[data-testid="comparison-toolbar"]', { timeout: CHECK_TIMEOUT_MS });
    const cmpText = await page.getByTestId("comparison-toolbar").textContent();
    assert(cmpText?.includes("136 / 756"), `Model comparison count mismatch: ${cmpText}`);

    // 6. Sensitivity Scenario (/analisis & /peta?model=GMW23&scenario=S118)
    await page.goto(`${baseUrl}/analisis?tab=sensitivitas`, {
      waitUntil: "domcontentloaded",
      timeout: CHECK_TIMEOUT_MS,
    });
    await page.waitForSelector('[data-testid="resolved-scenario-id"]', { timeout: CHECK_TIMEOUT_MS });
    await page
      .getByRole("radiogroup", { name: /Ambang kesepakatan/i })
      .getByRole("radio", { name: "60%" })
      .click();
    await page.waitForFunction(
      () => document.querySelector('[data-testid="resolved-scenario-id"]')?.textContent?.includes("S118"),
      { timeout: CHECK_TIMEOUT_MS }
    );
    await page.goto(`${baseUrl}/peta?model=GMW23&scenario=S118`, {
      waitUntil: "domcontentloaded",
      timeout: CHECK_TIMEOUT_MS,
    });
    await page.waitForSelector('[data-testid="scenario-active-banner"]', { timeout: CHECK_TIMEOUT_MS });
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-testid="scenario-active-banner"]')
          ?.textContent?.includes("berubah"),
      { timeout: CHECK_TIMEOUT_MS }
    );
    const sBannerText = await page.getByTestId("scenario-active-banner").textContent();
    assert(
      sBannerText?.includes("0 unit GMW 2023 berubah") &&
        sBannerText?.includes("pembanding SMR: 47 unit berubah"),
      `GMW23 S118 banner semantic check failed: ${sBannerText}`
    );

    // 7. Economic Calculator
    await page.goto(`${baseUrl}/ekonomi`, {
      waitUntil: "domcontentloaded",
      timeout: CHECK_TIMEOUT_MS,
    });
    await page.waitForSelector('[data-testid="economy-gross-idr-value"]', { timeout: CHECK_TIMEOUT_MS });
    const econText = await page.textContent("body");
    assert(
      econText?.includes("231,22") && econText?.includes("204.453.140,92"),
      "Economic calculator missing expected figures"
    );
    await page.getByRole("button", { name: "k=0" }).click();
    await page.waitForSelector('[data-testid="breakeven-undefined-state"]', {
      timeout: CHECK_TIMEOUT_MS,
    });
    const k0Text = await page.getByTestId("breakeven-undefined-state").textContent();
    assert(k0Text?.includes("Tidak terdefinisi (null"), `Unexpected k=0 output: ${k0Text}`);

    // 8. Evidence Viewer (/verifikasi)
    await page.goto(`${baseUrl}/verifikasi`, {
      waitUntil: "domcontentloaded",
      timeout: CHECK_TIMEOUT_MS,
    });
    await page.waitForSelector('[data-testid="four-image-evidence-viewer"]', { timeout: CHECK_TIMEOUT_MS });
    const verText = await page.textContent("body");
    assert(verText?.includes("R22") && verText?.includes("TB_300_980_33197"), "Verification view missing R22");

    // 9. Guided Tour (?tour=1)
    await page.goto(`${baseUrl}/peta?tour=1`, {
      waitUntil: "domcontentloaded",
      timeout: CHECK_TIMEOUT_MS,
    });
    await page.waitForSelector('[data-testid="guided-tour-root"]', { timeout: CHECK_TIMEOUT_MS });
    const tourRoot = page.getByTestId("guided-tour-root");
    await tourRoot.getByRole("button", { name: /Mulai tur/i }).click();
    await tourRoot.getByRole("button", { name: /Lewati/i }).click();
    await page.waitForFunction(
      () => !document.querySelector('[data-testid="guided-tour-root"]'),
      { timeout: CHECK_TIMEOUT_MS }
    );

    // 10. CSV Export API
    const csvRes = await page.request.get(
      `${baseUrl}/api/v1/export?source=units&scale=300&protocol=absolute&model=GMW23&scenario=S118&unitId=TB_300_980_33197`,
      { timeout: CHECK_TIMEOUT_MS }
    );
    assert(csvRes.status() === 200, `CSV export returned ${csvRes.status()}`);
    const csvBody = await csvRes.text();
    assert(
      csvBody.includes("TB_300_980_33197") &&
        csvBody.includes("Perlu pemeriksaan aset") &&
        csvBody.includes("NOT_AUTHORIZED"),
      "CSV export missing expected content"
    );

    assert(externalReqs.length === 0, `External requests blocked check failed: ${JSON.stringify(externalReqs)}`);

    await ctx.close();
    await browser.close();
    browser = null;

    // 11. Clean Shutdown via STOP_SMR.bat
    execFileSync("cmd.exe", ["/c", "STOP_SMR.bat"], {
      cwd: activeReleaseDir,
      timeout: 60000,
      stdio: "ignore",
    });
    serverStarted = false;

    const pidRemoved = !(await fs
      .access(path.join(activeReleaseDir, ".smr-server.pid"))
      .then(() => true)
      .catch(() => false));
    const stillUp = await fetch(`${baseUrl}/api/v1/manifest`, {
      signal: AbortSignal.timeout(2000),
    })
      .then(() => true)
      .catch(() => false);
    assert(pidRemoved && !stillUp, "STOP_SMR.bat failed to stop server cleanly");

    console.log(
      JSON.stringify(
        {
          status: "PASS",
          sourceReleaseDir: SOURCE_RELEASE_DIR,
          outsideSmokeDir: activeReleaseDir,
          port,
          pid,
          checksPassed: 11,
          pmtilesStatuses: [...new Set(pmtilesReqs)],
          externalRequestsCount: externalReqs.length,
          shutdownClean: pidRemoved && !stillUp,
          crossDevicePhysicalTest: "UNTESTED_SINGLE_HOST_ONLY",
        },
        null,
        2
      )
    );
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (serverStarted) {
      try {
        execFileSync("cmd.exe", ["/c", "STOP_SMR.bat"], {
          cwd: activeReleaseDir,
          timeout: 60000,
          stdio: "ignore",
        });
      } catch {
        // ignore cleanup
      }
    }
    await fs.rm(OUTSIDE_TEMP_DIR, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((err) => {
  console.error("RC2 Outside-Workspace Smoke Test FAILED:", err);
  process.exit(1);
});
