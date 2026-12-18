// @vitest-environment jsdom
import { render, screen, userEvent } from '@/test/dom';
import { describe, expect, it, vi } from 'vitest';
import { RULE_SET_2026, RULE_SET_2027 } from '@/rules';
import { RulesVersionCard } from './RulesVersionCard';

describe('rules version card', () => {
  it('says so when the projection is on the latest rules, and lists no diff', () => {
    render(<RulesVersionCard pinned={RULE_SET_2027} onPin={() => {}} />);
    expect(screen.getByRole('combobox', { name: /Pinned to the CPF rules as at/ })).toHaveValue(
      RULE_SET_2027.id,
    );
    expect(screen.getByText('These are the latest rules this tool knows.')).toBeTruthy();
    expect(screen.queryByText('Not the latest rules')).toBeNull();
  });

  it('lists every changed parameter with its pinned value and a source, when pinned to an older set', () => {
    render(<RulesVersionCard pinned={RULE_SET_2026} onPin={() => {}} />);
    expect(screen.getByText('Not the latest rules')).toBeTruthy();
    // The contribution rates for older workers rose on 1 January 2027.
    expect(screen.getByRole('heading', { level: 4, name: /^Contribution rates/ })).toBeTruthy();
    expect(screen.getAllByText('Age above 55 to 60').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/^was /).length).toBeGreaterThan(0);
    // Every source link names the rules it cites.
    const sources = screen.getAllByRole('link', { name: /rules as at 1 January 2027/ });
    expect(sources.length).toBeGreaterThan(0);
  });

  it('pins the chosen set, and moves to the latest from the notice', async () => {
    const onPin = vi.fn();
    const user = userEvent.setup();
    render(<RulesVersionCard pinned={RULE_SET_2027} onPin={onPin} />);
    await user.selectOptions(screen.getByRole('combobox'), RULE_SET_2026.id);
    expect(onPin).toHaveBeenLastCalledWith(RULE_SET_2026.id);

    onPin.mockClear();
    render(<RulesVersionCard pinned={RULE_SET_2026} onPin={onPin} />);
    await user.click(screen.getByRole('button', { name: 'Use the rules as at 1 January 2027' }));
    expect(onPin).toHaveBeenLastCalledWith(RULE_SET_2027.id);
  });
});
