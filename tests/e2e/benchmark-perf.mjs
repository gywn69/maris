import { spawn } from "node:child_process";
import { chromium } from "playwright";

const PORT = 3131;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const modeArg = process.argv.find((a) => a.startsWith("--mode=")) ?? "--mode=baseline";
const MODE = modeArg.split("=")[1] || "baseline";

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

async function measurePageLoad(browser, { route, viewport, waitSelector, throttle4g = false }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();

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

  let encodedBytes = 0;
  let decodedBytes = 0;
  let jsDecodedBytes = 0;
  let htmlDecodedBytes = 0;
  let resourceCount = 0;
  const externalRequests = [];

  page.on("request", (req) => {
    const u = req.url();
    if (!u.startsWith(BASE_URL) && !u.startsWith("data:") && !u.startsWith("blob:")) {
      externalRequests.push(u);
    }
  });

  page.on("response", async (res) => {
    try {
      const url = new URL(res.url());
      if (url.origin !== BASE_URL || res.status() !== 200) return;
      const buf = await res.body();
      const dec = buf.byteLength;
      const cl = Number(res.headers()["content-length"] || 0);
      const enc = cl > 0 ? cl : dec;
      decodedBytes += dec;
      encodedBytes += enc;
      resourceCount += 1;
      if (url.pathname === route) {
        htmlDecodedBytes += dec;
      }
      if (url.pathname.startsWith("/_next/static/") && url.pathname.endsWith(".js")) {
        jsDecodedBytes += dec;
      }
    } catch {
      // ignore aborted
    }
  });

  await page.addInitScript(() => {
    window.__smrPerf = { lcp: 0, cls: 0, lcpElement: "" };
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__smrPerf.lcp = Math.max(window.__smrPerf.lcp, entry.startTime);
          const el = entry.element;
          if (el) {
            const tag = el.tagName ? el.tagName.toLowerCase() : "";
            const src = el.currentSrc || el.getAttribute?.("src") || "";
            window.__smrPerf.lcpElement = src ? `${tag}:${src.split("/").pop()}` : tag;
          }
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__smrPerf.cls += entry.value;
          }
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {
      // unsupported
    }
  });

  const t0 = performance.now();
  await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
  if (waitSelector) {
    await page.waitForSelector(waitSelector, { timeout: 25000 });
  }
  await page.evaluate(() => document.fonts.ready);
  const readyMs = Math.round(performance.now() - t0);

  const webVitals = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    return {
      lcpMs: Math.round(window.__smrPerf?.lcp ?? 0),
      lcpElement: window.__smrPerf?.lcpElement ?? "",
      cls: Number((window.__smrPerf?.cls ?? 0).toFixed(4)),
      domInteractiveMs: nav ? Math.round(nav.domInteractive) : 0,
    };
  });

  await ctx.close();
  return {
    readyMs,
    ...webVitals,
    encodedKB: Number((encodedBytes / 1024).toFixed(1)),
    decodedKB: Number((decodedBytes / 1024).toFixed(1)),
    jsDecodedKB: Number((jsDecodedBytes / 1024).toFixed(1)),
    htmlDecodedKB: Number((htmlDecodedBytes / 1024).toFixed(1)),
    resourceCount,
    externalRequestsCount: externalRequests.length,
  };
}

async function runSeries(browser, opts, runs = 3) {
  // 1 warm-up run
  await measurePageLoad(browser, opts);
  const samples = [];
  for (let i = 0; i < runs; i += 1) {
    samples.push(await measurePageLoad(browser, opts));
  }
  return {
    runs,
    medianReadyMs: median(samples.map((s) => s.readyMs)),
    medianLcpMs: median(samples.map((s) => s.lcpMs)),
    lcpElement: samples[samples.length - 1].lcpElement,
    medianCls: median(samples.map((s) => s.cls)),
    encodedKB: samples[samples.length - 1].encodedKB,
    decodedKB: samples[samples.length - 1].decodedKB,
    jsDecodedKB: samples[samples.length - 1].jsDecodedKB,
    htmlDecodedKB: samples[samples.length - 1].htmlDecodedKB,
    resourceCount: samples[samples.length - 1].resourceCount,
    externalRequestsCount: samples.reduce((a, b) => a + b.externalRequestsCount, 0),
    rawReadyMs: samples.map((s) => s.readyMs),
  };
}

