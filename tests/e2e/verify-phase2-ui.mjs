import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const PORT = 3127;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(process.cwd(), "test-results", "phase2-screenshots");

async function waitForServer(url, timeoutMs = 25000) {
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
    });

    try {
      const externalRequests = [];
      const consoleErrors = [];
      const localFontResponses = [];

      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
      });

      const page = await context.newPage();
      page.on("request", (req) => {
        const url = req.url();
        if (!url.startsWith(BASE_URL) && !url.startsWith("data:")) {
          externalRequests.push(url);
        }
      });
      page.on("response", (res) => {
        if (res.url().includes("/fonts/") && res.status() === 200) {
          localFontResponses.push(new URL(res.url()).pathname);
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

      // 1. Desktop 1440x900 on /peta (Coastal Glass showcase over Sentinel-2 2026)
      await page.goto(`${BASE_URL}/peta`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);

      const checks1440 = await page.evaluate(() => {
        const logo = document.querySelector('img[alt="Logo SMR"]');
        const nav = document.querySelector('[data-glass-variant="nav"]');
        const panel = document.querySelector('[data-glass-variant="panel"]');
        const inspector = document.querySelector('[data-glass-variant="inspector"]');
        const footerCount = document.querySelectorAll("footer").length;
        return {
          plusJakartaLoaded: document.fonts.check('16px "Plus Jakarta Sans"'),
          ibmPlexMonoLoaded: document.fonts.check('14px "IBM Plex Mono"'),
          logoNaturalSize: logo ? [logo.naturalWidth, logo.naturalHeight] : null,
          navBackdrop: nav ? getComputedStyle(nav).backdropFilter : null,
          panelBackdrop: panel ? getComputedStyle(panel).backdropFilter : null,
          inspectorBackdrop: inspector ? getComputedStyle(inspector).backdropFilter : null,
          footerCount,
        };
      });

      await page.screenshot({
        path: path.join(OUT_DIR, "phase2_peta_1440.png"),
        fullPage: false,
      });

      // Test Opaque Fallback toggle (#F4F7F6)
      await page.getByRole("button", { name: /Kontras Padat/i }).click();
      const opaqueCheck = await page.evaluate(() => {
        const htmlAttr = document.documentElement.getAttribute("data-glass-mode");
        const panel = document.querySelector('[data-glass-variant="panel"]');
        return {
          htmlAttr,
          panelBg: panel ? getComputedStyle(panel).backgroundColor : null,
          panelBackdrop: panel ? getComputedStyle(panel).backdropFilter : null,
        };
      });
      await page.screenshot({
        path: path.join(OUT_DIR, "phase2_peta_opaque_1440.png"),
        fullPage: false,
      });
      if (opaqueCheck.panelBg !== "rgb(244, 247, 246)") {
        throw new Error(`Expected opaque fallback #F4F7F6 rgb(244, 247, 246), got ${opaqueCheck.panelBg}`);
      }
      // Restore glass mode
      await page.getByRole("button", { name: /Mode Padat Aktif/i }).click();

      // 2. Desktop 1440x900 on / (Home Hero over Sentinel-2 2026)
      await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
      await page.screenshot({
        path: path.join(OUT_DIR, "phase2_home_1440.png"),
        fullPage: false,
      });

      // 3. Tablet 1024x768 on /peta
      await page.setViewportSize({ width: 1024, height: 768 });
      await page.goto(`${BASE_URL}/peta`, { waitUntil: "networkidle" });
      await page.screenshot({
        path: path.join(OUT_DIR, "phase2_peta_1024.png"),
        fullPage: false,
      });

      // 4. Mobile 390x844 on /peta + bottom sheet interaction + horizontal overflow check
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${BASE_URL}/peta`, { waitUntil: "networkidle" });
      const mobileOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth <= window.innerWidth;
      });
      await page.screenshot({
        path: path.join(OUT_DIR, "phase2_peta_390.png"),
        fullPage: false,
      });

      // Open mobile bottom sheet inspector
      await page.getByRole("button", { name: /Detail Lokasi/i }).click();
      await page.waitForTimeout(250);
      await page.screenshot({
        path: path.join(OUT_DIR, "phase2_peta_390_sheet.png"),
        fullPage: false,
      });
      await page.keyboard.press("Escape");
      await page.waitForTimeout(150);

      // 5. Automated axe-core checks across all Phase 2 routes (Desktop 1440 & Mobile 390)
      const routes = ["/", "/ringkasan", "/peta", "/analisis", "/ekonomi", "/verifikasi", "/tentang"];
      const axeSummary = [];
      for (const vp of [
        { width: 1440, height: 900, label: "1440x900" },
        { width: 390, height: 844, label: "390x844" },
      ]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        for (const route of routes) {
          await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
          const results = await new AxeBuilder({ page }).analyze();
          axeSummary.push({
            route,
            viewport: vp.label,
            violationsCount: results.violations.length,
            violations: results.violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              description: v.description,
              nodes: v.nodes.length,
            })),
          });
        }
      }

      const report = {
        checks1440,
        opaqueCheck,
        mobileNoHorizontalOverflow: mobileOverflow,
        externalRequestsCount: externalRequests.length,
        externalRequests,
        localFontsServed: [...new Set(localFontResponses)].sort(),
        consoleErrorsCount: consoleErrors.length,
        consoleErrors,
        axeTotalViolations: axeSummary.reduce((acc, r) => acc + r.violationsCount, 0),
        axeSummary,
      };

      console.log(JSON.stringify(report, null, 2));

      if (
        report.externalRequestsCount > 0 ||
        report.consoleErrorsCount > 0 ||
        report.axeTotalViolations > 0 ||
        !checks1440.plusJakartaLoaded ||
        !checks1440.ibmPlexMonoLoaded ||
        checks1440.footerCount !== 0 ||
        !mobileOverflow
      ) {
        process.exitCode = 1;
      }
    } finally {
      await browser.close();
    }
  } catch (err) {
    console.error("Verification failed:", err, "\nServer logs:\n", serverLogs);
    process.exitCode = 1;
  } finally {
    serverProc.kill();
  }
}

main();
