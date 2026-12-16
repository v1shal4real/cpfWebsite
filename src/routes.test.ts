import { describe, expect, it } from 'vitest';
import { CHANGELOG_PATH, DESIGN_SYSTEM_PATH, routeFor } from './routes';

describe('routes', () => {
  it('serves the rules changelog in every build', () => {
    expect(routeFor(CHANGELOG_PATH, false)).toBe('changelog');
    expect(routeFor(`${CHANGELOG_PATH}/`, true)).toBe('changelog');
  });

  it('lands on the projection for any other path', () => {
    for (const path of ['/', '', '/anything', '/?age=30', '/design', '/design-system/extra']) {
      expect(routeFor(path, false), path).toBe('projection');
      expect(routeFor(path, true), path).toBe('projection');
    }
  });

  it('serves the design system preview in development only', () => {
    expect(routeFor(DESIGN_SYSTEM_PATH, true)).toBe('design-system');
    expect(routeFor(`${DESIGN_SYSTEM_PATH}/`, true)).toBe('design-system');
    expect(routeFor(DESIGN_SYSTEM_PATH, false)).toBe('projection');
  });
});
