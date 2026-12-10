import type { BalanceSeriesKey } from '@/theme/series';

/** The export sheet's measures and the chart's scale, apart from the components that draw them. */

export const SHEET_WIDTH = 800;

const STEPS = [10_000, 20_000, 25_000, 50_000, 100_000, 200_000, 250_000, 500_000, 1_000_000, 2_000_000];

export const LINE_DASH: Record<BalanceSeriesKey, string | undefined> = {
  oa: undefined,
  sa: '7 4',
  ma: '1 4',
  ra: '12 4 2 4',
};

/** A round top for the axis, in at most five steps. */
export function axisTicks(max: number): number[] {
  const step = STEPS.find((candidate) => max / candidate <= 5) ?? STEPS.at(-1)!;
  const ticks: number[] = [];
  for (let value = 0; value < max + step; value += step) {
    ticks.push(value);
    if (value >= max) break;
  }
  return ticks;
}
