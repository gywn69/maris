import { spawn } from "node:child_process";
import { chromium } from "playwright";

const PORT = 3135;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const RUNS = 5;

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(1))
    : Number(sorted[mid].toFixed(1));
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

async function attachPerfCollectors(ctx, page, { route, throttle4g }) {
  if (throttle4g) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
      latency: 150,
    });
  }

  const stats = {
    encodedBytes: 0,
    decodedBytes: 0,
    jsDecodedBytes: 0,
    htmlDecodedBytes: 0,
    resourceCount: 0,
    encodings: new Set(),
    externalRequests: [],
  };

  page.on("request", (req) => {
    const u = req.url();
    if (!u.startsWith(BASE_URL) && !u.startsWith("data:") && !u.startsWith("blob:")) {
      stats.externalRequests.push(u);
    }
  });

  page.on("response", async (res) => {
    try {
      const url = new URL(res.url());
      if (url.origin !== BASE_URL || res.status() !== 200) return;
      const buf = await res.body();
      const dec = buf.byteLength;
      const cl = Number(res.headers()["content-length"] || 0);
      const ce = res.headers()["content-encoding"] || "none";
      stats.encodings.add(ce);
      stats.decodedBytes += dec;
      stats.encodedBytes += cl > 0 ? cl : dec;
      stats.resourceCount += 1;
      if (url.pathname === route) stats.htmlDecodedBytes += dec;
      if (url.pathname.startsWith("/_next/static/") && url.pathname.endsWith(".js")) {
        stats.jsDecodedBytes += dec;
      }
    } catch {
      // ignore aborted
    }
  });

  await page.addInitScript(() => {
    window.__smrPerf = { lcp: 0, cls: 0, lcpElement: "", longTasks: [] };
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          window.__smrPerf.lcp = Math.max(window.__smrPerf.lcp, e.startTime);
          const el = e.element;
          if (el) {
            const tag = el.tagName ? el.tagName.toLowerCase() : "";
            const src = el.currentSrc || el.getAttribute?.("src") || "";
            window.__smrPerf.lcpElement = src ? `${tag}:${src.split("/").pop()}` : tag;
          }
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });

      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (!e.hadRecentInput) window.__smrPerf.cls += e.value;
        }
      }).observe({ type: "layout-shift", buffered: true });

      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          window.__smrPerf.longTasks.push(Math.round(e.duration));
        }
      }).observe({ type: "longtask", buffered: true });
    } catch {
      // unsupported
    }
  });

  return stats;
}

