/**
 * Lightweight Performance & Memory Monitoring Utility untuk VORFÍNE (Sprint 11 - Week 13).
 * Aman untuk Android/iOS dan Expo Web tanpa dependency native tambahan.
 * Pengukuran aktif ringan di mode development (__DEV__).
 */

export interface PerfMetricStats {
  count: number;
  lastMs: number;
  avgMs: number;
  minMs: number;
  maxMs: number;
}

export interface MemorySnapshot {
  usedJSHeapMB: number;
  totalJSHeapMB: number;
  jsHeapSizeLimitMB: number;
}

interface InternalAccumulator {
  count: number;
  totalMs: number;
  lastMs: number;
  minMs: number;
  maxMs: number;
}

const activeTimers = new Map<string, number>();
const metricsMap = new Map<string, InternalAccumulator>();

const nowMs = (): number => {
  if (
    typeof globalThis !== "undefined" &&
    typeof globalThis.performance?.now === "function"
  ) {
    return globalThis.performance.now();
  }
  return Date.now();
};

export const recordMetric = (label: string, durationMs: number): void => {
  if (isNaN(durationMs) || durationMs < 0) return;
  const rounded = Number(durationMs.toFixed(2));
  const existing = metricsMap.get(label);
  if (!existing) {
    metricsMap.set(label, {
      count: 1,
      totalMs: rounded,
      lastMs: rounded,
      minMs: rounded,
      maxMs: rounded,
    });
  } else {
    existing.count += 1;
    existing.totalMs += rounded;
    existing.lastMs = rounded;
    existing.minMs = Math.min(existing.minMs, rounded);
    existing.maxMs = Math.max(existing.maxMs, rounded);
  }
};

export const startPerfTimer = (label: string): void => {
  if (!__DEV__) return;
  activeTimers.set(label, nowMs());
};

export const endPerfTimer = (label: string, logToConsole = false): number => {
  if (!__DEV__) return 0;
  const start = activeTimers.get(label);
  if (start === undefined) return 0;
  activeTimers.delete(label);

  const durationMs = nowMs() - start;
  recordMetric(label, durationMs);

  if (logToConsole) {
    console.log(`[VORFÍNE Perf] ${label}: ${durationMs.toFixed(2)} ms`);
  }
  return durationMs;
};

export const getPerfReport = (): Record<string, PerfMetricStats> => {
  const report: Record<string, PerfMetricStats> = {};
  metricsMap.forEach((val, key) => {
    report[key] = {
      count: val.count,
      lastMs: val.lastMs,
      avgMs: Number((val.totalMs / val.count).toFixed(2)),
      minMs: val.minMs,
      maxMs: val.maxMs,
    };
  });
  return report;
};

export const resetPerfMetrics = (): void => {
  activeTimers.clear();
  metricsMap.clear();
};

export const getMemorySnapshot = (): MemorySnapshot | null => {
  try {
    const perfAny = globalThis?.performance as any;
    const mem = perfAny?.memory;
    if (!mem || typeof mem.usedJSHeapSize !== "number") {
      return null;
    }
    const toMB = (bytes: number) => Number((bytes / (1024 * 1024)).toFixed(2));
    return {
      usedJSHeapMB: toMB(mem.usedJSHeapSize),
      totalJSHeapMB: toMB(mem.totalJSHeapSize),
      jsHeapSizeLimitMB: toMB(mem.jsHeapSizeLimit),
    };
  } catch {
    return null;
  }
};

export const logPerfSummary = (): void => {
  if (!__DEV__) return;
  const report = getPerfReport();
  const mem = getMemorySnapshot();
  console.log("[VORFÍNE Perf Summary]", {
    metrics: report,
    memory: mem ?? "N/A (unavailable on this runtime)",
  });
};

/**
 * Monitor FPS berbasis requestAnimationFrame.
 * Mengembalikan fungsi cleanup untuk membatalkan loop agar tidak memory leak.
 */
export const startFpsMonitor = (
  onSample?: (fps: number) => void,
  sampleWindowMs = 1000,
): (() => void) => {
  if (typeof requestAnimationFrame !== "function") {
    return () => {};
  }

  let rafId = 0;
  let frameCount = 0;
  let windowStart = nowMs();
  let stopped = false;

  const tick = () => {
    if (stopped) return;
    frameCount += 1;
    const elapsed = nowMs() - windowStart;

    if (elapsed >= sampleWindowMs) {
      const fps = Math.round((frameCount * 1000) / elapsed);
      recordMetric("ui_fps", fps);
      if (onSample) {
        onSample(fps);
      }
      frameCount = 0;
      windowStart = nowMs();
    }

    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);

  return () => {
    stopped = true;
    if (rafId && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(rafId);
    }
  };
};
