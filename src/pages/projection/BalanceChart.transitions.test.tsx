// @vitest-environment jsdom
import { act, render, screen } from '@/test/dom';
import { describe, expect, it, vi } from 'vitest';
import { projectDraft } from '@/engine/project';
import type { ProjectionResult } from '@/engine/types';
import { BalanceChart } from './BalanceChart';
import { DEFAULT_FORM, toDraft, type FormValues } from './form';
import { projectionChange } from './projectionChange';

function run(form: Partial<FormValues> = {}): ProjectionResult {
  const outcome = projectDraft(toDraft({ ...DEFAULT_FORM, ...form }, '2026-10'));
  if (!outcome.ok) throw new Error('projection did not validate');
  return outcome.result;
}

const first = run();
const second = run({ monthlySalary: 6_000 });
const third = run({ monthlySalary: 7_000 });

describe('BalanceChart between projections', () => {
  it('says nothing on first showing', () => {
    render(<BalanceChart result={first} />);
    expect(screen.queryByText(/Since the last change/)).toBeNull();
  });

  it('says what changed, and reads it out once typing pauses', () => {
    vi.useFakeTimers();
    const { rerender } = render(<BalanceChart result={first} />);
    rerender(<BalanceChart result={second} />);
    expect(screen.getByText(/Since the last change, at 65: total \+\$/)).toBeInTheDocument();
    const live = () => [...document.querySelectorAll('[aria-live]')].map((e) => e.textContent).join(' ');
    expect(live()).not.toContain('Since the last change');
    act(() => void vi.advanceTimersByTime(700));
    expect(live()).toContain('Since the last change');
    vi.useRealTimers();
  });

  it('compares with the projection on screen just before, when changes come quickly', () => {
    const { rerender } = render(<BalanceChart result={first} />);
    rerender(<BalanceChart result={second} />);
    rerender(<BalanceChart result={third} />);
    // $6,000 to $7,000, not $5,000 to $7,000.
    const expected = projectionChange(second, third).text;
    expect(expected).not.toBe(projectionChange(first, third).text);
    expect(screen.getByText(/Since the last change/)).toHaveTextContent(expected);
  });

  it('shows no change sentence with two scenarios on the chart', () => {
    const { rerender } = render(<BalanceChart result={first} />);
    rerender(<BalanceChart result={second} compare={{ resultA: first, resultB: second }} />);
    expect(screen.queryByText(/Since the last change/)).toBeNull();
  });
});
