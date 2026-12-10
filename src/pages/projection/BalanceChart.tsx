import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChartFrame,
  ChartTooltip,
  ComparisonTooltip,
  Legend,
  LineStyleKey,
  SECONDARY_DASH,
  Y_AXIS_WIDTH,
  axisLine,
  axisTick,
  chartMargin,
  cursorProps,
  gridProps,
  referenceLineProps,
  seriesLineProps,
  CHART_FONT_SIZE,
} from '@/components/chart';
import type { ProjectionResult } from '@/engine/types';
import { formatMoneyCompact } from '@/lib/format';
import { BALANCE_SERIES, SERIES } from '@/theme/series';
import { AGE_55, ageTicks, chartPoints, comparisonPoints, scenarioBKey, yearlyRows } from './balanceData';
import { BalanceTable, ComparisonTable } from './BalanceTables';
import { age55Milestone, milestones } from './milestones';

/**
 * OA, SA, MA and RA balances over age, with the age-55 transition marked and
 * a yearly table as the alternative view. With a scenario B, both scenarios
 * share the chart: colour stays with the account, and B is drawn dashed.
 *
 * This file is the chart's composition only. Its data lives in
 * `balanceData.ts`, its tables in `BalanceTables.tsx`, and the generic parts
 * (tooltips, the line-style key, line props) in `components/chart`.
 */

export interface BalanceChartProps {
  result: ProjectionResult;
  /** The timeline's age, in months: drawn as the crosshair. */
  cursorAgeInMonths?: number;
  /** Called with the hovered age, in whole years, so the timeline follows the pointer. */
  onHoverAge?: (age: number) => void;
  /**
   * With a scenario B: both scenarios on one chart. `result` is still the
   * scenario being edited, for the crosshair.
   */
  compare?: { resultA: ProjectionResult; resultB: ProjectionResult } | undefined;
}

const LEGEND_ITEMS = BALANCE_SERIES.map((key) => ({
  key,
  label:
    key === 'ra' ? `${SERIES.ra.label} (from 55)` : key === 'sa' ? `${SERIES.sa.label} (to 55)` : undefined,
}));

const SCENARIO_STYLES = [
  { label: 'Scenario A: solid' },
  { label: 'Scenario B: dashed', dash: SECONDARY_DASH },
];

/** A milestone's number on its line, in a small disc that hides the dashes behind it. */
function MarkerNumber({ x, y, value }: { x: number; y: number; value: number }) {
  return (
    <g aria-hidden="true">
      <circle cx={x} cy={y} r={8} fill="var(--surface)" stroke="var(--line-control)" />
      <text
        x={x}
        y={y}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={CHART_FONT_SIZE}
        fill="var(--ink)"
      >
        {value}
      </text>
    </g>
  );
}

