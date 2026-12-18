import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Button, Callout, Card, CardBody, CardHeader, CopyLinkButton } from '@/components/ui';
import { Container } from '@/components/layout/AppShell';
import { projectDraft } from '@/engine/project';
import type { MonthStamp, ProjectionResult } from '@/engine/types';
import { INPUT_LIMITS, type FieldError } from '@/engine/validate';
import { cn } from '@/lib/cn';
import { formatMonth } from '@/lib/format';
import { CURRENT_RULE_SET, ruleSetById, type RuleSet } from '@/rules';
import { AssumptionsPanel } from './projection/AssumptionsPanel';
import { BalanceChart } from './projection/BalanceChart';
import { ComparisonView } from './projection/ComparisonView';
import { HeadlineRow } from './projection/HeadlineRow';
import { InputPanel } from './projection/InputPanel';
import { INPUTS_ID, JumpToInputs } from './projection/JumpToInputs';
import { CpfLifeCard } from './projection/CpfLifeCard';
import { ExportPanel } from './projection/ExportPanel';
import { RULES_VERSION_ID, RulesVersionCard } from './projection/RulesVersionCard';
import { SaleSummary } from './projection/SaleSummary';
import { Timeline } from './projection/Timeline';
import { usePinWhenFits } from './projection/usePinWhenFits';
import {
  DEFAULT_FORM,
  errorsByField,
  toDraft,
  type FormErrors,
  type FormField,
  type FormValues,
} from './projection/form';
import { encodeScenariosUrl } from './projection/urlState';
import { ScenarioBar } from './projection/ScenarioBar';
import {
  activeForm,
  changedFields,
  singleScenario,
  updateActive,
  type Scenarios,
} from './projection/scenarios';

/**
 * The projection page: the product's landing view.
 *
 * Layout, and why. Three regions, in this DOM order, which is also the order
 * at 360px and the order a screen reader and the keyboard follow:
 *
 *   1. Headline: the answer, first. The spec's thirty-second criterion is met
 *      by a projection already on screen above the fold, not by a form.
 *   2. Inputs: what produced the answer, directly beneath it, so the figures
 *      and the assumptions behind them are never more than a scroll apart.
 *   3. Results: the chart, timeline and assumptions panel, which need width
 *      and reward it.
 *
 * From the `lg` breakpoint the inputs move to a left column beside the
 * results. It stays pinned there only while the whole panel fits the window,
 * and otherwise scrolls with the page: never a scroll inside the page's scroll.
 * Grid areas move them; the DOM order does not change, so the reading
 * and focus order stay the same at every width.
 *
 * The page owns the form values. The input panel edits them, and the
 * projection recomputes on every change. The headline, chart, timeline and
 * assumptions panel are each a slot their own ticket fills; the headline
 * tiles here are a first cut.
 */

export interface ProjectionPageProps {
  /** The month the projection starts from, supplied by the app so the engine never reads the clock. */
  startMonth: MonthStamp;
  /** The values the panel opens with: the stated defaults unless a test or a shared link says otherwise. */
  initialForm?: FormValues;
  /** Both scenarios, when a shared link carries a B. Takes precedence over `initialForm`. */
  initialScenarios?: Scenarios;
  /** The rule set id the projection opens pinned to; a shared link carries its own. */
  rulesAsAt?: string;
  /** Called when the visitor pins another rule set, so the header stamp can follow. */
  onRulesAsAtChange?: (id: string) => void;
  /** What a shared link carried that could not be used, one sentence each. */
  linkNotices?: readonly string[];
}

