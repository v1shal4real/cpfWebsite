import type { Cents, ProjectionEvent, ProjectionResult } from '@/engine/types';
import { formatMoney } from '@/lib/format';

/**
 * Milestones: moments in a projection the chart should explain, read from the
 * engine's events rather than recomputed. The engine is the one place that
 * knows what moved where and when, so the words on screen cannot drift from
 * the figures beside them.
 *
 * Four kinds, the ones that change the shape of the balance lines: the
 * Retirement Account formed at 55, MediSave reaching the Basic Healthcare Sum,
 * the Retirement Account reaching the Full Retirement Sum after 55, and the
 * housing loan repaid. Purchases, sales and refunds are inputs, not
 * milestones; the timeline marks those.
 */

type Age55Event = Extract<ProjectionEvent, { kind: 'age-55-transition' }>;

export type MilestoneKind = Extract<
  ProjectionEvent['kind'],
  | 'age-55-transition'
  | 'basic-healthcare-sum-reached'
  | 'full-retirement-sum-reached'
  | 'housing-loan-cleared'
>;

export interface Milestone {
  kind: MilestoneKind;
  /** Whole years of age, the chart's x position. */
  age: number;
  /** Exact age, in months, when it happens. */
  ageInMonths: number;
  /** A few words, for the chart's table and the timeline. */
  label: string;
  /** Plain-language explanation, with the figures from the event. */
  text: string;
}

const dollars = (cents: Cents) => formatMoney(cents / 100);

/** The sentence explaining the Retirement Account being formed, from its event. */
export function age55Text(event: Age55Event): string {
  const moved: string[] = [];
  if (event.transferredFromSpecial > 0) {
    moved.push(`${dollars(event.transferredFromSpecial)} from the Special Account`);
  }
  if (event.transferredFromOrdinary > 0) {
    moved.push(`${dollars(event.transferredFromOrdinary)} from the Ordinary Account`);
  }
  const from = moved.length > 0 ? `${moved.join(' and ')}, ` : '';
  const sum = event.fullRetirementSumSetAside
    ? `up to the Full Retirement Sum of ${dollars(event.fullRetirementSum)}`
    : `which is less than the Full Retirement Sum of ${dollars(event.fullRetirementSum)}`;
  const remainder =
    event.specialAccountRemainderToOrdinary > 0
      ? ` The ${dollars(event.specialAccountRemainderToOrdinary)} of Special Account savings it had no room for moves to the Ordinary Account.`
      : '';
  const effect =
    event.transferredFromOrdinary > 0
      ? 'This is why the Ordinary Account falls and the Retirement Account appears.'
      : 'This is why the Special Account closes and the Retirement Account appears.';
  return `At 55 the Retirement Account is formed with ${from}${sum}. ${effect}${remainder}`;
}

/** The age-55 milestone, or undefined if the projection never reaches 55. */
export function age55Milestone(result: ProjectionResult): Milestone | undefined {
  for (const month of result.months) {
    for (const event of month.events) {
      if (event.kind === 'age-55-transition') {
        return {
          kind: 'age-55-transition',
          age: Math.floor(month.ageInMonths / 12),
          ageInMonths: month.ageInMonths,
          label: MILESTONE_LABEL['age-55-transition'],
          text: age55Text(event),
        };
      }
    }
  }
  return undefined;
}

/** "41", or "41 and 3 months": an age in words, for a sentence. */
export function ageInWords(ageInMonths: number): string {
  const years = Math.floor(ageInMonths / 12);
  const months = ageInMonths % 12;
  return months === 0 ? `${years}` : `${years} and ${months} month${months === 1 ? '' : 's'}`;
}

/** The short label each kind carries in the table and on the timeline. */
export const MILESTONE_LABEL: Record<MilestoneKind, string> = {
  'age-55-transition': 'Retirement Account formed',
  'basic-healthcare-sum-reached': 'Basic Healthcare Sum reached',
  'full-retirement-sum-reached': 'Full Retirement Sum reached',
  'housing-loan-cleared': 'Housing loan repaid',
};

function milestoneText(event: ProjectionEvent, ageInMonths: number): string | null {
  const at = `At ${ageInWords(ageInMonths)}`;
  switch (event.kind) {
    case 'age-55-transition':
      return age55Text(event);
    case 'basic-healthcare-sum-reached': {
      const to = ageInMonths < 55 * 12 ? 'the Special Account' : 'the Retirement Account';
      return `${at} MediSave reaches the Basic Healthcare Sum of ${dollars(event.basicHealthcareSum)}. From then, MediSave savings above it move to ${to}, or to the Ordinary Account once that holds the Full Retirement Sum.`;
    }
    case 'full-retirement-sum-reached':
      return `${at} the Retirement Account reaches the Full Retirement Sum of ${dollars(event.fullRetirementSum)}, which it was below at 55.`;
    case 'housing-loan-cleared':
      return `${at} the housing loan is repaid: ${event.instalmentsPaid} monthly instalments, with ${dollars(event.totalInterestPaid)} of interest in total.`;
    default:
      return null;
  }
}

/** Every milestone in a projection, in the order they happen. */
export function milestones(result: ProjectionResult): Milestone[] {
  const out: Milestone[] = [];
  for (const month of result.months) {
    for (const event of month.events) {
      const text = milestoneText(event, month.ageInMonths);
      if (text === null) continue;
      const kind = event.kind as MilestoneKind;
      out.push({
        kind,
        age: Math.floor(month.ageInMonths / 12),
        ageInMonths: month.ageInMonths,
        label: MILESTONE_LABEL[kind],
        text,
      });
    }
  }
  return out;
}