async function sampleRouteRun(browser, { route, viewport, waitSelector, throttle4g }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const coldStats = await attachPerfCollectors(ctx, page, { route, throttle4g });

  const t0 = performance.now();
  await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
  if (waitSelector) await page.waitForSelector(waitSelector, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  const coldReadyMs = Math.round(performance.now() - t0);

  const coldVitals = await page.evaluate(() => {
    const lt = window.__smrPerf?.longTasks ?? [];
    const mem = performance.memory ? Number((performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1)) : null;
    return {
      lcpMs: Math.round(window.__smrPerf?.lcp ?? 0),
      lcpElement: window.__smrPerf?.lcpElement ?? "",
      cls: Number((window.__smrPerf?.cls ?? 0).toFixed(4)),
      longTaskCount: lt.length,
      maxLongTaskMs: lt.length ? Math.max(...lt) : 0,
      jsHeapMB: mem,
    };
  });

  // Close first tab before opening warm tab in same context so Chromium keeps active foreground tab while keeping browser HTTP cache warm
  await page.close();
  const warmPage = await ctx.newPage();
  const warmStats = await attachPerfCollectors(ctx, warmPage, { route, throttle4g });
  const tw0 = performance.now();
  await warmPage.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
  if (waitSelector) await warmPage.waitForSelector(waitSelector, { timeout: 30000 });
  await warmPage.evaluate(() => document.fonts.ready);
  const warmReadyMs = Math.round(performance.now() - tw0);

  const warmVitals = await warmPage.evaluate(() => ({
    lcpMs: Math.round(window.__smrPerf?.lcp ?? 0),
    cls: Number((window.__smrPerf?.cls ?? 0).toFixed(4)),
    longTaskCount: (window.__smrPerf?.longTasks ?? []).length,
  }));

  await ctx.close();
  return {
    cold: {
      readyMs: coldReadyMs,
      ...coldVitals,
      encodedKB: Number((coldStats.encodedBytes / 1024).toFixed(1)),
      decodedKB: Number((coldStats.decodedBytes / 1024).toFixed(1)),
      jsDecodedKB: Number((coldStats.jsDecodedBytes / 1024).toFixed(1)),
      htmlDecodedKB: Number((coldStats.htmlDecodedBytes / 1024).toFixed(1)),
      contentEncoding: Array.from(coldStats.encodings),
      externalRequests: coldStats.externalRequests.length,
    },
    warm: {
      readyMs: warmReadyMs,
      ...warmVitals,
      encodedKB: Number((warmStats.encodedBytes / 1024).toFixed(1)),
      decodedKB: Number((warmStats.decodedBytes / 1024).toFixed(1)),
    },
  };
}

async function runFiveReps(browser, opts) {
  const coldSamples = [];
  const warmSamples = [];
  for (let i = 0; i < RUNS; i += 1) {
    const res = await sampleRouteRun(browser, opts);
    coldSamples.push(res.cold);
    warmSamples.push(res.warm);
  }
  return {
    runs: RUNS,
    coldMedianReadyMs: median(coldSamples.map((s) => s.readyMs)),
    coldMedianLcpMs: median(coldSamples.map((s) => s.lcpMs)),
    coldMedianCls: median(coldSamples.map((s) => s.cls)),
    coldMedianLongTasks: median(coldSamples.map((s) => s.longTaskCount)),
    coldMedianMaxLongTaskMs: median(coldSamples.map((s) => s.maxLongTaskMs)),
    coldMedianJsHeapMB: coldSamples[0].jsHeapMB !== null ? median(coldSamples.map((s) => s.jsHeapMB)) : null,
    lcpElement: coldSamples[coldSamples.length - 1].lcpElement,
    contentEncoding: coldSamples[0].contentEncoding,
    wireEncodedKB: coldSamples[0].encodedKB,
    decodedKB: coldSamples[0].decodedKB,
    jsDecodedKB: coldSamples[0].jsDecodedKB,
    htmlDecodedKB: coldSamples[0].htmlDecodedKB,
    warmMedianReadyMs: median(warmSamples.map((s) => s.readyMs)),
    warmMedianLcpMs: median(warmSamples.map((s) => s.lcpMs)),
    warmEncodedKB: warmSamples[0].encodedKB,
    externalRequests: coldSamples.reduce((a, b) => a + b.externalRequests, 0),
    coldReadySamplesMs: coldSamples.map((s) => s.readyMs),
    coldLcpSamplesMs: coldSamples.map((s) => s.lcpMs),
  };
}

async function measureScrollAndInteractions(browser) {
  // Desktop scroll FPS on /
  const deskCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const deskPage = await deskCtx.newPage();
  await deskPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  const desktopScroll = await deskPage.evaluate(async () => {
    const deltas = [];
    let last = performance.now();
    let active = true;
    const tick = (now) => {
      deltas.push(now - last);
      last = now;
      if (active) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const maxY = Math.max(800, document.documentElement.scrollHeight - window.innerHeight);
    for (let y = 0; y <= maxY; y += 140) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 25));
    }
    active = false;
    const valid = deltas.slice(1);
    const avgMs = valid.length ? Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(1)) : 0;
    return { frameCount: valid.length, avgFrameMs: avgMs, framesOver34ms: valid.filter((d) => d > 34).length };
  });
  await deskCtx.close();

  // Mobile scroll frame pacing on /
  const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const mobPage = await mobCtx.newPage();
  await mobPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  const mobileScroll = await mobPage.evaluate(async () => {
    const deltas = [];
    let last = performance.now();
    let active = true;
    const tick = (now) => {
      deltas.push(now - last);
      last = now;
      if (active) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const maxY = Math.max(800, document.documentElement.scrollHeight - window.innerHeight);
    for (let y = 0; y <= maxY; y += 160) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 25));
    }
    active = false;
    const valid = deltas.slice(1);
    const avgMs = valid.length ? Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(1)) : 0;
    return { frameCount: valid.length, avgFrameMs: avgMs, framesOver34ms: valid.filter((d) => d > 34).length };
  });
  await mobCtx.close();

  // Interactive latencies (/peta filter, scale switch, /analisis S118, /ekonomi calculator)
  const intCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const intPage = await intCtx.newPage();
  await intPage.goto(`${BASE_URL}/peta`, { waitUntil: "networkidle" });
  await intPage.waitForSelector('[data-map-ready="true"]', { timeout: 25000 });

  const tCat = performance.now();
  await intPage.getByRole("button", { name: /Perlu pemeriksaan aset/i }).click();
  const categoryFilterMs = Math.round(performance.now() - tCat);

  const tScale = performance.now();
  await intPage.getByRole("radio", { name: "150 m" }).click();
  await intPage.waitForFunction(
    () => document.body.textContent?.includes("2.962 unit"),
    { timeout: 15000 }
  );
  const scaleSwitchMs = Math.round(performance.now() - tScale);

  await intPage.goto(`${BASE_URL}/analisis?tab=sensitivitas`, { waitUntil: "networkidle" });
  const tScen = performance.now();
  await intPage.getByRole("radio", { name: "60%", exact: true }).nth(1).click();
  await intPage.waitForFunction(
    () => document.querySelector('[data-testid="resolved-scenario-id"]')?.textContent?.includes("S118"),
    { timeout: 10000 }
  );
  const scenarioSwitchMs = Math.round(performance.now() - tScen);

  await intPage.goto(`${BASE_URL}/ekonomi`, { waitUntil: "networkidle" });
  const tCalc = performance.now();
  await intPage.getByRole("radio", { name: /50% Aktif/i }).click();
  await intPage.waitForFunction(
    () => document.querySelector('[data-testid="economy-gross-idr-value"]')?.textContent?.includes("102.226.570,46"),
    { timeout: 5000 }
  );
  const calculatorMs = Math.round(performance.now() - tCalc);

  await intCtx.close();
  return {
    desktopScroll,
    mobileScroll,
    interactions: { categoryFilterMs, scaleSwitchMs, scenarioSwitchMs, calculatorMs },
  };
}

