// @vitest-environment jsdom
import { act, render, screen, userEvent } from '@/test/dom';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { projectDraft } from '@/engine/project';
import { DEFAULT_FORM, toDraft } from './form';
import { Timeline } from './Timeline';

const outcome = projectDraft(toDraft(DEFAULT_FORM, '2026-10'));
if (!outcome.ok) throw new Error('should project');
const result = outcome.result;

function Harness({ start }: { start: number }) {
  const [age, setAge] = useState(start);
  return <Timeline result={result} ageInMonths={age} onAgeChange={setAge} />;
}

const panel = () => screen.queryByRole('region', { name: /What changed at/ });

describe('timeline explainers', () => {
  it('opens when the keyboard moves the slider past a jump, without taking focus', async () => {
    const user = userEvent.setup();
    render(<Harness start={54 * 12} />);
    const slider = screen.getByRole('slider', { name: 'Age on the timeline' });
    slider.focus();
    expect(panel()).toBeNull();

    await user.keyboard('{ArrowRight}');
    const region = panel();
    expect(region).not.toBeNull();
    expect(region).toHaveAccessibleName('What changed at 55y: Retirement Account formed');
    expect(region).toHaveTextContent('At 55 the Retirement Account is formed');
    expect(slider).toHaveFocus();
  });

  it('reads the explanation out once the slider settles', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Harness start={54 * 12} />);
    screen.getByRole('slider').focus();
    await user.keyboard('{ArrowRight}');
    act(() => void vi.advanceTimersByTime(500));
    expect(document.querySelector('[aria-live]')).toHaveTextContent(
      /What changed: At 55 the Retirement Account/,
    );
    vi.useRealTimers();
  });

  it('closes with its Close button, and stays closed while the slider moves on', async () => {
    const user = userEvent.setup();
    render(<Harness start={54 * 12} />);
    screen.getByRole('slider').focus();
    await user.keyboard('{ArrowRight}');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(panel()).toBeNull();
    screen.getByRole('slider').focus();
    await user.keyboard('{ArrowRight}');
    expect(panel()).toBeNull();
  });
});
