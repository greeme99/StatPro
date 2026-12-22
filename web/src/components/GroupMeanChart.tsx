import { format } from "../stats";

export type GroupMean = { name: string; mean: number; n: number; variance: number };

const WIDTH = 640;
const ROW = 48;
const LEFT = 120;
const RIGHT = 24;

/** Group means with ±2 standard-error whiskers (about a 95% interval for each mean). */
export function GroupMeanChart({ groups, label }: { groups: GroupMean[]; label: string }) {
  const rows = groups.map((group) => ({ ...group, se: Math.sqrt(group.variance / group.n) }));
  const low = Math.min(...rows.map((row) => row.mean - 2 * row.se));
  const high = Math.max(...rows.map((row) => row.mean + 2 * row.se));
  const span = high - low || 1;
  const x = (value: number) => LEFT + ((value - low + span * 0.05) / (span * 1.1)) * (WIDTH - LEFT - RIGHT);
  const height = rows.length * ROW + 36;
  return <figure className="group-mean-chart">
    <svg viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label={`${label}. ${rows.map((row) => `${row.name} 평균 ${format(row.mean)}, ±2SE ${format(row.mean - 2 * row.se)}~${format(row.mean + 2 * row.se)}`).join("; ")}`}>
      {rows.map((row, index) => { const cy = 24 + index * ROW; return <g key={row.name}>
        <text x={LEFT - 12} y={cy + 4} textAnchor="end" fontSize="13" fill="var(--color-text-primary)">{row.name}</text>
        <line x1={x(row.mean - 2 * row.se)} x2={x(row.mean + 2 * row.se)} y1={cy} y2={cy} stroke="var(--color-text-secondary)" strokeWidth={2} />
        <line x1={x(row.mean - 2 * row.se)} x2={x(row.mean - 2 * row.se)} y1={cy - 7} y2={cy + 7} stroke="var(--color-text-secondary)" strokeWidth={2} />
        <line x1={x(row.mean + 2 * row.se)} x2={x(row.mean + 2 * row.se)} y1={cy - 7} y2={cy + 7} stroke="var(--color-text-secondary)" strokeWidth={2} />
        <circle cx={x(row.mean)} cy={cy} r={6} fill="var(--color-fill-brand)" />
        <text x={x(row.mean)} y={cy - 12} textAnchor="middle" fontSize="12" fill="var(--color-text-secondary)">{format(row.mean)}</text>
      </g>; })}
      <text x={x(low)} y={height - 6} textAnchor="middle" fontSize="12" fill="var(--color-text-secondary)">{format(low)}</text>
      <text x={x(high)} y={height - 6} textAnchor="middle" fontSize="12" fill="var(--color-text-secondary)">{format(high)}</text>
    </svg>
    <figcaption className="supporting-copy">점은 집단 평균, 가로선은 평균 ±2 표준오차(약 95% 범위)입니다. 두 범위가 크게 겹치지 않으면 평균 차이가 뚜렷합니다.</figcaption>
  </figure>;
}
