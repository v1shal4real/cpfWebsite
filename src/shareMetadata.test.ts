import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RULE_SET_2026, RULE_SET_2027 } from '@/rules';
import { fillRulesDate, pageTitle, RULES_PLACEHOLDER } from './shareMetadata';

const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

/** The title and every description or preview text a crawler reads. */
function metadata(html: string): Record<string, string> {
  const found: Record<string, string> = { title: html.match(/<title>([^<]+)<\/title>/)![1]! };
  for (const [, name, content] of html.matchAll(/<meta\s+(?:name|property)="([^"]+)"\s+content="([^"]+)"/g)) {
    found[name!] = content!;
  }
  return found;
}

describe('link preview', () => {
  it('states the rules date in every title and description', () => {
    const html = fillRulesDate(source, '2026-12');
    expect(html).not.toContain(RULES_PLACEHOLDER);
    const meta = metadata(html);
    for (const name of ['title', 'description', 'og:title', 'og:description']) {
      expect(meta[name], name).toContain('ules as at 1 January 2026, with changes from 1 January 2027');
    }
  });

  it('names only the rules in force once a scheduled change has taken effect', () => {
    expect(metadata(fillRulesDate(source, '2027-01'))['og:title']).toBe(
      'CPF Projection Tool, rules as at 1 January 2027',
    );
  });

  it('is served with the same title the app then sets', () => {
    expect(metadata(fillRulesDate(source, '2026-12')).title).toBe(pageTitle(undefined, '2026-12'));
  });

  it('names no address, so a preview cannot replace a shared link with one that drops its state', () => {
    expect(source).not.toMatch(/property="og:url"|rel="canonical"/);
  });
});

describe('pageTitle', () => {
  it('follows the rule set a link is pinned to', () => {
    expect(pageTitle(RULE_SET_2026, '2026-12')).toBe('CPF Projection Tool, rules as at 1 January 2026');
    expect(pageTitle(RULE_SET_2027, '2027-03')).toBe('CPF Projection Tool, rules as at 1 January 2027');
  });
});
