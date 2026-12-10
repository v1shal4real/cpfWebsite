import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RulesStamp } from '@/components/layout/RulesStamp';
import { projectDraft } from '@/engine/project';
import { CURRENT_RULE_SET } from '@/rules';
import { ADVICE, PRODUCTS } from '@/test/framingRules';
import { assumptionGroup } from '../assumptions';
import { DEFAULT_FORM, toDraft, type FormValues } from '../form';
import { ExportDocument, ExportIncompleteError } from './document';
import { ExportSheet } from './ExportSheet';

const HDB: FormValues = {
  ...DEFAULT_FORM,
  housingPlan: 'hdb-loan',
  propertyPrice: 500_000,
  purchaseAge: 32,
  downpayment: 125_000,
  ordinaryAccountSharePercent: 75,
  loanTenureYears: 25,
};

const project = (form: FormValues) => {
  const outcome = projectDraft(toDraft(form, '2026-10'));
  if (!outcome.ok) throw new Error('should project');
  return outcome.result;
};

const build = (form: FormValues = DEFAULT_FORM) =>
  ExportDocument.build({ result: project(form), ruleSet: CURRENT_RULE_SET, exportedOn: '2026-12-10' });

const text = (html: string) =>
  html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

describe('ExportDocument', () => {
  it('carries every assumption and the same rules date as the page', () => {
    const doc = build();
    const expected = assumptionGroup(project(DEFAULT_FORM).input, CURRENT_RULE_SET).rows;
    expect(doc.assumptions).toEqual(expected.map(({ label, value }) => ({ label, value })));
    const onPage = renderToString(<RulesStamp compact ruleSet={CURRENT_RULE_SET} from="2026-10" />)
      .replace(/<!-- -->/g, '')
      .replace(/<[^>]+>/g, '');
    expect(onPage).toContain(doc.rulesStamp);
  });

  it('cannot be built without a rules date', () => {
    expect(() =>
      ExportDocument.build({
        result: project(DEFAULT_FORM),
        ruleSet: { ...CURRENT_RULE_SET, label: '' },
        exportedOn: '2026-12-10',
      }),
    ).toThrow(ExportIncompleteError);
  });

  it('lists the property and cites housing sources only when there is one', () => {
    const without = build();
    const withHome = build(HDB);
    expect(without.inputs).toContainEqual({ label: 'Property', value: 'None' });
    expect(withHome.inputs).toContainEqual({ label: 'Property', value: '$500,000, bought at 32' });
    const publishers = (doc: ExportDocument) => doc.sources.map((s) => s.publisher);
    expect(publishers(without)).not.toContain('HDB');
    expect(publishers(withHome)).toContain('HDB');
  });

  it('says a zero accrued interest quietly, and shows a real one as a figure', () => {
    expect(build().figures).toHaveLength(2);
    expect(build().quietNote).toMatch(/no accrued interest/);
    expect(build(HDB).figures).toHaveLength(3);
    expect(build(HDB).quietNote).toBeUndefined();
  });
});

describe.each([
  ['without a property', DEFAULT_FORM],
  ['with an HDB loan', HDB],
])('the export sheet %s', (_, form) => {
  const doc = build(form);
  const out = text(renderToString(<ExportSheet document={doc} />));

  it('prints the rules date and the assumptions', () => {
    expect(out).toContain(doc.rulesStamp);
    for (const row of doc.assumptions) expect(out).toContain(row.value);
    expect(out).toContain('projection, not advice');
    expect(out).toContain('Exported 10 December 2026');
  });

  it('gives no advice and names no product', () => {
    // Source titles are CPF Board's own page names, so the list is left out.
    const wording = out.split(' Sources ')[0]!.replace(/not advice|suggests no course of action/gi, ' ');
    expect(wording.match(ADVICE)?.[0] ?? null).toBeNull();
    expect(wording).not.toMatch(PRODUCTS);
  });
});
