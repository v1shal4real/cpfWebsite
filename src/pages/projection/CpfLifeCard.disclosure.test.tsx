// @vitest-environment jsdom
import { render, screen, userEvent } from '@/test/dom';
import { describe, expect, it } from 'vitest';
import { projectDraft } from '@/engine/project';
import { CpfLifeCard } from './CpfLifeCard';
import { DEFAULT_FORM, toDraft } from './form';

describe('CPF LIFE "How this is worked out"', () => {
  it('opens the derivation on demand, still presenting no plan as the better one', async () => {
    const outcome = projectDraft(toDraft(DEFAULT_FORM, '2026-10'));
    if (!outcome.ok) throw new Error('should project');
    const user = userEvent.setup();
    const { container } = render(<CpfLifeCard result={outcome.result} />);

    expect(container.textContent).toContain('male member');
    expect(container.textContent).not.toContain('payout per dollar of premium');
    await user.click(screen.getByRole('button', { name: 'How this is worked out' }));
    expect(container.textContent).toContain('payout per dollar of premium');
    expect(container.textContent).not.toMatch(/\b(better|best|recommend\w*|should|worse|ideal)\b/i);
  });
});
