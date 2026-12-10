import type { HousingPlan, ProjectionInput, ProjectionResult } from '@/engine/types';
import { formatEffectiveDate, formatMoney, formatMonth, formatPercent } from '@/lib/format';
import { ruleSetById, ruleSetsFrom, source, type RuleSet, type SourceId } from '@/rules';
import { assumptionGroup, effectiveRange, ruleSetGroups, type AssumptionRow } from '../assumptions';
import { AGE_55, chartPoints, yearlyRows, type ChartPoint, type YearRow } from '../balanceData';
import { BASIS_NOTE, headlineFigures, retirementSumContext } from '../headlineFigures';

/**
 * Everything an export carries, gathered in one place.
 *
 * An export leaves the page: it is screenshotted, forwarded and pasted into
 * threads, long after the rules have changed. So it must carry what the page
 * carries beside its figures, the assumptions and the date of the rules, and it
 * must be impossible to produce without them. `ExportDocument` has a private
 * constructor, `ExportDocument.build` refuses to finish without both, and the
 * exporters accept nothing else: there is no path from a projection to a file
 * that skips this module.
 */

export interface ExportFigure {
  label: string;
  value: string;
  /** What qualifies the figure; stays beside it, as on the page. */
  note?: string;
}

export interface ExportRow {
  label: string;
  value: string;
}

export interface ExportSource {
  title: string;
  publisher: string;
  url: string;
}

export interface ExportBuildInput {
  result: ProjectionResult;
  ruleSet: RuleSet;
  /** "Scenario B", when two scenarios are on the page. */
  scenarioLabel?: string | undefined;
  /** The day of the export, `YYYY-MM-DD`. Passed in, so a document is reproducible. */
  exportedOn: string;
}

/** Raised when an export would leave out the assumptions or the rules date. */
export class ExportIncompleteError extends Error {
  constructor(missing: string) {
    super(`An export needs ${missing}.`);
    this.name = 'ExportIncompleteError';
  }
}

const FRAMING =
  'An illustrative calculation from published CPF Board parameters and the inputs listed here. It is a projection, not advice, and suggests no course of action.';

const dollars = (cents: number) => cents / 100;

export class ExportDocument {
  private constructor(
    readonly title: string,
    readonly scenarioLabel: string | undefined,
    readonly framing: string,
    /** "Rules as at 1 January 2026, with changes from 1 January 2027". */
    readonly rulesStamp: string,
    /** Set while the rule set has not been re-checked against its sources. */
    readonly unverifiedNote: string | undefined,
    readonly exportedOn: string,
    readonly figures: readonly ExportFigure[],
    /** A zero worth saying once, quietly, rather than as a figure of its own. */
    readonly quietNote: string | undefined,
    readonly chart: ExportChartData,
    readonly balances: readonly YearRow[],
    readonly inputs: readonly ExportRow[],
    /** What the projection assumes: the member's own choices and the escalation assumptions. */
    readonly assumptions: readonly ExportRow[],
    readonly ruleSets: readonly ExportRow[],
    readonly sources: readonly ExportSource[],
    readonly filename: string,
  ) {}

