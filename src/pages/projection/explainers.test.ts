import { describe, expect, it } from 'vitest';
import { projectDraft } from '@/engine/project';
import type { ProjectionResult } from '@/engine/types';
import { ADVICE } from '@/test/framingRules';
import { crossed, explainers, type Explainer } from './explainers';
import { DEFAULT_FORM, toDraft, type FormValues } from './form';

function run(form: Partial<FormValues> = {}): ProjectionResult {
  const outcome = projectDraft(toDraft({ ...DEFAULT_FORM, ...form }, '2026-10'));
  if (!outcome.ok) throw new Error('projection did not validate');
  return outcome.result;
}

const HOUSING: Partial<FormValues> = {
  housingPlan: 'hdb-loan',
  propertyPrice: 500_000,
  purchaseAge: 32,
  downpayment: 125_000,
  ordinaryAccountSharePercent: 75,
  loanTenureYears: 25,
  voluntaryRefundAge: 40,
  voluntaryRefundAmount: 20_000,
  selling: true,
  saleAge: 50,
  salePrice: 800_000,
};

describe('explainers', () => {
  it('has one for every event the timeline marks, each from that month', () => {
    const result = run(HOUSING);
    const list = explainers(result);
    expect(list.map((e) => e.kind)).toEqual(
      expect.arrayContaining([
        'property-purchased',
        'voluntary-housing-refund',
        'property-sold',
        'age-55-transition',
      ]),
    );
    for (const explainer of list) {
      const month = result.months.find((m) => m.ageInMonths === explainer.ageInMonths)!;
      expect(month.events.map((e) => e.kind)).toContain(explainer.kind);
    }
  });

  it('quotes the figures the engine recorded', () => {
    const result = run(HOUSING);
    const sold = result.months.flatMap((m) => m.events).find((e) => e.kind === 'property-sold');
    if (sold?.kind !== 'property-sold') throw new Error('no sale');
    const text = explainers(result).find((e) => e.kind === 'property-sold')!.text;
    expect(text).toContain(`$${Math.round(sold.refunded / 100).toLocaleString('en-SG')}`);
    expect(text).toContain('$800,000');
  });

  it('links each rule to its source, except the loan, which follows from the inputs', () => {
    for (const explainer of explainers(run({ ...HOUSING, selling: false }))) {
      if (explainer.kind === 'housing-loan-cleared') expect(explainer.sourceId).toBeUndefined();
      else expect(explainer.sourceId).toBeDefined();
    }
  });

  it('gives no advice', () => {
    for (const explainer of explainers(run(HOUSING))) {
      expect(explainer.text.match(ADVICE)?.[0] ?? null).toBeNull();
    }
  });
});

describe('crossed', () => {
  const at = (ageInMonths: number) => ({ ageInMonths }) as Explainer;
  const list = [at(32 * 12), at(55 * 12), at(57 * 12)];

  it('finds the jump a forward move passes, nearest where it lands', () => {
    expect(crossed(list, 50 * 12, 56 * 12)).toBe(list[1]);
    expect(crossed(list, 30 * 12, 60 * 12)).toBe(list[2]);
  });

  it('finds one moving backward too', () => {
    expect(crossed(list, 60 * 12, 50 * 12)).toBe(list[1]);
  });

  it('counts landing on the month, not leaving it', () => {
    expect(crossed(list, 54 * 12, 55 * 12)).toBe(list[1]);
    expect(crossed(list, 55 * 12, 56 * 12)).toBeUndefined();
  });

  it('finds none when the move passes nothing', () => {
    expect(crossed(list, 40 * 12, 50 * 12)).toBeUndefined();
    expect(crossed(list, 40 * 12, 40 * 12)).toBeUndefined();
  });
});
