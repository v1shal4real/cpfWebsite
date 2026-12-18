import { describe, expect, it } from 'vitest';
import { RULE_SETS, RULE_SET_2026, RULE_SET_2027, type RuleSet } from '@/rules';
import { changedFigureCount, ruleSetDiff, rulesChangelog } from './changelog';

const META = ['id', 'label', 'effectiveFrom', 'effectiveTo', 'verified'];

/** Every number in the rule set, as a path: `housing.bankLoanLimits.reduced.pastAge`. */
function numericPaths(value: unknown, path: string[] = []): string[][] {
  if (typeof value === 'number') return [path];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) => numericPaths(child, [...path, key]));
}

/** A copy of the rule set with one number raised. */
function withRaised(rules: RuleSet, path: string[]): RuleSet {
  const copy = structuredClone(rules);
  let parent = copy as unknown as Record<string, unknown>;
  for (const key of path.slice(0, -1)) parent = parent[key] as Record<string, unknown>;
  const last = path.at(-1)!;
  parent[last] = (parent[last] as number) * 1.5 + 0.01;
  return copy;
}

const changedGroups = (before: RuleSet, after: RuleSet) =>
  rulesChangelog([before, after])[0]!.groups.map((group) => group.id);

describe('rules changelog', () => {
  it('has an entry for every rule set, newest first', () => {
    const entries = rulesChangelog();
    expect(entries.map((e) => e.rules.id)).toEqual(RULE_SETS.map((s) => s.id).reverse());
    expect(entries.at(-1)).toMatchObject({ groups: [], reconfirmed: [] });
    expect(entries.at(-1)!.previous).toBeUndefined();
  });

  it('lists exactly what changed on 1 January 2027', () => {
    const entry = rulesChangelog([RULE_SET_2026, RULE_SET_2027])[0]!;
    const rows = entry.groups.flatMap((g) => g.rows.map((r) => `${g.id}: ${r.label}`));
    expect(rows).toEqual([
      'contributionRates: Age above 55 to 60',
      'contributionRates: Age above 60 to 65',
      'allocation: Age above 55 to 60',
      'allocation: Age above 60 to 65',
      'thresholds: Basic Retirement Sum, turning 55 in 2027',
      'thresholds: Full Retirement Sum, turning 55 in 2027',
      'thresholds: Enhanced Retirement Sum, 2027',
    ]);
    // The 4% floor was extended to the end of 2027: same rates, newer page.
    expect(entry.reconfirmed).toEqual([{ title: 'Interest', sourceId: 'interestFloor2027' }]);
  });

  it('gives every changed figure a source', () => {
    for (const entry of rulesChangelog()) {
      for (const group of entry.groups) {
        for (const row of group.rows) expect(row.sourceId ?? group.sourceId, row.label).toBeDefined();
      }
    }
  });

  // The guarantee behind "every parameter change": a number added to the rule
  // sets without a place in the changelog fails here, by name.
  it.each(numericPaths(RULE_SET_2027).map((path) => [path.join('.'), path] as const))(
    'reports a change to %s',
    (_, path) => {
      expect(META).not.toContain(path[0]);
      expect(changedGroups(RULE_SET_2027, withRaised(RULE_SET_2027, path))).toContain(path[0]);
    },
  );

  it('reports a change to the order accounts are used in', () => {
    const { interest, retirementAccount } = RULE_SET_2027;
    const order = [...interest.extraInterestCountingOrder].reverse();
    const fundedFrom = [...retirementAccount.fundedFrom].reverse();
    expect(
      changedGroups(RULE_SET_2027, {
        ...RULE_SET_2027,
        interest: { ...interest, extraInterestCountingOrder: order },
        retirementAccount: { ...retirementAccount, fundedFrom },
      }),
    ).toEqual(['interest', 'retirementAccount']);
  });

  it('reports a newly published yearly sum', () => {
    const { escalation } = RULE_SET_2027;
    const series = escalation.basicHealthcareSum;
    const later: RuleSet = {
      ...RULE_SET_2027,
      escalation: {
        ...escalation,
        basicHealthcareSum: { ...series, published: { ...series.published, 2027: 82_700 } },
      },
    };
    expect(rulesChangelog([RULE_SET_2027, later])[0]!.groups.at(-1)!.rows).toEqual([
      {
        label: 'Basic Healthcare Sum published for 2027',
        value: '$82,700',
        previous: 'not yet published',
        sourceId: 'basicHealthcareSum',
      },
    ]);
  });
});

describe('diff between any two rule sets', () => {
  it('is what the changelog lists for adjacent sets', () => {
    const { groups, reconfirmed } = rulesChangelog([RULE_SET_2026, RULE_SET_2027])[0]!;
    expect(ruleSetDiff(RULE_SET_2026, RULE_SET_2027)).toEqual({ groups, reconfirmed });
  });

  it('is empty for a set compared with itself', () => {
    const diff = ruleSetDiff(RULE_SET_2027, RULE_SET_2027);
    expect(diff).toEqual({ groups: [], reconfirmed: [] });
    expect(changedFigureCount(diff)).toBe(0);
  });

  it('gives every changed figure a source, on the row or its group', () => {
    const { groups } = ruleSetDiff(RULE_SET_2026, RULE_SET_2027);
    expect(changedFigureCount({ groups, reconfirmed: [] })).toBeGreaterThan(0);
    for (const group of groups) {
      for (const row of group.rows) expect(row.sourceId ?? group.sourceId).toBeTruthy();
    }
  });
});