  static build({ result, ruleSet, scenarioLabel, exportedOn }: ExportBuildInput): ExportDocument {
    const { input } = result;
    const stamp = rulesStamp(ruleSet, input.startMonth);
    if (!stamp) throw new ExportIncompleteError('the date of the rules it was made with');

    const assumptionRows = assumptionGroup(input, ruleSet).rows;
    if (assumptionRows.length === 0) throw new ExportIncompleteError('the assumptions behind it');

    const ruleSetsUsed = result.ruleSetIds.length > 0 ? result.ruleSetIds : [ruleSet.id];
    const sets = ruleSetsFor(ruleSet, ruleSetsUsed);
    const rows = yearlyRows(result);
    const headline = headlineFiguresFor(result);

    return new ExportDocument(
      `Your CPF balances, projected to ${input.endAge}`,
      scenarioLabel,
      FRAMING,
      stamp.text,
      stamp.verified
        ? undefined
        : 'These rules have not yet been re-checked against the CPF Board pages they cite. Treat every figure as provisional.',
      formatEffectiveDate(exportedOn),
      headline.figures,
      headline.quietNote,
      { points: chartPoints(rows), startAge: input.startAge, endAge: input.endAge },
      balanceRows(rows, input),
      inputRows(input),
      assumptionRows.map(({ label, value }) => ({ label, value })),
      sets.map((rules) => ({
        label: `Rules as at ${rules.label}`,
        value: effectiveRange(rules).replace(/^From/, 'from'),
      })),
      sourcesFor(result, sets, assumptionRows),
      `cpf-projection-${exportedOn}`,
    );
  }
}

export interface ExportChartData {
  points: readonly ChartPoint[];
  startAge: number;
  endAge: number;
}

/* Rules stamp --------------------------------------------------------------- */

/** The same words as the page's `RulesStamp`, as text. */
export function rulesStamp(ruleSet: RuleSet, from: string): { text: string; verified: boolean } | null {
  if (!ruleSet.label) return null;
  const { inForce, scheduled } = ruleSetsFrom(ruleSet, `${from}-01`);
  const changes =
    scheduled.length > 0 ? `, with changes from ${scheduled.map((set) => set.label).join(' and ')}` : '';
  return {
    text: `Rules as at ${inForce.label}${changes}`,
    verified: [inForce, ...scheduled].every((set) => set.verified),
  };
}

/** The engine records the ids it used, oldest first; an unknown id falls back to the newest set. */
function ruleSetsFor(newest: RuleSet, ids: readonly string[]): RuleSet[] {
  return ids.map((id) => ruleSetById(id) ?? newest);
}

/* Headline figures ---------------------------------------------------------- */

function headlineFiguresFor(result: ProjectionResult): {
  figures: ExportFigure[];
  quietNote: string | undefined;
} {
  const figures = headlineFigures(result);
  const out: ExportFigure[] = [
    {
      label: `Projected balances at ${figures.endAge}`,
      value: formatMoney(figures.total),
      note: 'All accounts, including the Retirement Account',
    },
  ];
  const { at55 } = figures;
  if (at55) {
    const basis = BASIS_NOTE[at55.basis];
    out.push({
      label: 'Retirement Account at 55',
      value: formatMoney(at55.retirementAccount),
      note: [
        `Part of the ${formatMoney(at55.total)} held across all accounts at 55.`,
        retirementSumContext(at55.retirementAccount, at55.fullRetirementSum, at55.year),
        basis ? basis.detail : '',
      ]
        .filter(Boolean)
        .join(' '),
    });
  }
  if (figures.usedCpfForHousing) {
    out.push({
      label: `Accrued interest owed if sold at ${figures.endAge}`,
      value: formatMoney(figures.accruedInterest),
      note: `Refundable to CPF on sale: ${formatMoney(figures.refundable)}, the CPF used for the property plus this interest.`,
    });
    return { figures: out, quietNote: undefined };
  }
  return {
    figures: out,
    quietNote: 'No CPF used for housing in this projection, so no accrued interest is owed on a sale.',
  };
}

/* Balances at selected ages ------------------------------------------------ */

/** The chart's numbers, at every fifth age, 55, and the last: a table beside the picture. */
function balanceRows(rows: readonly YearRow[], input: ProjectionInput): YearRow[] {
  const wanted = new Set<number>([input.startAge, input.endAge, AGE_55]);
  for (const { age } of rows) if (age % 5 === 0) wanted.add(age);
  return rows.filter((row) => wanted.has(row.age));
}

/* Inputs ------------------------------------------------------------------- */

