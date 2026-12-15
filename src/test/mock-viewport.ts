import { vi } from 'vitest';

export function mockViewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    matches: [...query.matchAll(/(min|max)-width:\s*(\d+(?:\.\d+)?)px/g)].every(
      ([, bound, pixels]) => (bound === 'min' ? width >= Number(pixels) : width <= Number(pixels))
    ),
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}
