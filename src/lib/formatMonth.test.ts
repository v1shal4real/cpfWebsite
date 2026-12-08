import { describe, expect, it } from 'vitest';
import { formatMonth } from './format';

describe('formatMonth', () => {
  it('writes a month stamp in words', () => {
    expect(formatMonth('2026-12')).toBe('December 2026');
    expect(formatMonth('2027-01')).toBe('January 2027');
  });
});
