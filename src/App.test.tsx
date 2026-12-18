// @vitest-environment jsdom
import { render, screen, userEvent } from '@/test/dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { App } from './App';

afterEach(() => window.history.replaceState(null, '', '/'));

describe('tab title', () => {
  it('states the rules a shared link is pinned to, and none of its inputs', () => {
    window.history.replaceState(null, '', '/?v=1&r=sg-cpf-2026-01&m=2026-11&a=41&s=7654&ob=43210');
    render(
      <ThemeProvider>
        <App />
      </ThemeProvider>,
    );
    // The link was read: its salary is on the page. The title holds only the date.
    expect(document.querySelector<HTMLInputElement>('input[value="7,654"]')).not.toBeNull();
    expect(document.title).toBe('CPF Projection Tool, rules as at 1 January 2026');
  });
});

describe('rule set pinning', () => {
  const renderApp = () =>
    render(
      <ThemeProvider>
        <App />
      </ThemeProvider>,
    );
  const pinnedInUrl = () => new URLSearchParams(window.location.search).get('r');

  it('keeps an older pin from a shared link, says newer rules exist, and moves on request', async () => {
    window.history.replaceState(null, '', '/?v=1&r=sg-cpf-2026-01&m=2026-11&a=41&s=7654');
    const user = userEvent.setup();
    renderApp();
    expect(pinnedInUrl()).toBe('sg-cpf-2026-01');
    expect(screen.getByText('Pinned to the CPF rules as at 1 January 2026')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Use the rules as at 1 January 2027' }));
    expect(pinnedInUrl()).toBe('sg-cpf-2027-01');
    expect(screen.queryByText('Pinned to the CPF rules as at 1 January 2026')).toBeNull();
    // The 2026 rules are still in force in November 2026; the 2027 changes now follow them.
    expect(document.title).toBe(
      'CPF Projection Tool, rules as at 1 January 2026, with changes from 1 January 2027',
    );
  });

  it('writes a pin chosen on the page into the link', async () => {
    window.history.replaceState(null, '', '/?v=1&r=sg-cpf-2027-01&m=2026-11&a=41&s=7654');
    const user = userEvent.setup();
    renderApp();
    await user.selectOptions(
      screen.getByRole('combobox', { name: /Pinned to the CPF rules as at/ }),
      'sg-cpf-2026-01',
    );
    expect(pinnedInUrl()).toBe('sg-cpf-2026-01');
    expect(document.title).toBe('CPF Projection Tool, rules as at 1 January 2026');
  });
});