export function ProjectionPage({
  startMonth,
  initialForm = DEFAULT_FORM,
  initialScenarios,
  rulesAsAt: initialRulesAsAt = CURRENT_RULE_SET.id,
  onRulesAsAtChange,
  linkNotices = [],
}: ProjectionPageProps) {
  // The pin is the page's, like the inputs: written to the URL with them, so
  // a copied link keeps it.
  const [rulesAsAt, setRulesAsAt] = useState(initialRulesAsAt);
  const pin = useCallback(
    (id: string) => {
      if (!ruleSetById(id)) return;
      setRulesAsAt(id);
      onRulesAsAtChange?.(id);
    },
    [onRulesAsAtChange],
  );
  const [scenarios, setScenarios] = useState<Scenarios>(initialScenarios ?? singleScenario(initialForm));
  // The inputs render from `scenarios`, at full priority, so a keystroke shows
  // at once. The projection and every result render from `deferred`, which
  // React updates at lower priority and abandons if another key arrives
  // first. On a slow phone the results redraw took 50-100ms per keystroke;
  // typing no longer waits for it (KAN-52).
  const deferred = useDeferredValue(scenarios);
  const form = activeForm(scenarios);
  const projectedForm = activeForm(deferred);
  const changed = useMemo(
    () => (scenarios.active === 'b' && scenarios.b ? changedFields(scenarios.a, scenarios.b) : undefined),
    [scenarios],
  );
  const ruleSet = ruleSetById(rulesAsAt) ?? CURRENT_RULE_SET;
  const draft = useMemo(
    () => ({ ...toDraft(projectedForm, startMonth), rulesAsAt }),
    [projectedForm, startMonth, rulesAsAt],
  );

  // The URL is the projection's only memory: every change is written to it,
  // replacing the history entry so Back leaves the page rather than stepping
  // through keystrokes. No storage, no cookie, no server call.
  useEffect(() => {
    const query = encodeScenariosUrl({ scenarios, startMonth, rulesAsAt });
    const { pathname, hash } = window.location;
    window.history.replaceState(window.history.state, '', `${pathname}${query}${hash}`);
  }, [scenarios, startMonth, rulesAsAt]);
  // The engine is pure and well inside its 50ms budget, so the page simply
  // recomputes on every change.
  const outcome = useMemo(() => projectDraft(draft), [draft]);
  const errors = useMemo(() => (outcome.ok ? {} : errorsByField(outcome.errors)), [outcome]);

  // While the inputs cannot be projected, for instance halfway through typing
  // a number, the last projection that could stays on screen, marked as such,
  // rather than the figures vanishing under the visitor's cursor.
  // Kept in state, not a ref: React's documented pattern for remembering a
  // value from an earlier render. Setting it during render is safe because
  // the guard stops once it matches, and React re-renders before painting.
  const [lastResult, setLastResult] = useState<ProjectionResult | null>(null);
  if (outcome.ok && lastResult !== outcome.result) setLastResult(outcome.result);
  const shown = outcome.ok ? outcome.result : lastResult;

  // With a scenario B, the one not being edited is projected too, for the
  // side-by-side view. Its inputs were valid when last edited or decoded.
  // Keyed on that scenario's own inputs, not on both: typing in one scenario
  // must not re-run the engine for the other, which has not changed. On a
  // slow phone that second run is what pushed a keystroke towards 200ms.
  const otherForm = deferred.b ? (deferred.active === 'a' ? deferred.b : deferred.a) : null;
  const other = useMemo(() => {
    if (!otherForm) return null;
    const result = projectDraft({ ...toDraft(otherForm, startMonth), rulesAsAt });
    return result.ok ? result.result : null;
  }, [otherForm, startMonth, rulesAsAt]);
  const comparison = useMemo(
    () =>
      deferred.b && shown
        ? deferred.active === 'a'
          ? { resultA: shown, resultB: other }
          : other
            ? { resultA: other, resultB: shown }
            : null
        : null,
    [deferred.b, deferred.active, shown, other],
  );
  const compare = useMemo(
    () => (comparison?.resultB ? { resultA: comparison.resultA, resultB: comparison.resultB } : undefined),
    [comparison],
  );

  const onChange = (patch: Partial<FormValues>) => setScenarios((previous) => updateActive(previous, patch));

  return (
    <Container className="flex flex-col gap-4 py-4 sm:gap-8 sm:py-10">
      <header className="flex max-w-3xl flex-col gap-2">
        <h1 className="text-[1.625rem] leading-tight text-ink sm:text-[2rem]">
          Your CPF balances, projected to {shown ? shown.input.endAge : INPUT_LIMITS.projectionEndAge}
        </h1>
        <p className="text-[0.875rem] text-ink-muted sm:text-[0.9375rem]">
          An illustrative calculation from published CPF Board parameters and your inputs. It is a projection,
          not advice.
        </p>
        {/* One row, so the headline figure starts higher on a phone. */}
        <div className="flex flex-wrap items-start gap-x-4 gap-y-1 sm:mt-1">
          <CopyLinkButton label="Copy link to this projection" />
          {/* Above the headline tiles: below them, the inputs are already next on screen. */}
          <JumpToInputs />
        </div>
      </header>

      <div
        className={cn(
          'grid grid-cols-1 gap-6',
          // The first row fits the headline; the results take the rest, so a
          // tall inputs column spanning both rows cannot stretch the first.
          'lg:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-8',
          "lg:[grid-template-areas:'inputs_headline'_'inputs_results']",
        )}
      >
        <div className="flex min-w-0 flex-col gap-4 lg:[grid-area:headline]">
          <LinkNotice notices={linkNotices} />
          {ruleSet === CURRENT_RULE_SET ? null : <PinnedRulesNotice pinned={ruleSet} />}
          {outcome.ok ? null : <StaleNotice errors={outcome.errors} hasEarlierResult={shown !== null} />}
          {comparison ? (
            <ComparisonView {...comparison} active={deferred.active} />
          ) : shown ? (
            <HeadlineRow result={shown} />
          ) : null}
        </div>
        <InputsRegion
          form={form}
          onChange={onChange}
          errors={errors}
          startMonth={startMonth}
          ruleSet={ruleSet}
          scenarios={scenarios}
          onScenariosChange={setScenarios}
          changed={changed}
        />
        {shown ? (
          <ResultsRegion
            result={shown}
            ruleSet={ruleSet}
            onPin={pin}
            compare={compare}
            scenarioLabel={deferred.b ? `Scenario ${deferred.active.toUpperCase()}` : undefined}
          />
        ) : null}
      </div>
    </Container>
  );
}

