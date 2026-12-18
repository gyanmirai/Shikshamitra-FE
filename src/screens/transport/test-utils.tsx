import { renderWithProviders } from 'src/test/test-utils';

/** Keep Transport tests scoped to a year without requiring a selected board or medium. */
export function renderWithTransportYear(
  ui: Parameters<typeof renderWithProviders>[0],
  options?: Parameters<typeof renderWithProviders>[1]
) {
  return renderWithProviders(ui, {
    ...options,
    preloadedState: {
      ...options?.preloadedState,
      globalState: {
        currentYear: { id: 'year-1' },
        ...options?.preloadedState?.globalState,
      },
    },
  });
}
