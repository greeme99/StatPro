// Small descriptive helpers for charts drawn in the browser. Inference stays in the engine.

export type Summary = { n: number; mean: number; sd: number; min: number; q1: number; median: number; q3: number; max: number };

function quantile(sorted: number[], p: number) {
  const position = (sorted.length - 1) * p;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

export function summarize(values: number[]): Summary | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((sum, value) => sum + value, 0) / n;
  const sd = n > 1 ? Math.sqrt(sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (n - 1)) : 0;
  return { n, mean, sd, min: sorted[0], q1: quantile(sorted, 0.25), median: quantile(sorted, 0.5), q3: quantile(sorted, 0.75), max: sorted[n - 1] };
}

export type HistogramBin = { start: number; end: number; label: string; count: number };

/** Equal-width bins; Sturges' rule picks the count when none is given. */
export function histogramBins(values: number[], binCount?: number, bounds: number[] = []): HistogramBin[] {
  if (values.length === 0) return [];
  const finiteBounds = bounds.filter(Number.isFinite);
  const low = Math.min(...values, ...finiteBounds);
  const high = Math.max(...values, ...finiteBounds);
  const count = Math.max(1, Math.min(50, Math.round(binCount ?? Math.ceil(Math.log2(values.length) + 1))));
  const width = high > low ? (high - low) / count : 1;
  const bins = Array.from({ length: count }, (_, index) => {
    const start = low + index * width;
    const end = start + width;
    return { start, end, label: `${format(start)}–${format(end)}`, count: 0 };
  });
  for (const value of values) {
    const index = Math.min(count - 1, Math.floor((value - low) / width));
    bins[index].count += 1;
  }
  return bins;
}

export type LinearFit = { slope: number; intercept: number; r: number; r2: number };

export function linearFit(x: number[], y: number[]): LinearFit | null {
  const n = Math.min(x.length, y.length);
  if (n < 3) return null;
  const mx = x.slice(0, n).reduce((a, b) => a + b, 0) / n;
  const my = y.slice(0, n).reduce((a, b) => a + b, 0) / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i += 1) {
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
    sxy += (x[i] - mx) * (y[i] - my);
  }
  if (sxx === 0 || syy === 0) return null;
  const slope = sxy / sxx;
  const r = sxy / Math.sqrt(sxx * syy);
  return { slope, intercept: my - slope * mx, r, r2: r * r };
}

export function format(value: number, digits = 3) {
  return new Intl.NumberFormat("ko-KR", { maximumFractionDigits: digits }).format(value);
}