/**
 * Shown when a shared link carried values that could not be used, so the
 * visitor knows the figures are not exactly the ones that were shared.
 * Dismissible: once read, it has done its job.
 */
function LinkNotice({ notices }: { notices: readonly string[] }) {
  const [dismissed, setDismissed] = useState(false);
  if (notices.length === 0 || dismissed) return null;
  return (
    <Callout tone="info" title="Parts of this link could not be used">
      <ul className="list-disc pl-5">
        {notices.map((notice) => (
          <li key={notice}>{notice}</li>
        ))}
      </ul>
      <Button variant="link" size="sm" className="mt-1" onClick={() => setDismissed(true)}>
        Dismiss
      </Button>
    </Callout>
  );
}

/**
 * Shown while the projection is pinned to a rule set older than the latest,
 * usually because the link was made before newer rules were added. Points to
 * the rules version card, which lists what differs.
 */
function PinnedRulesNotice({ pinned }: { pinned: RuleSet }) {
  return (
    <Callout tone="info" title={`Pinned to the CPF rules as at ${pinned.label}`}>
      <p>
        Newer rules, as at {CURRENT_RULE_SET.label}, are available.{' '}
        <a href={`#${RULES_VERSION_ID}`}>See what differs, with sources</a>.
      </p>
    </Callout>
  );
}

/**
 * Shown while the inputs cannot be projected: says which figures are on
 * screen, and lists every problem in one place, including any beside a field
 * the visitor has not reached yet.
 */
