import { formatMoneyCompact } from '@/lib/format';
import { BALANCE_SERIES, SERIES, type BalanceSeriesKey } from '@/theme/series';
import { AGE_55, type ChartPoint } from '../balanceData';
import type { ExportChartData } from './document';
import { axisTicks, LINE_DASH } from './layout';

/**
 * The balance chart as a static SVG for the export sheet.
 *
 * Not the interactive chart: nothing here moves or measures the window, so it
 * renders the same in a hidden container, an image capture and a print layout.
 * Colour follows the account as everywhere else, and each line also has its own
 * dash, so a black-and-white print still tells the accounts apart.
 */

const W = 720;
const H = 250;
const PAD = { left: 56, right: 12, top: 14, bottom: 28 };
/** Runs of consecutive points that have a value: a gap is a gap, not a drop to zero. */
function segments(points: readonly ChartPoint[], key: BalanceSeriesKey): ChartPoint[][] {
  const runs: ChartPoint[][] = [];
  let run: ChartPoint[] = [];
  for (const point of points) {
    if (point[key] == null) {
      if (run.length) runs.push(run);
      run = [];
    } else {
      run.push(point);
    }
  }
  if (run.length) runs.push(run);
  return runs;
}

export function ExportChart({ chart }: { chart: ExportChartData }) {
  const { points, startAge, endAge } = chart;
  const max = Math.max(1, ...points.flatMap((p) => BALANCE_SERIES.map((key) => p[key] ?? 0)));
  const ticks = axisTicks(max);
  const top = ticks.at(-1)!;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (age: number) =>
    PAD.left + (endAge > startAge ? ((age - startAge) / (endAge - startAge)) * plotW : 0);
  const y = (value: number) => PAD.top + plotH - (value / top) * plotH;
  const ageTicks: number[] = [];
  for (let age = Math.ceil(startAge / 5) * 5; age <= endAge; age += 5) ageTicks.push(age);

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label="Account balances by age, from the table below"
        className="block"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--grid)" />
            <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" fontSize={12} fill="var(--ink-subtle)">
              {formatMoneyCompact(tick)}
            </text>
          </g>
        ))}
        {ageTicks.map((age) => (
          <text key={age} x={x(age)} y={H - 8} textAnchor="middle" fontSize={12} fill="var(--ink-subtle)">
            {age}
          </text>
        ))}
        {startAge <= AGE_55 && AGE_55 <= endAge ? (
          <g>
            <line
              x1={x(AGE_55)}
              x2={x(AGE_55)}
              y1={PAD.top}
              y2={PAD.top + plotH}
              stroke="var(--axis)"
              strokeDasharray="3 3"
            />
            <text x={x(AGE_55) - 6} y={PAD.top + 12} textAnchor="end" fontSize={12} fill="var(--ink-subtle)">
              Age 55
            </text>
          </g>
        ) : null}
        {BALANCE_SERIES.map((key) =>
          segments(points, key).map((run, index) => (
            <path
              key={`${key}-${index}`}
              d={run
                .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.age).toFixed(1)} ${y(p[key] ?? 0).toFixed(1)}`)
                .join(' ')}
              fill="none"
              stroke={SERIES[key].color}
              strokeWidth={2.25}
              strokeDasharray={LINE_DASH[key]}
              strokeLinecap="butt"
            />
          )),
        )}
      </svg>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[0.75rem] text-ink-muted">
        {BALANCE_SERIES.map((key) => (
          <li key={key} className="flex items-center gap-1.5">
            <svg width="26" height="8" aria-hidden="true">
              <line
                x1="0"
                x2="26"
                y1="4"
                y2="4"
                stroke={SERIES[key].color}
                strokeWidth={2.25}
                strokeDasharray={LINE_DASH[key]}
              />
            </svg>
            {SERIES[key].label}
          </li>
        ))}
      </ul>
    </div>
  );
}
