// @vitest-environment jsdom
import { act, render, screen } from '@/test/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePinWhenFits } from './usePinWhenFits';

function Harness() {
  const { ref, pinned } = usePinWhenFits<HTMLDivElement>();
  return (
    <div ref={ref} data-testid="column" data-pinned={pinned}>
      <input aria-label="Field" />
    </div>
  );
}

const resizeWindow = (height: number) =>
  act(() => {
    window.innerHeight = height;
    window.dispatchEvent(new Event('resize'));
  });

describe('usePinWhenFits', () => {
  afterEach(() => vi.restoreAllMocks());

  it('pins only while the whole column fits the window', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(900);
    window.innerHeight = 800;
    render(<Harness />);
    const column = screen.getByTestId('column');
    expect(column.dataset.pinned).toBe('false');
    resizeWindow(1200);
    expect(column.dataset.pinned).toBe('true');
    resizeWindow(900);
    expect(column.dataset.pinned).toBe('false');
  });

  it('keeps the focused field in view when the column unpins', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(900);
    window.innerHeight = 1200;
    render(<Harness />);
    const field = screen.getByLabelText('Field');
    field.scrollIntoView = vi.fn();
    act(() => field.focus());
    resizeWindow(800);
    expect(field.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  });
});