function StaleNotice({
  errors,
  hasEarlierResult,
}: {
  errors: readonly FieldError[];
  hasEarlierResult: boolean;
}) {
  return (
    <Callout
      tone="caution"
      title={
        hasEarlierResult
          ? 'Showing your last complete projection'
          : 'This projection cannot be calculated yet'
      }
    >
      <p>
        {hasEarlierResult
          ? 'The figures below are from your last complete set of inputs. They will update once these are resolved:'
          : 'Resolve these to see a projection:'}
      </p>
      <ul className="mt-1 list-disc pl-5">
        {errors.map((error) => (
          <li key={error.field}>{error.message}</li>
        ))}
      </ul>
    </Callout>
  );
}

function InputsRegion({
  form,
  onChange,
  errors,
  startMonth,
  ruleSet,
  scenarios,
  onScenariosChange,
  changed,
}: {
  form: FormValues;
  onChange: (patch: Partial<FormValues>) => void;
  errors: FormErrors;
  startMonth: MonthStamp;
  ruleSet: RuleSet;
  scenarios: Scenarios;
  onScenariosChange: (next: Scenarios) => void;
  changed: ReadonlySet<FormField> | undefined;
}) {
  const { ref, pinned } = usePinWhenFits<HTMLElement>();
  return (
    <aside
      ref={ref}
      id={INPUTS_ID}
      // Focusable only by script, for the jump link above it on narrow screens.
      tabIndex={-1}
      aria-labelledby="inputs-heading"
      className={cn(
        'min-w-0 scroll-mt-24 lg:self-start lg:[grid-area:inputs]',
        pinned && 'lg:sticky lg:top-20',
      )}
    >
      <Card>
        <CardHeader
          as="h2"
          title={<span id="inputs-heading">Your inputs</span>}
          description={`Every figure follows from these. The projection starts in ${formatMonth(startMonth)}.`}
        />
        <CardBody className="flex flex-col gap-5">
          <ScenarioBar scenarios={scenarios} onChange={onScenariosChange} changedCount={changed?.size ?? 0} />
          <InputPanel values={form} onChange={onChange} errors={errors} rules={ruleSet} changed={changed} />
        </CardBody>
      </Card>
    </aside>
  );
}

const ResultsRegion = memo(function ResultsRegion({
  result,
  scenarioLabel,
  ruleSet,
  onPin,
  compare,
}: {
  result: ProjectionResult;
  ruleSet: RuleSet;
  onPin: (id: string) => void;
  scenarioLabel?: string | undefined;
  compare?: { resultA: ProjectionResult; resultB: ProjectionResult } | undefined;
}) {
  const { startAge, endAge } = result.input;
  const fallback = (startAge <= 55 && 55 <= endAge ? 55 : endAge) * 12;
  const [scrubbed, setScrubbed] = useState(fallback);
  // Inputs can move the ends; keep the scrubbed age inside them.
  const ageInMonths = Math.min(endAge * 12, Math.max(startAge * 12, scrubbed));

  return (
    <section aria-labelledby="results-heading" className="flex min-w-0 flex-col gap-6 lg:[grid-area:results]">
      <h2
        id="results-heading"
        className={scenarioLabel ? 'text-[0.9375rem] font-semibold text-ink' : 'sr-only-abs'}
      >
        {scenarioLabel ? `Detail for ${scenarioLabel}, the scenario being edited` : 'Projection detail'}
      </h2>
      <BalanceChart
        result={result}
        compare={compare}
        cursorAgeInMonths={ageInMonths}
        onHoverAge={(age) => setScrubbed(age * 12)}
      />
      <SaleSummary result={result} />
      <CpfLifeCard result={result} />
      <Timeline result={result} ageInMonths={ageInMonths} onAgeChange={setScrubbed} />
      <AssumptionsPanel result={result} />
      <RulesVersionCard pinned={ruleSet} onPin={onPin} />
      <ExportPanel result={result} ruleSet={ruleSet} scenarioLabel={scenarioLabel} />
    </section>
  );
});