function housingRows(heading: string, plan: HousingPlan): ExportRow[] {
  const { loan } = plan;
  const loanKind =
    loan.kind === 'bank'
      ? `Bank loan at ${formatPercent(loan.interestRate, 2)} a year`
      : 'HDB concessionary loan';
  const rows: ExportRow[] = [
    { label: heading, value: `${formatMoney(dollars(plan.price))}, bought at ${plan.purchaseAge}` },
    {
      label: `${heading}: downpayment`,
      value: [
        `${formatMoney(dollars(plan.downpaymentFromOrdinaryAccount))} from the Ordinary Account`,
        `${formatMoney(dollars(plan.downpaymentFromCash))} in cash`,
        plan.grant ? `${formatMoney(dollars(plan.grant))} housing grant` : '',
      ]
        .filter(Boolean)
        .join(', '),
    },
    {
      label: `${heading}: loan`,
      value: `${loanKind}, ${formatMoney(dollars(loan.principal))} over ${loan.tenureYears} years`,
    },
  ];
  if (plan.ordinaryAccountRetention) {
    rows.push({
      label: `${heading}: Ordinary Account kept back`,
      value: formatMoney(dollars(plan.ordinaryAccountRetention)),
    });
  }
  return rows;
}

/** The inputs behind the figures, in words, from the projection's own echo of them. */
export function inputRows(input: ProjectionInput): ExportRow[] {
  const rows: ExportRow[] = [
    { label: 'Starting point', value: `Age ${input.startAge}, ${formatMonth(input.startMonth)}` },
    { label: 'Projected to', value: `Age ${input.endAge}` },
    { label: 'Gross monthly salary', value: formatMoney(dollars(input.monthlyOrdinaryWage)) },
  ];
  const opening = input.openingBalances;
  if (opening.ordinary + opening.special + opening.medisave + opening.retirement > 0) {
    rows.push({
      label: 'Starting balances',
      value: [
        `Ordinary ${formatMoney(dollars(opening.ordinary))}`,
        `Special ${formatMoney(dollars(opening.special))}`,
        `MediSave ${formatMoney(dollars(opening.medisave))}`,
      ].join(', '),
    });
  }
  if (input.housing) {
    rows.push(...housingRows('Property', input.housing));
  } else {
    rows.push({ label: 'Property', value: 'None' });
  }
  if (input.sale) {
    rows.push({
      label: 'Sale',
      value: `Sold at ${input.sale.age} for ${formatMoney(dollars(input.sale.price))}`,
    });
    if (input.sale.next) rows.push(...housingRows('Next property', input.sale.next));
  }
  for (const refund of input.voluntaryRefunds ?? []) {
    rows.push({
      label: 'Voluntary housing refund',
      value: `${formatMoney(dollars(refund.amount))} at ${refund.age}`,
    });
  }
  return rows;
}

/* Sources ------------------------------------------------------------------ */

/** Every page a figure in the document came from, once each. */
function sourcesFor(
  result: ProjectionResult,
  sets: readonly RuleSet[],
  assumptions: readonly AssumptionRow[],
): ExportSource[] {
  const ids = new Set<SourceId>();
  for (const row of assumptions) if (row.sourceId) ids.add(row.sourceId);
  // Only the rules this projection used: no housing sources without a property,
  // no CPF LIFE sources when the projection stops before 65.
  const unused = new Set<string>();
  if (!result.input.housing) unused.add('housing');
  if (!result.summary.cpfLife) unused.add('cpfLife');
  for (const rules of sets) {
    for (const group of ruleSetGroups(rules)) {
      if (unused.has(group.id)) continue;
      if (group.sourceId) ids.add(group.sourceId);
      for (const row of group.rows) if (row.sourceId) ids.add(row.sourceId);
    }
  }
  const seen = new Set<string>();
  const out: ExportSource[] = [];
  for (const id of ids) {
    const { title, publisher, url } = source(id);
    if (seen.has(url)) continue;
    seen.add(url);
    out.push({ title, publisher, url });
  }
  return out;
}
