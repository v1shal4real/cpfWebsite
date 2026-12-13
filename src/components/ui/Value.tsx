import NumberFlow, { type Format } from '@number-flow/react';
import { cn } from '@/lib/cn';
import { formatMoney, formatMoneyCompact } from '@/lib/format';

/**
 * Inline figure renderers.
 *
 * Every rendered number in the tool goes through one of these, which is what
 * makes two guarantees enforceable in one place: figures always use tabular
 * numerals, and an abbreviated figure always carries its full value for
 * assistive tech.
 *
 * Whole and exact figures render through NumberFlow, so when an edit or a
 * scrub changes a figure its digits roll from the old value to the new one
 * instead of swapping. The eye can see which way a figure moved and roughly
 * by how much, which is the point of motion here. NumberFlow skips the
 * animation under `prefers-reduced-motion` and exposes the formatted value to
 * assistive tech itself. Compact figures keep the tool's own `$450k` style,
 * which Intl cannot produce, so they stay static.
 */

const SG = 'en-SG';

const MONEY_WHOLE: Format = {
  style: 'currency',
  currency: 'SGD',
  currencyDisplay: 'narrowSymbol',
  maximumFractionDigits: 0,
};

const MONEY_EXACT: Format = { ...MONEY_WHOLE, minimumFractionDigits: 2, maximumFractionDigits: 2 };

type MoneyFormat = 'whole' | 'exact' | 'compact';

export function Money({
  value,
  format = 'whole',
  className,
}: {
  value: number;
  format?: MoneyFormat;
  className?: string;
}) {
  if (format === 'compact') {
    return (
      <span
        data-numeric
        className={cn('tabular-nums', className)}
        // Compact figures are spoken in full.
        aria-label={formatMoney(value)}
      >
        {formatMoneyCompact(value)}
      </span>
    );
  }

  return (
    <span data-numeric className={cn('tabular-nums', className)}>
      <NumberFlow value={value} locales={SG} format={format === 'exact' ? MONEY_EXACT : MONEY_WHOLE} />
    </span>
  );
}

/**
 * A difference between two figures.
 *
 * Neutral by default. Whether a delta is good or bad is a judgement, and the
 * framing constraint rules out the tool making it for the user: more OA
 * retained is not "better" if it means a smaller flat. A sign and a word do
 * the work; colour is opt-in for the narrow cases where direction is
 * unambiguous, such as accrued interest owed.
 */
const MONEY_DELTA: Format = { ...MONEY_WHOLE, signDisplay: 'exceptZero' };

export function MoneyDelta({
  value,
  tone = 'neutral',
  className,
}: {
  value: number;
  tone?: 'neutral' | 'directional';
  className?: string;
}) {
  const direction = value > 0 ? 'higher' : value < 0 ? 'lower' : 'no change';
  return (
    <span
      data-numeric
      role="img"
      className={cn(
        'tabular-nums',
        tone === 'directional' && value > 0 && 'text-good-ink',
        tone === 'directional' && value < 0 && 'text-critical-ink',
        className,
      )}
      aria-label={value === 0 ? 'No change' : `${formatMoney(Math.abs(value))} ${direction}`}
    >
      <NumberFlow value={value} locales={SG} format={MONEY_DELTA} aria-hidden="true" />
    </span>
  );
}

export function Percent({
  value,
  digits = 2,
  className,
}: {
  /** A fraction, e.g. 0.6217. */
  value: number;
  digits?: number;
  className?: string;
}) {
  return (
    <span data-numeric className={cn('tabular-nums', className)}>
      <NumberFlow
        value={value}
        locales={SG}
        format={{ style: 'percent', minimumFractionDigits: 0, maximumFractionDigits: digits }}
      />
    </span>
  );
}