async function main() {
  const srv = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(PORT), "-H", "127.0.0.1"],
    {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "production" },
    }
  );

  try {
    await waitForServer(`${BASE_URL}/api/v1/manifest`);
    const browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: ["--enable-webgl", "--ignore-gpu-blocklist"],
    });

    try {
      const landingDesktop = await runFiveReps(browser, {
        route: "/",
        viewport: { width: 1440, height: 900 },
        waitSelector: "h1",
        throttle4g: false,
      });
      const landingMobile4G = await runFiveReps(browser, {
        route: "/",
        viewport: { width: 390, height: 844 },
        waitSelector: "h1",
        throttle4g: true,
      });
      const petaDesktop = await runFiveReps(browser, {
        route: "/peta",
        viewport: { width: 1440, height: 900 },
        waitSelector: '[data-map-ready="true"]',
        throttle4g: false,
      });
      const analisisDesktop = await runFiveReps(browser, {
        route: "/analisis",
        viewport: { width: 1440, height: 900 },
        waitSelector: "h1",
        throttle4g: false,
      });
      const ekonomiDesktop = await runFiveReps(browser, {
        route: "/ekonomi",
        viewport: { width: 1440, height: 900 },
        waitSelector: "h1",
        throttle4g: false,
      });
      const dynamics = await measureScrollAndInteractions(browser);

      console.log(
        JSON.stringify(
          {
            runsPerMetric: RUNS,
            landingDesktop1440: landingDesktop,
            landingMobile390Throttled4G: landingMobile4G,
            petaDesktop1440: petaDesktop,
            analisisDesktop1440: analisisDesktop,
            ekonomiDesktop1440: ekonomiDesktop,
            dynamics,
          },
          null,
          2
        )
      );
    } finally {
      await browser.close();
    }
  } finally {
    srv.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error("Phase 7 Benchmark FAILED:", err);
  process.exit(1);
});
