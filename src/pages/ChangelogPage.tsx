import { useEffect } from 'react';
import { Container } from '@/components/layout/AppShell';
import { Card, CardBody, CardHeader, SourceLink } from '@/components/ui';
import { rulesChangelog, type ChangelogEntry } from './changelog/changelog';
import { Group } from './projection/AssumptionsPanel';
import { effectiveRange } from './projection/assumptions';

/**
 * The rules changelog: what changed in the CPF rules, when, and where each
 * figure was published. Newest first, one card per rule set.
 *
 * Its own page, so a rule change can be linked to without a projection.
 */
export function ChangelogPage({ entries = rulesChangelog() }: { entries?: readonly ChangelogEntry[] }) {
  useEffect(() => {
    document.title = 'CPF rules changelog';
  }, []);

  return (
    <Container size="narrow" className="flex flex-col gap-6 py-6 sm:py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-[1.625rem] leading-tight text-ink sm:text-[2rem]">CPF rules changelog</h1>
        <p className="text-[0.9375rem] text-ink-muted">
          Every figure that changed between the sets of CPF rules this tool uses, with the date it applies
          from and the page it was published on.
        </p>
        <p className="text-[0.875rem]">
          <a href="/" className="text-accent underline underline-offset-2">
            Open the projection
          </a>
        </p>
      </header>
      {entries.map((entry) => (
        <Entry key={entry.rules.id} entry={entry} />
      ))}
    </Container>
  );
}

function Entry({ entry: { rules, previous, groups, reconfirmed } }: { entry: ChangelogEntry }) {
  return (
    <Card id={rules.id} className="scroll-mt-24">
      <CardHeader
        as="h2"
        title={<time dateTime={rules.effectiveFrom}>{rules.label}</time>}
        description={
          previous
            ? `In force ${effectiveRange(rules).replace(/^From/, 'from')}. Compared with the rules as at ${previous.label}.`
            : `In force ${effectiveRange(rules).replace(/^From/, 'from')}. The first set recorded here, so there is nothing earlier to compare it with.`
        }
      />
      {previous ? (
        <CardBody className="flex flex-col gap-5">
          {groups.length ? null : <p className="text-[0.875rem] text-ink-muted">No figure changed.</p>}
          {groups.map((group) => (
            <Group key={group.id} group={group} headingLevel={3} rulesLabel={rules.label} />
          ))}
          {reconfirmed.map(({ title, sourceId }) => (
            <div key={title} className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[0.875rem] font-semibold text-ink">{title}</h3>
                <SourceLink
                  sourceId={sourceId}
                  subject={`${title}, rules as at ${rules.label}`}
                  variant="chip"
                />
              </div>
              <p className="text-[0.875rem] text-ink-muted">
                No figure changed. The same figures are stated on a newer page.
              </p>
            </div>
          ))}
        </CardBody>
      ) : null}
    </Card>
  );
}
