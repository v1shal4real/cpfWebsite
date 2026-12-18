import { useMemo } from 'react';
import { Button, Callout, Card, CardBody, CardHeader, Field, Select, SourceLink } from '@/components/ui';
import { CURRENT_RULE_SET, RULE_SETS, type RuleSet } from '@/rules';
import { CHANGELOG_PATH } from '@/routes';
import { changedFigureCount, ruleSetDiff } from '../changelog/changelog';
import { Group } from './AssumptionsPanel';

export const RULES_VERSION_ID = 'rules-version';

/**
 * Which rule set the projection is pinned to, and what differs from the latest.
 *
 * A projection is pinned to the newest set known when it was made, and the
 * link keeps that pin, so it renders the same figures whenever it is opened.
 * Here the visitor can see the pin, choose another set, and read every
 * parameter that differs between their set and the latest, each with its
 * source, before deciding whether to move to the latest.
 */
export function RulesVersionCard({
  pinned,
  onPin,
  sets = RULE_SETS,
  latest = CURRENT_RULE_SET,
}: {
  pinned: RuleSet;
  onPin: (id: string) => void;
  sets?: readonly RuleSet[];
  latest?: RuleSet;
}) {
  const diff = useMemo(() => (pinned === latest ? null : ruleSetDiff(pinned, latest)), [pinned, latest]);
  const options = [...sets]
    .reverse()
    .map((set) => ({ value: set.id, label: set === latest ? `${set.label} (latest)` : set.label }));

  return (
    <Card id={RULES_VERSION_ID} className="scroll-mt-24">
      <CardHeader
        as="h3"
        title="Rules version"
        description="The projection is pinned to one set of CPF rules, and a copied link keeps it, so the link shows the same figures whenever it is opened."
      />
      <CardBody className="flex flex-col gap-5">
        <Field
          label="Pinned to the CPF rules as at"
          hint="A set includes every rule change it knew of. Choosing an older set leaves out the changes published after it."
        >
          <Select options={options} value={pinned.id} onChange={(event) => onPin(event.target.value)} />
        </Field>

        {diff ? (
          <>
            <Callout tone="info" title="Not the latest rules">
              <p>
                The rules as at {latest.label} differ from this projection’s in{' '}
                {countWords(changedFigureCount(diff))}. Each figure below shows the latest value; “was” is the
                value this projection uses.
              </p>
              <Button variant="secondary" size="sm" className="mt-2" onClick={() => onPin(latest.id)}>
                Use the rules as at {latest.label}
              </Button>
            </Callout>
            {diff.groups.map((group) => (
              <Group key={group.id} group={group} headingLevel={4} rulesLabel={latest.label} />
            ))}
            {diff.reconfirmed.map(({ title, sourceId }) => (
              <div key={title} className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[0.875rem] font-semibold text-ink">{title}</h4>
                <span className="flex items-center gap-2 text-[0.875rem] text-ink-muted">
                  Unchanged, on a newer page
                  <SourceLink
                    sourceId={sourceId}
                    subject={`${title}, rules as at ${latest.label}`}
                    variant="chip"
                  />
                </span>
              </div>
            ))}
          </>
        ) : (
          <p className="text-[0.875rem] text-ink-muted">These are the latest rules this tool knows.</p>
        )}

        <p className="text-[0.875rem]">
          <a href={CHANGELOG_PATH} className="text-accent underline underline-offset-2">
            Every rule change, by date
          </a>
        </p>
      </CardBody>
    </Card>
  );
}

const countWords = (count: number) => (count === 1 ? 'one figure' : `${count} figures`);