export function BalanceChart({ result, cursorAgeInMonths, onHoverAge, compare }: BalanceChartProps) {
  const rowsA = yearlyRows(compare ? compare.resultA : result);
  const rowsB = compare ? yearlyRows(compare.resultB) : [];
  const points = compare ? comparisonPoints(rowsA, rowsB) : chartPoints(rowsA);
  const inputs = compare ? [compare.resultA.input, compare.resultB.input] : [result.input];
  const startAge = Math.min(...inputs.map((input) => input.startAge));
  const endAge = Math.max(...inputs.map((input) => input.endAge));
  const shows55 = startAge <= AGE_55 && AGE_55 <= endAge;

  const milestoneA = age55Milestone(compare ? compare.resultA : result);
  const milestoneB = compare ? age55Milestone(compare.resultB) : undefined;
  // One scenario: every milestone, numbered on the chart and explained below
  // it. Two scenarios share the chart, so only the age-55 change is marked.
  const marks = compare ? [] : milestones(result).filter((m) => m.age >= startAge && m.age <= endAge);

  const summary = [
    `Projected Ordinary, Special, MediSave and Retirement Account balances from age ${startAge} to ${endAge}`,
    compare ? ', scenario A as solid lines and scenario B as dashed lines in the same account colours' : '',
    '.',
    shows55 ? ' At 55 the Special Account closes and the Retirement Account opens.' : '',
  ].join('');

  return (
    <ChartFrame
      title="Account balances by age"
      summary={summary}
      legend={
        <div className="flex flex-col gap-1.5">
          <Legend items={LEGEND_ITEMS} />
          {compare ? <LineStyleKey label="Scenarios" items={SCENARIO_STYLES} /> : null}
        </div>
      }
      notes={
        !compare && marks.length > 0 ? (
          <ol className="flex flex-col gap-1.5">
            {marks.map((mark, index) => (
              <li key={`${mark.kind}-${mark.ageInMonths}`} className="flex gap-2">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full border border-line-control text-[0.75rem] font-medium text-ink"
                >
                  {index + 1}
                </span>
                <span>{mark.text}</span>
              </li>
            ))}
          </ol>
        ) : shows55 && milestoneA ? (
          compare ? (
            <ul className="flex flex-col gap-1">
              <li>
                <span className="font-medium text-ink">Scenario A.</span> {milestoneA.text}
              </li>
              {milestoneB ? (
                <li>
                  <span className="font-medium text-ink">Scenario B.</span> {milestoneB.text}
                </li>
              ) : null}
            </ul>
          ) : (
            <p>{milestoneA.text}</p>
          )
        ) : undefined
      }
      renderTable={({ visible }) =>
        compare ? (
          <ComparisonTable rowsA={rowsA} rowsB={rowsB} visible={visible} />
        ) : (
          <BalanceTable rows={rowsA} visible={visible} milestones={marks} />
        )
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={points}
          margin={chartMargin}
          // Recharts' keyboard layer makes the SVG a focusable "application"
          // whose name is the run-together tick text. Keyboard and screen
          // reader users get the same figures from the timeline slider (which
          // drives this crosshair) and from the table, so it is left off.
          accessibilityLayer={false}
          onMouseMove={(state) => {
            const age = Number(state?.activeLabel);
            if (onHoverAge && Number.isFinite(age)) onHoverAge(age);
          }}
        >
          <CartesianGrid {...gridProps} />
          <XAxis
            dataKey="age"
            type="number"
            domain={[startAge, endAge]}
            ticks={ageTicks(startAge, endAge)}
            tick={axisTick}
            axisLine={axisLine}
            tickLine={false}
            allowDecimals={false}
          />
          <YAxis
            width={Y_AXIS_WIDTH}
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            tickFormatter={(value: number) => formatMoneyCompact(value)}
          />
          <Tooltip
            cursor={cursorProps}
            content={({ active, payload, label }) =>
              compare ? (
                <ComparisonTooltip
                  active={active}
                  payload={payload}
                  label={label}
                  series={BALANCE_SERIES}
                  secondKey={scenarioBKey}
                />
              ) : (
                <ChartTooltip active={active} payload={payload} label={label} />
              )
            }
          />
          {/* Recharts reads reference lines as direct children, so they are mapped here. */}
          {marks.map((mark, index) => (
            <ReferenceLine
              key={`${mark.kind}-${mark.ageInMonths}`}
              x={mark.ageInMonths / 12}
              {...referenceLineProps}
              label={(props: { viewBox?: { x?: number; y?: number } }) => (
                <MarkerNumber
                  x={props.viewBox?.x ?? 0}
                  // Every other number sits lower, so marks a year apart on a phone stay apart.
                  y={(props.viewBox?.y ?? 0) + (index % 2 === 0 ? 10 : 30)}
                  value={index + 1}
                />
              )}
            />
          ))}
          {compare && shows55 ? (
            <ReferenceLine
              x={AGE_55}
              {...referenceLineProps}
              label={{
                value: 'Age 55',
                position: 'insideTopRight',
                fill: 'var(--ink-subtle)',
                fontSize: CHART_FONT_SIZE,
              }}
            />
          ) : null}
          {cursorAgeInMonths !== undefined ? (
            <ReferenceLine
              x={cursorAgeInMonths / 12}
              stroke="var(--ink)"
              strokeWidth={1}
              ifOverflow="hidden"
            />
          ) : null}
          {/* Recharts reads <Line> as direct children, so the lines are mapped here rather than wrapped. */}
          {BALANCE_SERIES.map((key) => (
            <Line key={key} dataKey={key} name={SERIES[key].label} {...seriesLineProps(SERIES[key].color)} />
          ))}
          {compare
            ? BALANCE_SERIES.map((key) => (
                <Line
                  key={scenarioBKey(key)}
                  dataKey={scenarioBKey(key)}
                  name={`${SERIES[key].label}, scenario B`}
                  {...seriesLineProps(SERIES[key].color, SECONDARY_DASH)}
                />
              ))
            : null}
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
