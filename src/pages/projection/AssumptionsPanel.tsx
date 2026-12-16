import { useState } from 'react';
import { Callout, Card, CardBody, CardHeader, Disclosure, SourceLink } from '@/components/ui';
import type { ProjectionResult } from '@/engine/types';
import { CURRENT_RULE_SET, ruleSetById, type RuleSet } from '@/rules';
import { cn } from '@/lib/cn';
import { CHANGELOG_PATH } from '@/routes';
import {
  assumptionGroup,
  effectiveRange,
  layOutRows,
  ruleSetChanges,
  ruleSetGroups,
  type AssumptionGroup,
} from './assumptions';

/**
 * Every parameter the projection used, with its effective date and source.
 *
 * The assumptions are always visible: they are choices behind the figures, not
 * published rules. The rule tables are long, so they open on demand, under a
 * heading that names the rule sets inside. A projection that crosses a rule change
 * shows one section per rule set, oldest first: the first in full, and each
 * later one as only what it changes, so unchanged figures are not repeated.
 */
export function AssumptionsPanel({
  result,
  defaultRulesOpen = false,
}: {
  result: ProjectionResult;
  defaultRulesOpen?: boolean;
}) {
  const ruleSets: RuleSet[] = result.ruleSetIds.map((id) => ruleSetById(id) ?? CURRENT_RULE_SET);
  const latest = ruleSets.at(-1) ?? CURRENT_RULE_SET;
  const [open, setOpen] = useState(defaultRulesOpen);

  return (
    <Card>
      <CardHeader
        as="h3"
        title={<span id="assumptions-heading">Assumptions and sources</span>}
        description="What this projection assumes, and every CPF parameter it used with its effective date and source. Figures marked yours are your inputs."
      />
      <CardBody className="flex flex-col gap-6">
        {ruleSets.length > 1 ? (
          <Callout tone="info" title={`This projection uses ${ruleSets.length} rule sets`}>
            <p>
              CPF rules change during the projection. Each month uses the rules in force then:{' '}
              {ruleSets
                .map((rules) => `${rules.label} (${effectiveRange(rules).replace(/^From/, 'from')})`)
                .join(', then ')}
              .
            </p>
          </Callout>
        ) : null}

        <Group group={assumptionGroup(result.input, latest)} headingLevel={4} />

        <Disclosure
          title={
            <>
              CPF rule tables
              <span className="block text-[0.875rem] font-normal text-ink-muted">
                Rules as at {ruleSets.map((rules) => rules.label).join(' and ')}
              </span>
            </>
          }
          summary={open ? 'Hide' : 'Show'}
          open={open}
          onOpenChange={setOpen}
          className="border-t"
          contentClassName="flex flex-col gap-6 pl-0 text-ink"
        >
          {ruleSets.map((rules, index) => {
            const previous = ruleSets[index - 1];
            const groups = previous ? ruleSetChanges(previous, rules) : ruleSetGroups(rules);
            return (
              <section
                key={rules.id}
                aria-label={`CPF rules as at ${rules.label}`}
                className="flex flex-col gap-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-line pb-1">
                  <h4 className="text-[0.9375rem] font-semibold text-ink">CPF rules as at {rules.label}</h4>
                  <span className="text-[0.75rem] text-ink-subtle">{effectiveRange(rules)}</span>
                </div>
                {previous ? (
                  <p className="text-[0.875rem] text-ink-muted">
                    {groups.length
                      ? `Only what differs from the rules as at ${previous.label} is listed. Everything else stays the same.`
                      : `No figure differs from the rules as at ${previous.label}.`}
                  </p>
                ) : null}
                <div className="grid grid-cols-1 gap-x-8 gap-y-5 xl:grid-cols-2">
                  {groups.map((group) => (
                    <Group key={group.id} group={group} rulesLabel={rules.label} />
                  ))}
                </div>
              </section>
            );
          })}
        </Disclosure>
        {/* A new tab, like the source links: the visitor is mid-projection. */}
        <p className="text-[0.875rem]">
          <a
            href={CHANGELOG_PATH}
            target="_blank"
            rel="noopener"
            className="text-accent underline underline-offset-2"
          >
            Rules changelog: every rule change, with its date and source
            <span className="sr-only-abs"> (opens in a new tab)</span>
          </a>
        </p>
      </CardBody>
    </Card>
  );
}

/** One group of figures with their sources. Also used by the rules changelog. */
export function Group({
  group,
  headingLevel = 5,
  rulesLabel,
}: {
  group: AssumptionGroup;
  headingLevel?: 3 | 4 | 5;
  /** The rule set the group belongs to. Groups repeat across rule sets, so its source links say which. */
  rulesLabel?: string;
}) {
  const subject = (name: string) => (rulesLabel ? `${name}, rules as at ${rulesLabel}` : name);
  // The assumptions group sits straight under the card's h3; rule-set groups
  // sit under each rule set's h4, or its h2 in the changelog. Headings must
  // not skip a level.
  const Heading = `h${headingLevel}` as const;
  // A plain container, not a named region: with more than one rule set the
  // same group titles repeat, and repeated region names make the landmark
  // list ambiguous. The heading gives the structure.
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading className="text-[0.875rem] font-semibold text-ink">{group.title}</Heading>
        {group.sourceId ? (
          <SourceLink sourceId={group.sourceId} subject={subject(group.title)} variant="chip" />
        ) : null}
      </div>
      <dl className="flex flex-col">
        {layOutRows(group.rows).map((row) => (
          <div
            key={row.label}
            className={cn(
              'flex flex-col gap-0.5 border-b border-line py-1.5 last:border-0',
              !row.stacked && 'sm:flex-row sm:items-baseline sm:justify-between sm:gap-4',
            )}
          >
            <dt className="text-[0.875rem] text-ink-muted">{row.label}</dt>
            <dd
              className={cn(
                'flex flex-wrap items-baseline gap-2 text-[0.875rem] text-ink',
                !row.stacked && 'sm:justify-end sm:text-right',
              )}
            >
              <span data-numeric>{row.value}</span>
              {row.previous ? (
                <span className="text-[0.75rem] text-ink-subtle" data-numeric>
                  was {row.previous}
                </span>
              ) : null}
              {row.link ? (
                <span className="flex items-baseline gap-1.5">
                  {row.link.covers > 1 ? (
                    <span className="text-[0.75rem] text-ink-subtle">
                      Source for the last {row.link.covers} rows
                    </span>
                  ) : null}
                  <SourceLink
                    sourceId={row.link.sourceId}
                    subject={subject(row.link.subject)}
                    variant="chip"
                  />
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
