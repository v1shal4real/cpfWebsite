import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** The sticky offset (`top-20`, 80px) plus 16px of clearance below the panel. */
const PIN_CLEARANCE = 96;

/**
 * Whether a column is short enough to stay pinned beside the page.
 *
 * Pinning a column taller than the window needs a scroll inside the page's
 * scroll, or leaves its lower fields out of reach. So it pins only while the
 * whole of it fits, re-checked as its content or the window changes height.
 *
 * Unpinning returns the column to the top of the page. If that happens while
 * someone is using it, say by choosing a loan that adds fields, the focused
 * control is scrolled back into view.
 */
export function usePinWhenFits<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [pinned, setPinned] = useState(false);
  const wasPinned = useRef(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const check = () => setPinned(element.offsetHeight <= window.innerHeight - PIN_CLEARANCE);
    check();
    window.addEventListener('resize', check);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(check);
    observer?.observe(element);
    return () => {
      window.removeEventListener('resize', check);
      observer?.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (wasPinned.current && !pinned && focused && ref.current?.contains(focused)) {
      focused.scrollIntoView({ block: 'nearest' });
    }
    wasPinned.current = pinned;
  }, [pinned]);

  return { ref, pinned };
}
