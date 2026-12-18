import { it, expect } from 'vitest';
import { runInNewContext } from 'node:vm';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act, render } from '@testing-library/react';

import { schemeConfig, ColorSchemeScript } from './color-scheme-script';

it('omits the inline theme script on a client-only mount', () => {
  const { container } = render(<ColorSchemeScript />);

  expect(container.querySelector('script')).toBeNull();
});

it.each([
  ['dark', 'dark'],
  ['light', 'light'],
  [null, 'light'],
])('initializes the theme for mode %s and retains it after hydration', async (savedMode, expected) => {
  const container = document.createElement('div');
  container.innerHTML = renderToString(<ColorSchemeScript />);
  const source = container.querySelector('script')?.textContent;
  expect(source).toBeTruthy();
  const selector = 'data-mui-color-scheme';
  if (savedMode) localStorage.setItem(schemeConfig.modeStorageKey, savedMode);

  let root: ReturnType<typeof hydrateRoot> | undefined;
  try {
    runInNewContext(source ?? '', { document, localStorage });
    expect(document.documentElement).toHaveAttribute(selector, expected);

    const hydrationErrors: unknown[] = [];
    await act(async () => {
      root = hydrateRoot(container, <ColorSchemeScript />, {
        onRecoverableError: (error) => hydrationErrors.push(error),
      });
    });
    expect(hydrationErrors).toEqual([]);
    expect(container.querySelector('script')).toBeNull();
    expect(document.documentElement).toHaveAttribute(selector, expected);
  } finally {
    await act(async () => root?.unmount());
    localStorage.removeItem(schemeConfig.modeStorageKey);
    document.documentElement.removeAttribute(selector);
  }
});
