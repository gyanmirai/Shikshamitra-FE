import { vi, it, expect } from 'vitest';
import { extendTheme, ThemeProvider } from '@mui/material/styles';
import { render, screen, fireEvent } from '@testing-library/react';

import StudentCoursePerfoemance from './studentCoursePerfoemance';

const query = vi.hoisted(() => ({ data: undefined as unknown, isLoading: true }));
vi.mock('src/redux/customQueryAndMutation', () => ({ default: () => query }));
vi.mock('src/redux/class/classApi', () => ({ useGetClassLookupQuery: vi.fn() }));
vi.mock('src/sections/overview/analytics/analytics-website-visits', () => ({
  AnalyticsWebsiteVisits: () => null,
}));
vi.mock('src/sections/overview/analytics/analytics-current-visits', () => ({
  AnalyticsCurrentVisits: () => null,
}));

it('renders the real class selectors while the lookup loads and retains the selected class ID', async () => {
  const theme = extendTheme();
  const screenTree = () => (
    <ThemeProvider theme={theme}>
      <StudentCoursePerfoemance />
    </ThemeProvider>
  );
  const view = render(screenTree());
  expect(screen.getByText('Class Wise Performance')).toBeVisible();

  query.data = { items: [{ id: 'class-a', name: 'Class A', divisions: [] }] };
  query.isLoading = false;
  view.rerender(screenTree());

  const classPickers = screen.getAllByRole('combobox', { name: 'Class' });
  expect(classPickers).toHaveLength(2);
  fireEvent.mouseDown(classPickers[1]);
  fireEvent.click(await screen.findByRole('option', { name: 'Class A' }));
  expect(classPickers[1]).toHaveTextContent('Class A');
});
