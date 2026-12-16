// @vitest-environment jsdom
import { render } from '@/test/dom';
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
