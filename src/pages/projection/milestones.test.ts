import { describe, expect, it } from 'vitest';
import { projectDraft } from '@/engine/project';
import type { ProjectionResult } from '@/engine/types';
import { DEFAULT_FORM, toDraft, type FormValues } from './form';
import { age55Milestone, ageInWords, milestones } from './milestones';

function run(form: Partial<FormValues> = {}): ProjectionResult {
  const outcome = projectDraft(toDraft({ ...DEFAULT_FORM, ...form }, '2026-10'));
  if (!outcome.ok) throw new Error('projection did not validate');
  return outcome.result;
}

describe('age55Milestone', () => {
  it('reads the transition from the engine event, at the age it happens', () => {
    const milestone = age55Milestone(run());
    expect(milestone?.age).toBe(55);
    expect(milestone?.text).toContain('At 55 the Retirement Account is formed');
  });

  it('names the Ordinary Account when it funds the Retirement Account, which is the visible drop', () => {
    const text = age55Milestone(run())?.text;
    expect(text).toContain('from the Ordinary Account');
    expect(text).toContain('the Ordinary Account falls');
  });

  it('quotes the figure the engine recorded, not a recomputation', () => {
    const result = run();
    const event = result.months.flatMap((m) => m.events).find((e) => e.kind === 'age-55-transition');
    if (event?.kind !== 'age-55-transition') throw new Error('no event');
    const dollars = Math.round(event.transferredFromOrdinary / 100).toLocaleString('en-SG');
    expect(age55Milestone(result)?.text).toContain(`$${dollars}`);
  });

  it('is absent when the projection starts after 55', () => {
    expect(age55Milestone(run({ currentAge: 60 }))).toBeUndefined();
  });
});

const HDB: Partial<FormValues> = {
  housingPlan: 'hdb-loan',
  propertyPrice: 500_000,
  purchaseAge: 32,
  downpayment: 125_000,
  ordinaryAccountSharePercent: 75,
  loanTenureYears: 25,
};
// With 3% salary growth the Retirement Account, formed below the FRS at 55, grows past it by 65.
const HDB_GROWING: Partial<FormValues> = { ...HDB, salaryGrowthPercent: 3 };

describe('milestones', () => {
  it('lists every milestone the engine recorded, in order, each from its own event', () => {
    const result = run(HDB_GROWING);
    const marks = milestones(result);
    expect(marks.map((m) => m.kind)).toEqual([
      'basic-healthcare-sum-reached',
      'age-55-transition',
      'housing-loan-cleared',
      'full-retirement-sum-reached',
    ]);
    const ages = marks.map((m) => m.ageInMonths);
    expect(ages).toEqual([...ages].sort((a, b) => a - b));
    for (const mark of marks) {
      const month = result.months.find((m) => m.ageInMonths === mark.ageInMonths)!;
      expect(month.events.map((e) => e.kind)).toContain(mark.kind);
    }
  });

  it('quotes the loan and retirement-sum figures from their events', () => {
    const result = run(HDB_GROWING);
    const events = result.months.flatMap((m) => m.events);
    const loan = events.find((e) => e.kind === 'housing-loan-cleared');
    const frs = events.find((e) => e.kind === 'full-retirement-sum-reached');
    if (loan?.kind !== 'housing-loan-cleared' || frs?.kind !== 'full-retirement-sum-reached') {
      throw new Error('expected both events');
    }
    const text = milestones(result)
      .map((m) => m.text)
      .join(' ');
    expect(text).toContain(`${loan.instalmentsPaid} monthly instalments`);
    expect(text).toContain(`$${Math.round(frs.fullRetirementSum / 100).toLocaleString('en-SG')}`);
  });

  it('has no Full Retirement Sum milestone when the sum was set aside at 55', () => {
    expect(milestones(run()).map((m) => m.kind)).not.toContain('full-retirement-sum-reached');
  });

  it('has none when the Retirement Account never reaches the sum', () => {
    const result = run(HDB);
    expect(result.summary.atEnd.balances.retirement).toBeLessThan(result.summary.atAge55!.fullRetirementSum);
    expect(milestones(result).map((m) => m.kind)).not.toContain('full-retirement-sum-reached');
  });

  it('stays neutral: no verdict on any milestone', () => {
    for (const mark of milestones(run(HDB_GROWING))) {
      expect(mark.text).not.toMatch(/good|bad|short|enough|on track|better|worse|should/i);
    }
  });

  it('says an age in words', () => {
    expect(ageInWords(41 * 12)).toBe('41');
    expect(ageInWords(41 * 12 + 1)).toBe('41 and 1 month');
    expect(ageInWords(41 * 12 + 3)).toBe('41 and 3 months');
  });
});
