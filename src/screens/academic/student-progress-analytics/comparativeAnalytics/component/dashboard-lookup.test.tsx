import type { PropsWithChildren } from 'react';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { vi, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { extendTheme, ThemeProvider } from '@mui/material/styles';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import ClassComparison from './classComparison';
import SubjectPerformanceComparison from './subjectPerformanceComparison';

vi.mock('src/redux/service', async () => {
  const { createApi, fetchBaseQuery } = await import('@reduxjs/toolkit/query/react');
  const { tagTypes } = await import('src/redux/tagTypes');
  return {
    api: createApi({
      reducerPath: 'dashboardLookupTestApi',
      baseQuery: fetchBaseQuery({ baseUrl: 'http://dashboard-lookup.test/api' }),
      tagTypes,
      endpoints: () => ({}),
    }),
  };
});

vi.mock('src/components/toast', () => ({ shikshaMitraToast: { error: vi.fn() } }));
vi.mock('src/sections/overview/analytics/analytics-website-visits', () => ({
  AnalyticsWebsiteVisits: ({ chart }: { chart: { colors: string[] } }) => (
    <div data-testid="chart-colors">{chart.colors.join('|')}</div>
  ),
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, options, value, onChange, labelKey = 'label', valueKey = 'value' }: {
    label: string;
    options: Record<string, string>[];
    value: string;
    onChange: (value: string) => void;
    labelKey?: string;
    valueKey?: string;
  }) => (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => (
        <option key={option[valueKey]} value={option[valueKey]}>{option[labelKey]}</option>
      ))}
    </select>
  ),
}));

it('renders chart colors and shares the scoped class lookup across mounted dashboard panels', async () => {
  const classes = Array.from({ length: 12 }, (_, index) => ({
    id: `class-${index + 1}`,
    name: `Class ${index + 1}`,
    divisions: [],
  }));
  let lookupRequests = 0;
  let hierarchyRequests = 0;
  mswServer.use(
    http.get('http://dashboard-lookup.test/api/app/standard/lookup', () => {
      lookupRequests += 1;
      return HttpResponse.json({ items: classes });
    }),
    http.get('http://dashboard-lookup.test/api/app/standard', () => {
      hierarchyRequests += 1;
      return HttpResponse.json({ items: classes.slice(0, 10), totalCount: classes.length });
    })
  );
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const theme = extendTheme();
  const wrapper = ({ children }: PropsWithChildren) => (
    <Provider store={store}><ThemeProvider theme={theme}>{children}</ThemeProvider></Provider>
  );
  const result = render(<ClassComparison />, { wrapper });
  await screen.findByRole('option', { name: 'Class 12' });
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveValue('class-1');
  expect(screen.getByTestId('chart-colors').textContent).toContain('rgba(');

  result.rerender(<><ClassComparison /><SubjectPerformanceComparison /></>);
  const pickers = screen.getAllByRole('combobox', { name: 'Class' });
  expect(pickers).toHaveLength(2);
  await waitFor(() => {
    expect(within(pickers[1]).getByRole('option', { name: 'Class 12' })).toBeInTheDocument();
  });
  fireEvent.change(pickers[1], { target: { value: 'class-12' } });
  expect(pickers[1]).toHaveValue('class-12');
  expect(pickers[0]).toHaveValue('class-1');
  expect(screen.getAllByTestId('chart-colors')).toHaveLength(2);
  expect(lookupRequests).toBe(1);
  expect(hierarchyRequests).toBe(0);
});
