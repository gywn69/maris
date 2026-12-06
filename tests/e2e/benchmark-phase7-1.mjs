import { spawn } from "node:child_process";
import { chromium } from "playwright";

const PORT = 3135;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const RUNS = 3;
const CASE_TIMEOUT_MS = 60000;

function statsSummary(values) {
  if (!values.length) return { median: 0, min: 0, max: 0, range: 0, stdDev: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return {
    median: Number(median.toFixed(1)),
    min: Number(min.toFixed(1)),
    max: Number(max.toFixed(1)),
    range: Number((max - min).toFixed(1)),
    stdDev: Number(Math.sqrt(variance).toFixed(1)),
  };
}

function clsStatsSummary(values) {
  if (!values.length) return { median: 0, min: 0, max: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  return {
    median: Number(median.toFixed(4)),
    min: Number(sorted[0].toFixed(4)),
    max: Number(sorted[sorted.length - 1].toFixed(4)),
  };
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

async function withTimeout(promise, label, timeoutMs = CASE_TIMEOUT_MS) {
  let timer = null;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`TIMEOUT: ${label} exceeded ${timeoutMs} ms`)),
          timeoutMs
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function attachCdpAndMetrics(ctx, page, { route, throttle4g }) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  if (throttle4g) {
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
      latency: 150,
    });
  }

  const reqMeta = new Map();
  const collector = {
    wireBytes: 0,
    jsWireBytes: 0,
    decodedBytes: 0,
    jsDecodedBytes: 0,
    htmlDecodedBytes: 0,
    encodings: new Set(),
    externalRequests: [],
  };

  cdp.on("Network.responseReceived", (ev) => {
    reqMeta.set(ev.requestId, {
      url: ev.response.url,
      status: ev.response.status,
      encoding:
        ev.response.headers?.["content-encoding"] ||
        ev.response.headers?.["Content-Encoding"] ||
        "none",
    });
  });

  cdp.on("Network.loadingFinished", (ev) => {
    const meta = reqMeta.get(ev.requestId);
    if (!meta) return;
    try {
      const u = new URL(meta.url);
      if (u.origin !== BASE_URL || meta.status !== 200) return;
      collector.wireBytes += ev.encodedDataLength || 0;
      collector.encodings.add(meta.encoding);
      if (u.pathname.startsWith("/_next/static/") && /\.(?:js|mjs)$/.test(u.pathname)) {
        collector.jsWireBytes += ev.encodedDataLength || 0;
      }
    } catch {
      // ignore non-http URLs
    }
  });

  page.on("request", (req) => {
    const u = req.url();
    if (!u.startsWith(BASE_URL) && !u.startsWith("data:") && !u.startsWith("blob:")) {
      collector.externalRequests.push(u);
    }
  });

  page.on("response", async (res) => {
    try {
      const url = new URL(res.url());
      if (url.origin !== BASE_URL || res.status() !== 200) return;
      const buf = await res.body();
      const dec = buf.byteLength;
      collector.decodedBytes += dec;
      if (url.pathname === route) collector.htmlDecodedBytes += dec;
      if (url.pathname.startsWith("/_next/static/") && /\.(?:js|mjs)$/.test(url.pathname)) {
        collector.jsDecodedBytes += dec;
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

  return collector;
}

async function waitForUserVisibleReady(page, route) {
  if (route === "/") {
    await page.waitForFunction(
      () => {
        const h1 = document.querySelector("h1");
        const heroImg = document.querySelector('[data-scene="1"] img');
        return Boolean(
          h1 &&
            heroImg &&
            heroImg instanceof HTMLImageElement &&
            heroImg.complete &&
            heroImg.naturalWidth > 0
        );
      },
      { timeout: 55000 }
    );
  } else if (route === "/peta") {
    await page.waitForSelector('[data-map-ready="true"]', { timeout: 55000 });
  } else {
    await page.waitForSelector("h1", { timeout: 55000 });
  }
  await page.evaluate(() => document.fonts.ready);
}

async function runSingleNav(page, collector, route) {
  const t0 = performance.now();
  await page.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded", timeout: 55000 });
  await waitForUserVisibleReady(page, route);
  const userVisibleReadyMs = Math.round(performance.now() - t0);

  let networkIdleMs = null;
  if (performance.now() - t0 < 45000) {
    try {
      await page.waitForLoadState("networkidle", { timeout: 10000 });
      networkIdleMs = Math.round(performance.now() - t0);
    } catch {
      networkIdleMs = null;
    }
  }
  await page.waitForTimeout(150);

  const vitals = await page.evaluate(() => {
    const lt = window.__smrPerf?.longTasks ?? [];
    const mem = performance.memory
      ? Number((performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1))
      : null;
    return {
      lcpMs: Math.round(window.__smrPerf?.lcp ?? 0),
      lcpElement: window.__smrPerf?.lcpElement ?? "",
      cls: Number((window.__smrPerf?.cls ?? 0).toFixed(4)),
      longTaskCount: lt.length,
      maxLongTaskMs: lt.length ? Math.max(...lt) : 0,
      jsHeapMB: mem,
    };
  });

  return {
    userVisibleReadyMs,
    networkIdleMs,
    ...vitals,
    wireEncodedKB: Number((collector.wireBytes / 1024).toFixed(1)),
    jsWireEncodedKB: Number((collector.jsWireBytes / 1024).toFixed(1)),
    decodedKB: Number((collector.decodedBytes / 1024).toFixed(1)),
    jsDecodedKB: Number((collector.jsDecodedBytes / 1024).toFixed(1)),
    htmlDecodedKB: Number((collector.htmlDecodedBytes / 1024).toFixed(1)),
    contentEncoding: Array.from(collector.encodings),
    externalRequests: collector.externalRequests.length,
  };
}

async function measureSeries(browser, { route, viewport, throttle4g, measureWarm = false, runs = RUNS }) {
  const coldSamples = [];
  const warmSamples = [];
  const timeouts = [];

  for (let i = 0; i < runs; i += 1) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    try {
      const coldPage = await ctx.newPage();
      const coldCollector = await attachCdpAndMetrics(ctx, coldPage, { route, throttle4g });
      try {
        coldSamples.push(
          await withTimeout(
            runSingleNav(coldPage, coldCollector, route),
            `${route} cold rep ${i + 1}`,
            CASE_TIMEOUT_MS
          )
        );
      } catch (err) {
        timeouts.push({ phase: "cold", rep: i + 1, status: "TIMEOUT", timeoutMs: CASE_TIMEOUT_MS, error: String(err.message || err) });
        continue;
      }

      if (measureWarm) {
        await coldPage.close();
        const warmPage = await ctx.newPage();
        const warmCollector = await attachCdpAndMetrics(ctx, warmPage, { route, throttle4g });
        try {
          warmSamples.push(
            await withTimeout(
              runSingleNav(warmPage, warmCollector, route),
              `${route} warm rep ${i + 1}`,
              CASE_TIMEOUT_MS
            )
          );
        } catch (err) {
          timeouts.push({ phase: "warm", rep: i + 1, status: "TIMEOUT", timeoutMs: CASE_TIMEOUT_MS, error: String(err.message || err) });
        }
      }
    } finally {
      await ctx.close().catch(() => {});
    }
  }

  const summarize = (samples) => {
    if (!samples.length) return { status: "TIMEOUT", runsCompleted: 0 };
    const idleVals = samples.map((s) => s.networkIdleMs).filter((v) => v !== null);
    return {
      status: "PASS",
      runsCompleted: samples.length,
      userVisibleReadyMs: statsSummary(samples.map((s) => s.userVisibleReadyMs)),
      networkIdleMs: idleVals.length ? statsSummary(idleVals) : null,
      lcpMs: statsSummary(samples.map((s) => s.lcpMs)),
      cls: clsStatsSummary(samples.map((s) => s.cls)),
      longTaskCount: statsSummary(samples.map((s) => s.longTaskCount)),
      maxLongTaskMs: statsSummary(samples.map((s) => s.maxLongTaskMs)),
      jsHeapMB: samples[0].jsHeapMB !== null ? statsSummary(samples.map((s) => s.jsHeapMB)) : null,
      lcpElement: samples[samples.length - 1].lcpElement,
      contentEncoding: samples[0].contentEncoding,
      wireEncodedKB: statsSummary(samples.map((s) => s.wireEncodedKB)).median,
      jsWireEncodedKB: statsSummary(samples.map((s) => s.jsWireEncodedKB)).median,
      decodedKB: statsSummary(samples.map((s) => s.decodedKB)).median,
      jsDecodedKB: statsSummary(samples.map((s) => s.jsDecodedKB)).median,
      htmlDecodedKB: statsSummary(samples.map((s) => s.htmlDecodedKB)).median,
      externalRequestsTotal: samples.reduce((a, b) => a + b.externalRequests, 0),
    };
  };

  return {
    route,
    viewport: `${viewport.width}x${viewport.height}`,
    network: throttle4g ? "Simulated 4G (1.6 Mbps down / 750 kbps up / 150 ms RTT)" : "Loopback unthrottled",
    timeouts,
    cold: summarize(coldSamples),
    ...(measureWarm ? { warm: summarize(warmSamples) } : {}),
  };
}

async function measureScrollAndInteractions(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  let desktopScroll;
  const interactions = {};

  try {
    const page = await ctx.newPage();
    await withTimeout(page.goto(`${BASE_URL}/`, { waitUntil: "networkidle", timeout: 55000 }), "scroll landing", CASE_TIMEOUT_MS);
    await page.evaluate(() => document.fonts.ready);
    desktopScroll = await page.evaluate(async () => {
      const deltas = [];
      let last = performance.now();
      let active = true;
      const tick = (now) => {
        deltas.push(now - last);
        last = now;
        if (active) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      const maxY = Math.max(900, document.documentElement.scrollHeight - window.innerHeight);
      for (let y = 0; y <= maxY; y += 140) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 20));
      }
      active = false;
      const valid = deltas.slice(1).sort((a, b) => a - b);
      const avgMs = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : 0;
      const p95 = valid.length ? valid[Math.min(valid.length - 1, Math.floor(valid.length * 0.95))] : 0;
      return {
        frameCount: valid.length,
        avgFrameMs: Number(avgMs.toFixed(1)),
        p95FrameMs: Number(p95.toFixed(1)),
        effectiveFps: avgMs > 0 ? Number(Math.min(60, 1000 / avgMs).toFixed(1)) : 60,
        framesOver20ms: valid.filter((d) => d > 20).length,
        framesOver34ms: valid.filter((d) => d > 34).length,
      };
    });

    // Calculator 3-rep DOM+paint timing
    await withTimeout(page.goto(`${BASE_URL}/ekonomi`, { waitUntil: "networkidle", timeout: 55000 }), "calc init", CASE_TIMEOUT_MS);
    const calcSamples = [];
    for (const [lbl, val] of [
      ["50% Aktif", "102.226.570,46"],
      ["100% Aktif", "204.453.140,92"],
      ["25% Aktif", "51.113.285,23"],
    ]) {
      calcSamples.push(
        await page.evaluate(
          ([targetLabel, expectedVal]) =>
            new Promise((resolve) => {
              const btn = Array.from(document.querySelectorAll('[role="radio"]')).find((el) =>
                (el.textContent || "").includes(targetLabel)
              );
              const t0 = performance.now();
              btn.click();
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  const txt = document.querySelector('[data-testid="economy-gross-idr-value"]')?.textContent || "";
                  if (!txt.includes(expectedVal)) throw new Error(`Expected ${expectedVal}, got ${txt}`);
                  resolve(Number((performance.now() - t0).toFixed(1)));
                })
              );
            }),
          [lbl, val]
        )
      );
    }
    interactions.calculatorDomPaintMs = statsSummary(calcSamples);

    // Scenario 3-rep DOM+paint timing (?summary_only=1; S121 agreement=80% <-> S118 agreement=60%)
    await withTimeout(page.goto(`${BASE_URL}/analisis?tab=sensitivitas`, { waitUntil: "networkidle", timeout: 55000 }), "scen init", CASE_TIMEOUT_MS);
    const scenSamples = [];
    for (const [mode, expectedId, expectedChanged] of [
      ["s118", "S118", "47 unit"],
      ["reset", "S121", "0 unit"],
      ["s118", "S118", "47 unit"],
    ]) {
      scenSamples.push(
        await withTimeout(
          page.evaluate(
            ([actionMode, id, chg]) =>
              new Promise((resolve) => {
                const target =
                  actionMode === "s118"
                    ? Array.from(document.querySelectorAll('[role="radio"]')).filter(
                        (el) => el.textContent?.trim() === "60%"
                      )[1]
                    : Array.from(document.querySelectorAll("button")).find((el) =>
                        (el.textContent || "").includes("Reset ke Baseline")
                      );
                if (!target) throw new Error(`Missing scenario trigger for ${actionMode}`);
                const t0 = performance.now();
                const check = () => {
                  if (
                    document.querySelector('[data-testid="resolved-scenario-id"]')?.textContent?.includes(id) &&
                    document.querySelector('[data-testid="scenario-smr-changed-units"]')?.textContent?.includes(chg)
                  ) {
                    requestAnimationFrame(() => resolve(Number((performance.now() - t0).toFixed(1))));
                    return true;
                  }
                  return false;
                };
                const obs = new MutationObserver(() => {
                  if (check()) obs.disconnect();
                });
                obs.observe(document.body, { childList: true, subtree: true, characterData: true });
                target.click();
                if (check()) obs.disconnect();
              }),
            [mode, expectedId, expectedChanged]
          ),
          `scenario ${expectedId}`,
          CASE_TIMEOUT_MS
        )
      );
    }
    interactions.scenarioSwitchDomPaintMs = statsSummary(scenSamples);

    // Category filter 3-rep DOM+paint timing
    await withTimeout(page.goto(`${BASE_URL}/peta`, { waitUntil: "domcontentloaded", timeout: 55000 }), "peta cat init", CASE_TIMEOUT_MS);
    await page.waitForSelector('[data-map-ready="true"]', { timeout: 55000 });
    const catSamples = [];
    for (let i = 0; i < RUNS; i += 1) {
      catSamples.push(
        await page.evaluate(() => new Promise((resolve) => {
          const btn = Array.from(document.querySelectorAll("button")).find((el) => /Perlu pemeriksaan aset/i.test(el.textContent || ""));
          const t0 = performance.now();
          btn.click();
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(Number((performance.now() - t0).toFixed(1)))));
        }))
      );
    }
    interactions.categoryFilterDomPaintMs = statsSummary(catSamples);
  } finally {
    await ctx.close().catch(() => {});
  }

  return { desktopScroll, interactions3Rep: interactions };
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
      const browserVersion = browser.version();
      const desktop = { width: 1440, height: 900 };
      const mobile = { width: 390, height: 844 };

      const ekonomiDesktopCold = await measureSeries(browser, {
        route: "/ekonomi",
        viewport: desktop,
        throttle4g: false,
        measureWarm: false,
        runs: RUNS,
      });
      const landingDesktop = await measureSeries(browser, {
        route: "/",
        viewport: desktop,
        throttle4g: false,
        measureWarm: true,
        runs: RUNS,
      });
      const landingMobile4G = await measureSeries(browser, {
        route: "/",
        viewport: mobile,
        throttle4g: true,
        measureWarm: true,
        runs: RUNS,
      });
      const petaDesktop = await measureSeries(browser, {
        route: "/peta",
        viewport: desktop,
        throttle4g: false,
        measureWarm: true,
        runs: RUNS,
      });
      const petaMobile4G = await measureSeries(browser, {
        route: "/peta",
        viewport: mobile,
        throttle4g: true,
        measureWarm: true,
        runs: RUNS,
      });

      const otherRoutesClsSweep = {};
      for (const route of ["/ringkasan", "/analisis", "/verifikasi", "/tentang"]) {
        otherRoutesClsSweep[route] = await measureSeries(browser, {
          route,
          viewport: desktop,
          throttle4g: false,
          measureWarm: false,
          runs: 1,
        });
      }

      const dynamics = await measureScrollAndInteractions(browser);

      console.log(
        JSON.stringify(
          {
            environment: {
              browser: `Google Chrome ${browserVersion}`,
              cpuThrottlingRate: "1x (unthrottled local CPU)",
              desktopNetwork: "Localhost 127.0.0.1 unthrottled HTTP/1.1",
              mobileNetwork: "CDP Simulated 4G (1.6 Mbps down / 750 kbps up / 150 ms RTT)",
              cacheModes: "cold = fresh uncached BrowserContext; warm = second tab in same BrowserContext after closing cold tab",
              repetitionsPrioritized: RUNS,
              caseTimeoutMs: CASE_TIMEOUT_MS,
            },
            ekonomiDesktopCold,
            landingDesktop,
            landingMobile4G,
            petaDesktop,
            petaMobile4G,
            otherRoutesClsSweep,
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
  console.error("Phase 7.1 Benchmark FAILED:", err);
  process.exit(1);
});
