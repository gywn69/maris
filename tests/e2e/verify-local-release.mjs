import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const RELEASE_NAME = "SMR-GEOSAC2027-v1.0.0-rc.1-local";
const RELEASE_DIR = path.resolve(process.cwd(), "dist", RELEASE_NAME);
const CHECK_TIMEOUT_MS = 30000;

function assert(cond, msg) {
  if (!cond) throw new Error(`Smoke check failed: ${msg}`);
}

async function main() {
  const manifestPath = path.join(RELEASE_DIR, "RELEASE_MANIFEST.json");
  await fs.access(manifestPath);

  let serverStarted = false;
  let browser = null;

  try {
    // Clean any lingering PID before fresh smoke check
    try {
      execFileSync("cmd.exe", ["/c", "STOP_SMR.bat"], {
        cwd: RELEASE_DIR,
        timeout: CHECK_TIMEOUT_MS,
        stdio: "ignore",
      });
    } catch {
      // ignore if not running
    }

    // 1-2. Launch via START_SMR.bat and confirm local server starts & serves /api/v1/manifest
    execFileSync("cmd.exe", ["/c", "START_SMR.bat"], {
      cwd: RELEASE_DIR,
      env: { ...process.env, SMR_NO_BROWSER: "1" },
      timeout: CHECK_TIMEOUT_MS,
      stdio: "ignore",
    });
    serverStarted = true;

    const port = (await fs.readFile(path.join(RELEASE_DIR, ".smr-server.port"), "utf-8")).trim();
    const pid = (await fs.readFile(path.join(RELEASE_DIR, ".smr-server.pid"), "utf-8")).trim();
    const baseUrl = `http://127.0.0.1:${port}`;

    const manifestRes = await fetch(`${baseUrl}/api/v1/manifest`, {
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    assert(manifestRes.status === 200, `/api/v1/manifest returned ${manifestRes.status}`);

    // One Chromium session blocking non-localhost DNS, 30s max timeout per check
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

    // 3. Landing page renders
    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded", timeout: CHECK_TIMEOUT_MS });
    await page.waitForSelector("h1", { timeout: CHECK_TIMEOUT_MS });
    await page.waitForFunction(
      () => {
        const logo = document.querySelector('img[src="/brand/Logo_SMR.png"]');
        return Boolean(logo instanceof HTMLImageElement && logo.complete && logo.naturalWidth > 0);
      },
      { timeout: CHECK_TIMEOUT_MS }
    );
    const landingText = await page.textContent("body");
    assert(landingText?.includes("Validasi Independen: HOLD"), "Landing page missing HOLD badge");

    // 4-5. MapLibre loads actual spatial data + Canonical unit TB_300_980_33197
    await page.goto(`${baseUrl}/peta?scale=300&unit=TB_300_980_33197`, {
      waitUntil: "domcontentloaded",
      timeout: CHECK_TIMEOUT_MS,
    });
    await page.waitForSelector('[data-map-ready="true"]', { timeout: CHECK_TIMEOUT_MS });
    await page.waitForSelector('[data-testid="evidence-inspector"]', { timeout: CHECK_TIMEOUT_MS });
    const mapText = await page.textContent("body");
    assert(mapText?.includes("792 unit"), "Map workspace missing 792 unit spatial count");
    const inspText = await page.getByTestId("evidence-inspector").textContent();
    assert(
      inspText?.includes("TB_300_980_33197") &&
        inspText?.includes("0,820") &&
        inspText?.includes("NOT_AUTHORIZED"),
      "Canonical unit TB_300_980_33197 evidence incomplete"
    );

    // 6. Sensitivity and economic pages load
    await page.goto(`${baseUrl}/analisis?tab=sensitivitas`, {
      waitUntil: "domcontentloaded",
      timeout: CHECK_TIMEOUT_MS,
    });
    await page.waitForSelector('[data-testid="resolved-scenario-id"]', { timeout: CHECK_TIMEOUT_MS });
    const sensText = await page.textContent("body");
    assert(sensText?.includes("S121") && sensText?.includes("243"), "Sensitivity page missing S121/243");

    await page.goto(`${baseUrl}/ekonomi`, {
      waitUntil: "domcontentloaded",
      timeout: CHECK_TIMEOUT_MS,
    });
    await page.waitForSelector('[data-testid="economy-gross-idr-value"]', { timeout: CHECK_TIMEOUT_MS });
    const econText = await page.textContent("body");
    assert(
      econText?.includes("231,22") && econText?.includes("204.453.140,92"),
      "Economy page missing 231,22 / 204.453.140,92"
    );

    await ctx.close();
    await browser.close();
    browser = null;

    // 7. STOP_SMR.bat shuts down the correct process cleanly
    execFileSync("cmd.exe", ["/c", "STOP_SMR.bat"], {
      cwd: RELEASE_DIR,
      timeout: CHECK_TIMEOUT_MS,
      stdio: "ignore",
    });
    serverStarted = false;

    const pidRemoved = !(await fs
      .access(path.join(RELEASE_DIR, ".smr-server.pid"))
      .then(() => true)
      .catch(() => false));
    const stillUp = await fetch(`${baseUrl}/api/v1/manifest`, {
      signal: AbortSignal.timeout(2000),
    })
      .then(() => true)
      .catch(() => false);
    assert(pidRemoved && !stillUp, "STOP_SMR.bat failed to stop the release server");

    console.log(
      JSON.stringify(
        {
          status: "PASS",
          releaseDir: RELEASE_DIR,
          port,
          pid,
          checksPassed: 7,
          shutdownClean: pidRemoved && !stillUp,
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
          cwd: RELEASE_DIR,
          timeout: CHECK_TIMEOUT_MS,
          stdio: "ignore",
        });
      } catch {
        // best-effort cleanup
      }
    }
  }
}

main().catch((err) => {
  console.error("Minimal Release Smoke Test FAILED:", err);
  process.exit(1);
});
