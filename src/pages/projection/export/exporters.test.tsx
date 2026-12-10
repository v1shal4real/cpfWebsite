// @vitest-environment jsdom
import '@/test/dom';
import { act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { projectDraft } from '@/engine/project';
import { CURRENT_RULE_SET } from '@/rules';
import { DEFAULT_FORM, toDraft } from '../form';
import { ExportDocument } from './document';
import { exportPdf, PRINT_ROOT_ID } from './exporters';

const outcome = projectDraft(toDraft(DEFAULT_FORM, '2026-10'));
if (!outcome.ok) throw new Error('should project');
const doc = ExportDocument.build({
  result: outcome.result,
  ruleSet: CURRENT_RULE_SET,
  exportedOn: '2026-12-10',
});

describe('exportPdf', () => {
  afterEach(() => vi.restoreAllMocks());

  it('prints the sheet alone, then puts the page back', () => {
    document.title = 'CPF Projection Tool';
    const print = vi.fn(() => {
      // What the print window sees.
      expect(document.getElementById(PRINT_ROOT_ID)?.textContent).toContain(doc.rulesStamp);
      expect(document.documentElement.hasAttribute('data-printing')).toBe(true);
      expect(document.title).toBe('cpf-projection-2026-12-10');
    });
    window.print = print;

    act(() => exportPdf(doc));
    expect(print).toHaveBeenCalledOnce();

    act(() => void window.dispatchEvent(new Event('afterprint')));
    expect(document.getElementById(PRINT_ROOT_ID)).toBeNull();
    expect(document.documentElement.hasAttribute('data-printing')).toBe(false);
    expect(document.title).toBe('CPF Projection Tool');
  });
});
