import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";

const PORT = 3133;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve(process.cwd(), "review-screenshots", "phase6");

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
  const scenarioFetches = [];

  const attachGuards = (page) => {
    page.on("request", (req) => {
      const u = req.url();
      if (!u.startsWith(BASE_URL) && !u.startsWith("data:") && !u.startsWith("blob:")) {
        externalRequests.push(u);
      }
      if (u.includes("/api/v1/scenarios/")) {
        scenarioFetches.push(u);
      }
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));
  };

  const checkLayoutAndFonts = async (page, label) => {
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
    assert(info.hasMono, `IBM Plex Mono not loaded on ${label}`);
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
      // 1. Sensitivity Explorer (/analisis?tab=sensitivitas) Default, Rapid Toggle & S118
      // =========================================================================
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
      });
      const page = await ctx.newPage();
      attachGuards(page);

      let transferBytes = 0;
      page.on("response", async (res) => {
        try {
          if (new URL(res.url()).origin === BASE_URL && res.status() === 200) {
            transferBytes += (await res.body()).byteLength;
          }
        } catch {
          // ignore
        }
      });

      const tAnalisis0 = performance.now();
      await page.goto(`${BASE_URL}/analisis?tab=sensitivitas`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      const analisisLoadMs = Math.round(performance.now() - tAnalisis0);
      await checkLayoutAndFonts(page, "analisis-sensitivitas-1440");

      const defaultId = await page.getByTestId("resolved-scenario-id").textContent();
      assert(defaultId?.includes("S121"), `Expected baseline S121, got ${defaultId}`);
      await page.screenshot({
        path: path.join(OUT_DIR, "phase6_sensitivity_default_1440x900.png"),
      });

      // Rapid parameter switches: 60% -> 90% -> 60% (verifies no stale/contradictory response wins)
      const tScen0 = performance.now();
      await page.getByRole("radio", { name: "90%" }).click();
      await page.getByRole("radio", { name: "60%", exact: true }).nth(1).click();
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-testid="resolved-scenario-id"]')
            ?.textContent?.includes("S118") &&
          document
            .querySelector('[data-testid="scenario-smr-changed-units"]')
            ?.textContent?.includes("47 unit"),
        { timeout: 10000 }
      );
      const scenarioLoadMs = Math.round(performance.now() - tScen0);

      // Assert lazy loading (only targeted shards fetched, nowhere near 243)
      assert(
        scenarioFetches.length <= 3,
        `Expected lazy scenario loading (<=3 fetches), got ${scenarioFetches.length}`
      );

      await page.screenshot({
        path: path.join(OUT_DIR, "phase6_sensitivity_s118_1440x900.png"),
      });

      const axeSens = await new AxeBuilder({ page }).analyze();
      assert(
        axeSens.violations.length === 0,
        `axe violations on sensitivity: ${JSON.stringify(axeSens.violations)}`
      );

      // =========================================================================
      // 2. Map Integration (/peta?scale=300&protocol=absolute&scenario=S118)
      // =========================================================================
      const tMap0 = performance.now();
      await page.getByRole("link", { name: /Buka S118 di Peta/i }).click();
      await page.waitForSelector('[data-testid="scenario-active-banner"]', { timeout: 15000 });
      await page.waitForSelector('[data-map-ready="true"]', { timeout: 20000 });
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-testid="scenario-active-banner"]')
            ?.textContent?.includes("47 unit SMR berubah"),
        { timeout: 10000 }
      );
      const mapScenarioMs = Math.round(performance.now() - tMap0);
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      });
      await page.waitForTimeout(1000);
      await checkLayoutAndFonts(page, "peta-scenario-s118");
      await page.screenshot({
        path: path.join(OUT_DIR, "phase6_map_scenario_s118_1440x900.png"),
      });

      // =========================================================================
      // 3. Multiscale Robustness (/analisis?tab=multiskala)
      // =========================================================================
      await page.goto(`${BASE_URL}/analisis?tab=multiskala`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      await checkLayoutAndFonts(page, "analisis-multiskala-1440");
      const msText = await page.textContent("body");
      assert(msText?.includes("69,83%"), "Missing 69,83% multiscale golden figure");
      assert(msText?.includes("47 / 28 / 20"), "Missing 47 / 28 / 20 asset counts");
      await page.screenshot({
        path: path.join(OUT_DIR, "phase6_multiscale_1440x900.png"),
      });

      // =========================================================================
      // 4. Economic Intelligence (/ekonomi): Overview, Calculator, Null & k=0
      // =========================================================================
      const tEk0 = performance.now();
      await page.goto(`${BASE_URL}/ekonomi`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      const ekonomiLoadMs = Math.round(performance.now() - tEk0);
      await checkLayoutAndFonts(page, "ekonomi-1440");

      const initialGross = await page.getByTestId("economy-gross-idr-value").textContent();
      assert(
        initialGross?.includes("204.453.140,92"),
        `Expected Rp204.453.140,92, got ${initialGross}`
      );
      await page.screenshot({
        path: path.join(OUT_DIR, "phase6_ekonomi_overview_1440x900.png"),
      });

      // Calculator interaction: 50% fraction + k=0 undefined break-even
      const tCalc0 = performance.now();
      await page.getByRole("radio", { name: /50% Aktif/i }).click();
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-testid="economy-gross-idr-value"]')
            ?.textContent?.includes("102.226.570,46"),
        { timeout: 5000 }
      );
      const calcLatencyMs = Math.round(performance.now() - tCalc0);

      await page.getByRole("button", { name: "k=0" }).click();
      await page.waitForSelector('[data-testid="breakeven-undefined-state"]', { timeout: 5000 });
      await page.screenshot({
        path: path.join(OUT_DIR, "phase6_ekonomi_calculator_k0_1440x900.png"),
      });

      // Select Kuala Karang (0 ha LBS -> explicit null state)
      await page.getByRole("combobox", { name: /Pilih Cakupan \/ Kelompok Unit/i }).click();
      await page.getByRole("option", { name: /Desa Kuala Karang/i }).click();
      await page.waitForSelector('[data-testid="economy-calc-null-state"]', { timeout: 5000 });
      await page.locator('[data-testid="economy-calc-null-state"]').scrollIntoViewIfNeeded();
      await page.screenshot({
        path: path.join(OUT_DIR, "phase6_ekonomi_null_and_hold_1440x900.png"),
      });

      const axeEkonomi = await new AxeBuilder({ page }).analyze();
      assert(
        axeEkonomi.violations.length === 0,
        `axe violations on /ekonomi: ${JSON.stringify(axeEkonomi.violations)}`
      );

      // Verify CSV export endpoint returns 200 CSV
      const expRes = await fetch(`${BASE_URL}/api/v1/export?source=economy_context`);
      assert(expRes.status === 200, `Economy CSV export failed: ${expRes.status}`);

      await ctx.close();

      // =========================================================================
      // 5. Tablet (1024x768) & Mobile (390x844) Layout + Accessibility Verification
      // =========================================================================
      const tabCtx = await browser.newContext({
        viewport: { width: 1024, height: 768 },
        deviceScaleFactor: 1,
      });
      const tabPage = await tabCtx.newPage();
      attachGuards(tabPage);
      await tabPage.goto(`${BASE_URL}/ekonomi`, { waitUntil: "networkidle" });
      await tabPage.evaluate(() => document.fonts.ready);
      await checkLayoutAndFonts(tabPage, "ekonomi-1024");
      await tabPage.screenshot({
        path: path.join(OUT_DIR, "phase6_ekonomi_1024x768.png"),
      });
      await tabCtx.close();

      const mobCtx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
      });
      const mobPage = await mobCtx.newPage();
      attachGuards(mobPage);
      await mobPage.goto(`${BASE_URL}/analisis?tab=sensitivitas`, { waitUntil: "networkidle" });
      await mobPage.evaluate(() => document.fonts.ready);
      await checkLayoutAndFonts(mobPage, "analisis-sensitivitas-390");
      await mobPage.screenshot({
        path: path.join(OUT_DIR, "phase6_sensitivity_390x844.png"),
      });
      const axeMobSens = await new AxeBuilder({ page: mobPage }).analyze();
      assert(
        axeMobSens.violations.length === 0,
        `axe violations on mobile sensitivity: ${JSON.stringify(axeMobSens.violations)}`
      );

      await mobPage.goto(`${BASE_URL}/ekonomi`, { waitUntil: "networkidle" });
      await mobPage.evaluate(() => document.fonts.ready);
      await checkLayoutAndFonts(mobPage, "ekonomi-390");
      await mobPage.screenshot({
        path: path.join(OUT_DIR, "phase6_ekonomi_390x844.png"),
      });
      const axeMobEk = await new AxeBuilder({ page: mobPage }).analyze();
      assert(
        axeMobEk.violations.length === 0,
        `axe violations on mobile /ekonomi: ${JSON.stringify(axeMobEk.violations)}`
      );
      await mobCtx.close();

      assert(externalRequests.length === 0, `External requests detected: ${externalRequests.join(", ")}`);
      assert(consoleErrors.length === 0, `Console errors detected: ${consoleErrors.join(" | ")}`);

      console.log(
        JSON.stringify(
          {
            status: "PASS",
            outDir: OUT_DIR,
            measured: {
              analisisSensitivityLoadMs: analisisLoadMs,
              ekonomiLoadMs,
              scenarioShardSwitchMs: scenarioLoadMs,
              mapScenarioIntegrationMs: mapScenarioMs,
              calculatorFractionLatencyMs: calcLatencyMs,
              initialAnalisisTransferKB: Number((transferBytes / 1024).toFixed(1)),
              scenarioApiCallsMade: scenarioFetches.length,
            },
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
  console.error("E2E Phase 6 Verification FAILED:", err);
  process.exit(1);
});
