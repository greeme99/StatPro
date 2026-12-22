import { format, histogramBins } from "../stats";

type Marker = { label: string; value: number | null | undefined; tone: "limit" | "target" | "center" };

const toneColor = { limit: "var(--color-status-danger)", target: "var(--color-status-success)", center: "var(--color-text-secondary)" };
const WIDTH = 640;
const HEIGHT = 280;
const PAD = { top: 28, right: 16, bottom: 40, left: 40 };

/** Histogram drawn as plain SVG, with optional specification, target and center lines. */
export function HistogramChart({ values, markers = [], binCount, label }: { values: number[]; markers?: Marker[]; binCount?: number; label: string }) {
  const shown = markers.filter((marker): marker is Marker & { value: number } => typeof marker.value === "number" && Number.isFinite(marker.value));
  const bins = histogramBins(values, binCount, shown.map((marker) => marker.value));
  if (!bins.length) return null;
  const low = bins[0].start;
  const high = bins[bins.length - 1].end;
  const maxCount = Math.max(...bins.map((bin) => bin.count), 1);
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const x = (value: number) => PAD.left + ((value - low) / (high - low || 1)) * plotWidth;
  const y = (count: number) => PAD.top + plotHeight - (count / maxCount) * plotHeight;
  const ticks = [low, low + (high - low) / 2, high];
  return <figure className="histogram-chart">
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${label}. ${values.length}개 값, ${bins.length}개 구간${shown.length ? `, ${shown.map((marker) => `${marker.label} ${format(marker.value)}`).join(", ")}` : ""}`}>
      <line x1={PAD.left} x2={WIDTH - PAD.right} y1={PAD.top + plotHeight} y2={PAD.top + plotHeight} stroke="var(--color-border-strong)" />
      <line x1={PAD.left} x2={PAD.left} y1={PAD.top} y2={PAD.top + plotHeight} stroke="var(--color-border-strong)" />
      {bins.map((bin) => <rect key={bin.start} x={x(bin.start) + 1} y={y(bin.count)} width={Math.max(1, x(bin.end) - x(bin.start) - 2)} height={PAD.top + plotHeight - y(bin.count)} fill="var(--color-fill-brand)"><title>{`${bin.label}: ${bin.count}개`}</title></rect>)}
      {ticks.map((tick) => <text key={tick} x={x(tick)} y={HEIGHT - 16} textAnchor="middle" fontSize="12" fill="var(--color-text-secondary)">{format(tick)}</text>)}
      <text x={PAD.left - 8} y={PAD.top + 4} textAnchor="end" fontSize="12" fill="var(--color-text-secondary)">{maxCount}</text>
      <text x={PAD.left - 8} y={PAD.top + plotHeight} textAnchor="end" fontSize="12" fill="var(--color-text-secondary)">0</text>
      {shown.map((marker, index) => <g key={marker.label}>
        <line x1={x(marker.value)} x2={x(marker.value)} y1={PAD.top} y2={PAD.top + plotHeight} stroke={toneColor[marker.tone]} strokeWidth={2} strokeDasharray={marker.tone === "center" ? "4 4" : undefined} />
        <text x={x(marker.value)} y={PAD.top - 8 - (index % 2) * 12} textAnchor="middle" fontSize="12" fill={toneColor[marker.tone]}>{marker.label}</text>
      </g>)}
    </svg>
  </figure>;
}
