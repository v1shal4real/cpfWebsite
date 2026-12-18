import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { currentMonth } from '@/lib/clock';
import { ProjectionPage } from '@/pages/ProjectionPage';
import { decodeScenariosUrl } from '@/pages/projection/urlState';
import { ruleSetById } from '@/rules';
import { routeFor } from '@/routes';
import { pageTitle } from '@/shareMetadata';

/**
 * The design system preview, in development builds only. `import.meta.env.DEV`
 * is `false` in production, so the branch, the dynamic import and the page
 * itself are removed from the bundle.
 */
const DesignSystemPage = import.meta.env.DEV
  ? lazy(() => import('@/pages/DesignSystemPage').then((module) => ({ default: module.DesignSystemPage })))
  : null;

const ChangelogPage = lazy(() =>
  import('@/pages/ChangelogPage').then((module) => ({ default: module.ChangelogPage })),
);

function ProjectionApp() {
  const route = routeFor(window.location.pathname, import.meta.env.DEV);
  // A shared link carries its own state, start month and rule set; a bare URL
  // starts this month on the defaults. Read once, here: the clock is never
  // read in the engine.
  const link = useMemo(() => decodeScenariosUrl(window.location.search, { startMonth: currentMonth() }), []);
  // The page owns the pin; this copy keeps the header stamp and title in step when it changes.
  const [rulesAsAt, setRulesAsAt] = useState(link.state.rulesAsAt);
  const ruleSet = ruleSetById(rulesAsAt);

  // The served title carries the date as of the last build. A link has its
  // own start month and pinned rules, so match the stamp in the header.
  useEffect(() => {
    document.title = pageTitle(ruleSet, link.state.startMonth);
  }, [ruleSet, link.state.startMonth]);

  return (
    <AppShell
      ruleSet={route === 'projection' ? ruleSet : undefined}
      startMonth={route === 'projection' ? link.state.startMonth : undefined}
    >
      {route === 'design-system' && DesignSystemPage ? (
        <Suspense fallback={null}>
          <DesignSystemPage />
        </Suspense>
      ) : (
        <ProjectionPage
          startMonth={link.state.startMonth}
          initialScenarios={link.state.scenarios}
          rulesAsAt={link.state.rulesAsAt}
          onRulesAsAtChange={setRulesAsAt}
          linkNotices={link.notices}
        />
      )}
    </AppShell>
  );
}

export function App() {
  if (routeFor(window.location.pathname, import.meta.env.DEV) !== 'changelog') return <ProjectionApp />;
  return (
    <AppShell startMonth={currentMonth()}>
      <Suspense fallback={null}>
        <ChangelogPage />
      </Suspense>
    </AppShell>
  );
}
