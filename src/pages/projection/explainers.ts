import type { Cents, ProjectionEvent, ProjectionResult } from '@/engine/types';
import { formatMoney } from '@/lib/format';
import type { SourceId } from '@/rules';
import { ageInWords, MILESTONE_LABEL, milestones, type MilestoneKind } from './milestones';
import { markLabel } from './timelineState';

/**
 * Explainers: the rule behind each visible jump in the balance lines, shown
 * when the timeline is scrubbed past it.
 *
 * Every explainer is built from an engine event, with the figures that event
 * recorded, so it explains the jump the chart actually draws. The milestones
 * (age 55, the Basic Healthcare Sum, the Full Retirement Sum, the loan repaid)
 * reuse their milestone sentences; buying, selling and a voluntary refund get
 * their own here.
 */

export interface Explainer {
  /** The month it happens, as an age in months. */
  ageInMonths: number;
  kind: ProjectionEvent['kind'];
  /** A few words: the same as the timeline mark. */
  title: string;
  /** What changed and why, with the event's figures. */
  text: string;
  /** The page the rule is published on, when there is one. */
  sourceId?: SourceId;
}

const dollars = (cents: Cents) => formatMoney(cents / 100);

const SOURCE: Partial<Record<ProjectionEvent['kind'], SourceId>> = {
  'age-55-transition': 'retirementAccountFormation',
  'basic-healthcare-sum-reached': 'medisaveOverflow',
  'full-retirement-sum-reached': 'fullRetirementSum',
  'property-purchased': 'housingAccruedInterest',
  'property-sold': 'housingRefund',
  'voluntary-housing-refund': 'voluntaryHousingRefund',
};

/** The sentence for an event that is not a milestone: the housing events, which the member chose. */
function housingText(event: ProjectionEvent, ageInMonths: number): string | null {
  const at = `At ${ageInWords(ageInMonths)}`;
  switch (event.kind) {
    case 'property-purchased': {
      const grant = event.grant > 0 ? `, and a ${dollars(event.grant)} housing grant paid through it` : '';
      return `${at} the home is bought. ${dollars(event.fromOrdinaryAccount)} of the downpayment comes from the Ordinary Account${grant}, which is the drop in that line. CPF used for a home is refunded, with accrued interest, when it is sold.`;
    }
    case 'property-sold': {
      const uncovered =
        event.refundNotCovered > 0
          ? ` The sale price leaves ${dollars(event.refundNotCovered)} of it unrefunded.`
          : '';
      const loan =
        event.outstandingLoan > 0
          ? `After the ${dollars(event.outstandingLoan)} still owed on the loan, `
          : '';
      const refunded = `${dollars(event.refunded)} goes back to CPF: the CPF used for the home plus accrued interest.`;
      return `${at} the home is sold for ${dollars(event.salePrice)}. ${loan}${refunded} That refund is the rise in the balances.${uncovered}`;
    }
    case 'voluntary-housing-refund':
      return `${at} ${dollars(event.refunded)} in cash is paid back into CPF against the home: ${dollars(event.toPrincipal)} reduces the CPF used and ${dollars(event.toInterest)} the accrued interest. It is credited to the accounts, which is the rise in the balances.`;
    default:
      return null;
  }
}

/** Every explainer in a projection, in the order they happen. */
export function explainers(result: ProjectionResult): Explainer[] {
  const milestoneText = new Map(milestones(result).map((m) => [`${m.kind}@${m.ageInMonths}`, m.text]));
  const out: Explainer[] = [];
  for (const month of result.months) {
    for (const event of month.events) {
      // The panel's heading already gives the age, so a milestone uses its age-free label.
      const title = MILESTONE_LABEL[event.kind as MilestoneKind] ?? markLabel(event);
      const text =
        milestoneText.get(`${event.kind}@${month.ageInMonths}`) ?? housingText(event, month.ageInMonths);
      if (!title || !text) continue;
      const sourceId = SOURCE[event.kind];
      out.push({
        ageInMonths: month.ageInMonths,
        kind: event.kind,
        title,
        text,
        ...(sourceId ? { sourceId } : {}),
      });
    }
  }
  return out;
}

/**
 * The explainer a move of the timeline passes, if any: the one nearest where it
 * lands. Moving forward from 40 to 56 passes age 55 (and lands past it);
 * moving back from 56 to 40 passes it too. Landing on the month counts;
 * leaving it does not.
 */
export function crossed(list: readonly Explainer[], from: number, to: number): Explainer | undefined {
  if (from === to) return undefined;
  const passed = list.filter((e) =>
    to > from ? e.ageInMonths > from && e.ageInMonths <= to : e.ageInMonths < from && e.ageInMonths >= to,
  );
  return to > from ? passed.at(-1) : passed[0];
}
