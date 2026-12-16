import type { MonthStamp } from './engine/types';
import { CURRENT_RULE_SET, ruleSetsFrom, type RuleSet } from './rules';

/**
 * The page title and link-preview text, with the rules date in them.
 *
 * Messaging apps and forums read the HTML as served and run no script, so
 * `vite.config.ts` writes the date into `index.html` at build time, worded as
 * the header's `RulesStamp` words it. In the browser, `App` then sets the tab
 * title from the link's own start month and pinned rule set.
 *
 * Only the rules date ever goes in. A link's query string holds a salary and
 * balances, and none of it may reach a title or a preview.
 *
 * Imports are relative because the Vite config loads this file too, before
 * the `@/` alias exists.
 */

/** Where `index.html` wants the rules date. */
export const RULES_PLACEHOLDER = '{{rules-as-at}}';

/** "1 January 2026, with changes from 1 January 2027". */
export function rulesAsAtText(ruleSet: RuleSet, from: MonthStamp): string {
  const { inForce, scheduled } = ruleSetsFrom(ruleSet, `${from}-01`);
  const changes = scheduled.map((set) => set.label).join(' and ');
  return changes ? `${inForce.label}, with changes from ${changes}` : inForce.label;
}

/** The tab title for a projection. `index.html` carries the same wording. */
export function pageTitle(ruleSet: RuleSet | undefined, from: MonthStamp): string {
  return `CPF Projection Tool, rules as at ${rulesAsAtText(ruleSet ?? CURRENT_RULE_SET, from)}`;
}

/** Fills the rules date into the served HTML, for a site built in month `builtIn`. */
export function fillRulesDate(html: string, builtIn: MonthStamp): string {
  return html.replaceAll(RULES_PLACEHOLDER, rulesAsAtText(CURRENT_RULE_SET, builtIn));
}
