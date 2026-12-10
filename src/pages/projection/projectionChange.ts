import type { AccountName, ProjectionResult } from '@/engine/types';
import { formatMoneyDelta } from '@/lib/format';
import { BALANCE_SERIES, SERIES } from '@/theme/series';
import { ACCOUNT_OF } from './balanceData';

/**
 * What one change of inputs did to the projection, at its end: which account
 * balances moved, and by how much. Stated as a difference with its sign, never
 * as better or worse: the tool describes, it does not judge.
 */

export interface AccountChange {
  account: AccountName;
  label: string;
  /** Dollars. */
  delta: number;
}

export interface ProjectionChange {
  endAge: number;
  /** Dollars: the change in all accounts together. */
  total: number;
  /** Only the accounts that moved, largest move first. */
  accounts: AccountChange[];
  /** One sentence for the chart and for screen readers. */
  text: string;
}

const dollars = (cents: number) => Math.round(cents / 100);

/**
 * The change from `before` to `after` at the end of the projection. When no
 * balance at the end moved, it says so: an input that changes nothing, such as
 * a salary raised further above the wage ceiling, is worth knowing too.
 */
export function projectionChange(before: ProjectionResult, after: ProjectionResult): ProjectionChange {
  const was = before.summary.atEnd.balances;
  const now = after.summary.atEnd.balances;
  const accounts: AccountChange[] = BALANCE_SERIES.map((key) => {
    const account = ACCOUNT_OF[key];
    return { account, label: SERIES[key].label, delta: dollars(now[account]) - dollars(was[account]) };
  })
    .filter((change) => change.delta !== 0)
    .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
  const endAge = after.input.endAge;
  if (accounts.length === 0) {
    return { endAge, total: 0, accounts, text: `Since the last change, no balance at ${endAge} moved.` };
  }

  const total = accounts.reduce((sum, change) => sum + change.delta, 0);
  const parts = accounts.map((change) => `${change.label} ${formatMoneyDelta(change.delta)}`).join(', ');
  return {
    endAge,
    total,
    accounts,
    text: `Since the last change, at ${endAge}: total ${formatMoneyDelta(total)} (${parts}).`,
  };
}