async function auditMobileOverflowClip(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();

  // 1. /analisis horizontal table scroll verification
  await page.goto(`${BASE_URL}/analisis`, { waitUntil: "networkidle" });
  const analisisScroll = await page.evaluate(() => {
    const scroller = document.querySelector(".overflow-x-auto");
    if (!scroller) return { found: false };
    const before = scroller.scrollLeft;
    scroller.scrollLeft = 120;
    const after = scroller.scrollLeft;
    return {
      found: true,
      scrollWidth: scroller.scrollWidth,
      clientWidth: scroller.clientWidth,
      canScrollInternally: scroller.scrollWidth > scroller.clientWidth && after > before,
      docOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  });

  // 2. /verifikasi Select dropdown + EvidenceAtlasDialog + table scroll + focus visibility
  await page.goto(`${BASE_URL}/verifikasi`, { waitUntil: "networkidle" });
  const verifikasiScroll = await page.evaluate(() => {
    const scroller = document.querySelector(".overflow-x-auto");
    if (!scroller) return { found: false };
    scroller.scrollLeft = 120;
    return {
      found: true,
      scrollWidth: scroller.scrollWidth,
      clientWidth: scroller.clientWidth,
      canScrollInternally: scroller.scrollWidth > scroller.clientWidth && scroller.scrollLeft > 0,
      docOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  });

  // Open Select dropdown & verify bounds within 390x844
  await page.getByRole("combobox", { name: "Desa" }).click();
  await page.waitForSelector('[role="listbox"]');
  const selectBounds = await page.evaluate(() => {
    const lb = document.querySelector('[role="listbox"]');
    const r = lb ? lb.getBoundingClientRect() : null;
    return r ? { left: Math.round(r.left), right: Math.round(r.right), fits: r.left >= 0 && r.right <= 390 } : null;
  });
  await page.keyboard.press("Escape");

  // Open EvidenceAtlasDialog & verify bounds within 390x844 + keyboard focus
  await page.getByRole("button", { name: "Buka Lembar Atlas Penuh" }).click();
  await page.waitForSelector('[role="dialog"]');
  const dialogBounds = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    const r = d ? d.getBoundingClientRect() : null;
    return r
      ? {
          left: Math.round(r.left),
          right: Math.round(r.right),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          fitsViewport: r.left >= 0 && r.right <= 390 && r.top >= 0 && r.bottom <= 844,
        }
      : null;
  });
  await page.keyboard.press("Escape");
  await page.waitForSelector('[role="dialog"]', { state: "hidden" });

  await ctx.close();
  return { analisisScroll, verifikasiScroll, selectBounds, dialogBounds };
}

async function measureScrollAndTourExtras(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();

  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);

  // Measure rAF frame consistency across smooth programmatic scroll steps
  const scrollMetrics = await page.evaluate(async () => {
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
    for (let y = 0; y <= maxY; y += 120) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 32));
    }
    active = false;
    const valid = deltas.slice(1);
    const over34ms = valid.filter((d) => d > 34).length;
    const avgMs = valid.length ? Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(1)) : 0;
    return { frameCount: valid.length, avgFrameMs: avgMs, framesOver34ms: over34ms };
  });

  // Measure tour interaction latency on /peta?tour=1 if tour overlay exists
  await page.goto(`${BASE_URL}/peta?tour=1`, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-map-ready="true"]', { timeout: 25000 });
  let tourLatencyMs = null;
  const startTourBtn = page.getByRole("button", { name: "Mulai tur" });
  if (await startTourBtn.isVisible().catch(() => false)) {
    const t0 = performance.now();
    await startTourBtn.click();
    await page.getByRole("button", { name: "Aktifkan lapisan" }).click();
    await page.getByRole("button", { name: "Saya paham" }).waitFor({ state: "visible" });
    tourLatencyMs = Math.round(performance.now() - t0);
  }

  await ctx.close();
  return { scrollMetrics, tourStepLatencyMs: tourLatencyMs };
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
  let logs = "";
  srv.stderr.on("data", (d) => (logs += d.toString()));

  try {
    await waitForServer(`${BASE_URL}/api/v1/manifest`);
    const browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      args: ["--enable-webgl", "--ignore-gpu-blocklist"],
    });

    try {
      const landingDesktop = await runSeries(browser, {
        route: "/",
        viewport: { width: 1440, height: 900 },
        waitSelector: "h1",
      });
      const landingMobile = await runSeries(browser, {
        route: "/",
        viewport: { width: 390, height: 844 },
        waitSelector: "h1",
        throttle4g: true,
      });
      const petaDesktop = await runSeries(browser, {
        route: "/peta",
        viewport: { width: 1440, height: 900 },
        waitSelector: '[data-map-ready="true"]',
      });
      const mobileOverflowAudit = await auditMobileOverflowClip(browser);
      const extras = MODE === "after" ? await measureScrollAndTourExtras(browser) : null;

      console.log(
        JSON.stringify(
          {
            mode: MODE,
            landingDesktop1440Unthrottled: landingDesktop,
            landingMobile390Throttled4G: landingMobile,
            petaDesktop1440Unthrottled: petaDesktop,
            mobileOverflowAudit,
            extras,
          },
          null,
          2
        )
      );
    } finally {
      await browser.close();
    }
  } catch (err) {
    console.error("Benchmark failed:", err);
    if (logs) console.error(logs);
    process.exitCode = 1;
  } finally {
    srv.kill("SIGTERM");
  }
}

main();
