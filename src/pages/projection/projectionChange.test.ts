import { describe, expect, it } from 'vitest';
import { projectDraft } from '@/engine/project';
import type { ProjectionResult } from '@/engine/types';
import { ADVICE } from '@/test/framingRules';
import { DEFAULT_FORM, toDraft, type FormValues } from './form';
import { projectionChange } from './projectionChange';

function run(form: Partial<FormValues> = {}): ProjectionResult {
  const outcome = projectDraft(toDraft({ ...DEFAULT_FORM, ...form }, '2026-10'));
  if (!outcome.ok) throw new Error('projection did not validate');
  return outcome.result;
}

describe('projectionChange', () => {
  const before = run();
  const after = run({ monthlySalary: 6_000 });
  const change = projectionChange(before, after);

  it('gives each account that moved, and the total, at the end of the projection', () => {
    const was = before.summary.atEnd.balances;
    const now = after.summary.atEnd.balances;
    const total = (b: typeof was) => Math.round((b.ordinary + b.special + b.medisave + b.retirement) / 100);
    expect(change.endAge).toBe(65);
    expect(Math.abs(change.total - (total(now) - total(was)))).toBeLessThanOrEqual(4);
    expect(change.accounts.length).toBeGreaterThan(0);
    expect(change.accounts.every((a) => a.delta !== 0)).toBe(true);
  });

  it('lists the largest move first, with its sign', () => {
    const sizes = change.accounts.map((a) => Math.abs(a.delta));
    expect(sizes).toEqual([...sizes].sort((x, y) => y - x));
    expect(change.text).toMatch(/^Since the last change, at 65: total [+-]\$[\d,]+ \(/);
  });

  it('says so when nothing at the end moved, as with a salary raised further above the ceiling', () => {
    const still = projectionChange(run({ monthlySalary: 9_000 }), run({ monthlySalary: 9_500 }));
    expect(still.accounts).toEqual([]);
    expect(still.total).toBe(0);
    expect(still.text).toBe('Since the last change, no balance at 65 moved.');
  });

  it('describes the change without judging it', () => {
    const lower = projectionChange(after, before);
    expect(lower.text).toMatch(/total -\$/);
    for (const text of [change.text, lower.text]) expect(text.match(ADVICE)?.[0] ?? null).toBeNull();
  });
});
