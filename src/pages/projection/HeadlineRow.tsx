import { memo } from 'react';
import { Money, SourceLink, StatTile } from '@/components/ui';
import { RulesStamp } from '@/components/layout/RulesStamp';
import type { ProjectionResult } from '@/engine/types';
import { formatMoney } from '@/lib/format';
import type { FigureBasis, RuleSet } from '@/rules';
import { SERIES } from '@/theme/series';
import { headlineFigures, retirementSumContext } from './headlineFigures';

/**
 * The headline row: the projected total, the Retirement Account at 55 against
 * the cohort's Full Retirement Sum, and accrued interest owed if the property
 * were sold.
 *
 * The lead is the total at the projection's end, which is what the page title
 * promises. The Retirement Account is shown as part of the age-55 total, and a
 * zero accrued interest is a sentence rather than a tile. Wording is neutral by
 * rule: the gap to the retirement sum is stated as
 * "above" or "below" with the amount, never as good, bad, short or on track:
 * the tool describes a projection and suggests no course of action.
 */

const BASIS_NOTE: Record<FigureBasis, string | null> = {
  published: null,
  assumed: 'This sum is not yet published; it is carried forward at the stated escalation assumption.',
  'before-published': 'This sum is the earliest one CPF Board publishes, applied to an earlier year.',
};

/** Memoised: its props only change when the projection does, not on every keystroke. */
export const HeadlineRow = memo(function HeadlineRow({
  result,
  ruleSet,
}: {
  result: ProjectionResult;
  ruleSet: RuleSet;
}) {
  const figures = headlineFigures(result);
  const { at55 } = figures;

  return (
    <section aria-labelledby="headline-heading" className="flex min-w-0 flex-col gap-3">
      <h2 id="headline-heading" className="sr-only-abs">
        Headline figures
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* The lead: the figure the page title promises. */}
        <StatTile
          size="lg"
          label={`Projected balances at ${figures.endAge}`}
          value={<Money value={figures.total} />}
          animationKey={figures.total}
          context="All accounts, including the Retirement Account"
          className="sm:col-span-2"
        />
        {at55 ? (
          <StatTile
            label="Retirement Account at 55"
            value={<Money value={at55.retirementAccount} />}
            animationKey={at55.retirementAccount}
            accent={SERIES.ra.color}
            className={figures.usedCpfForHousing ? undefined : 'sm:col-span-2'}
            context={
              <>
                Part of the {formatMoney(at55.total)} held across all accounts at 55.{' '}
                {retirementSumContext(at55.retirementAccount, at55.fullRetirementSum, at55.year)}
                {BASIS_NOTE[at55.basis] ? <> {BASIS_NOTE[at55.basis]}</> : null}
              </>
            }
            source={<SourceLink sourceId="fullRetirementSum" variant="chip" />}
          />
        ) : null}
        {figures.usedCpfForHousing ? (
          <StatTile
            label={`Accrued interest owed if sold at ${figures.endAge}`}
            value={<Money value={figures.accruedInterest} />}
            animationKey={figures.accruedInterest}
            accent={SERIES.accrued.color}
            context={`Refundable to CPF on sale: ${formatMoney(figures.refundable)}, the CPF used for the property plus this interest.`}
            source={<SourceLink sourceId="housingAccruedInterest" variant="chip" />}
          />
        ) : null}
      </div>
      {/* A zero is not a figure worth a tile: say it once, quietly. */}
      {figures.usedCpfForHousing ? null : (
        <p className="text-[0.8125rem] text-ink-muted">
          No CPF used for housing in this projection, so no accrued interest is owed on a sale.
        </p>
      )}
      {/* One stamp for the row, not one per tile. */}
      <RulesStamp compact ruleSet={ruleSet} from={result.input.startMonth} />
    </section>
  );
});
