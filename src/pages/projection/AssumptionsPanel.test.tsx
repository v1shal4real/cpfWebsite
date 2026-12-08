// @vitest-environment jsdom
import { render, screen, userEvent } from '@/test/dom';
import { describe, expect, it } from 'vitest';
import { projectDraft } from '@/engine/project';
import { AssumptionsPanel } from './AssumptionsPanel';
import { DEFAULT_FORM, toDraft } from './form';

describe('rule tables disclosure', () => {
  it('opens and closes by pointer and by keyboard', async () => {
    const outcome = projectDraft(toDraft(DEFAULT_FORM, '2026-10'));
    if (!outcome.ok) throw new Error('should project');
    const user = userEvent.setup();
    render(<AssumptionsPanel result={outcome.result} />);
    const toggle = screen.getByRole('button', { name: /CPF rule tables/ });

    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await user.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Ordinary Wage ceiling')).toBeTruthy();

    toggle.focus();
    await user.keyboard('{Enter}');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });
});
