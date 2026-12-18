import { formatMoney } from '@/lib/format';
import {
  ruleSetChanges,
  ruleSetGroups,
  type AssumptionGroup,
  type AssumptionRow,
} from '@/pages/projection/assumptions';
import { RULE_SETS, sourceFor, type EscalatingSeries, type RuleSet, type SourceId } from '@/rules';

/**
 * The rules changelog: every parameter change between adjacent rule sets.
 *
 * Generated, never written by hand. Adding a rule set to `RULE_SETS` adds its
 * entry here, so the record cannot drift from the figures the engine uses.
 */

export interface ChangelogEntry {
  rules: RuleSet;
  /** The set it is compared with. Missing for the first set recorded. */
  previous?: RuleSet;
  /** Only the figures that changed, in the assumptions panel's groups. */
  groups: AssumptionGroup[];
  /** Groups with no changed figure that cite a newer page, such as an extended interest floor. */
  reconfirmed: { title: string; sourceId: SourceId }[];
}

/** Newest first. `sets` is oldest first, as `RULE_SETS` is. */
export function rulesChangelog(sets: readonly RuleSet[] = RULE_SETS): ChangelogEntry[] {
  return sets
    .map((rules, index): ChangelogEntry => {
      const previous = sets[index - 1];
      if (!previous) return { rules, groups: [], reconfirmed: [] };
      return { rules, previous, ...ruleSetDiff(previous, rules) };
    })
    .reverse();
}

export interface RuleSetDiff {
  /** Only the figures that differ, each with its value under `from` as `previous`. */
  groups: AssumptionGroup[];
  /** Groups with no changed figure that cite a newer page. */
  reconfirmed: { title: string; sourceId: SourceId }[];
}

/**
 * Every parameter that differs between two rule sets, in the assumptions
 * panel's groups, with sources. Not only adjacent sets: a projection pinned
 * to an older set is compared straight with the latest.
 */
export function ruleSetDiff(from: RuleSet, to: RuleSet): RuleSetDiff {
  const groups = [...ruleSetChanges(from, to), ...yearlyFigureChanges(from, to)];
  return { groups, reconfirmed: reconfirmedGroups(from, to, groups) };
}

/** How many figures a diff lists. */
export const changedFigureCount = ({ groups }: RuleSetDiff) =>
  groups.reduce((total, group) => total + group.rows.length, 0);

function reconfirmedGroups(previous: RuleSet, next: RuleSet, changed: readonly AssumptionGroup[]) {
  const changedIds = new Set(changed.map((group) => group.id));
  const oldSource = new Map(ruleSetGroups(previous).map((group) => [group.id, group.sourceId]));
  return ruleSetGroups(next).flatMap(({ id, title, sourceId }) =>
    sourceId && !changedIds.has(id) && oldSource.get(id) !== sourceId ? [{ title, sourceId }] : [],
  );
}

const assumedRise = ({ assumedAnnualRise, roundTo }: EscalatingSeries) =>
  `${Number((assumedAnnualRise * 100).toFixed(2))}% a year, to the nearest ${formatMoney(roundTo)}`;

/**
 * Changes to the sums CPF Board publishes year by year, and to the rises
 * assumed after them. The assumptions panel words these as assumptions, not as
 * a rule table, so `ruleSetChanges` does not cover them.
 */
function yearlyFigureChanges(previous: RuleSet, next: RuleSet): AssumptionGroup[] {
  const rows = (
    [
      ['Basic Retirement Sum', 'basicRetirementSum'],
      ['Basic Healthcare Sum', 'basicHealthcareSum'],
    ] as const
  ).flatMap(([name, field]): AssumptionRow[] => {
    const before = previous.escalation[field];
    const after = next.escalation[field];
    const sourceId = sourceFor(next.escalation, field);
    const years = [...new Set([...Object.keys(before.published), ...Object.keys(after.published)])].sort();
    const published = years.map((year) => ({
      label: `${name} published for ${year}`,
      was: before.published[Number(year)],
      now: after.published[Number(year)],
    }));
    return [
      ...published
        .filter(({ was, now }) => was !== now)
        .map(({ label, was, now }) => ({
          label,
          value: now === undefined ? 'No longer listed' : formatMoney(now),
          previous: was === undefined ? 'not yet published' : formatMoney(was),
          sourceId,
        })),
      ...(assumedRise(before) === assumedRise(after)
        ? []
        : [
            {
              label: `${name}, assumed rise after the last published year`,
              value: assumedRise(after),
              previous: assumedRise(before),
              sourceId,
            },
          ]),
    ];
  });
  return rows.length ? [{ id: 'escalation', title: 'Yearly sums and assumed rises', rows }] : [];
}
