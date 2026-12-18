import type { TransportReportDefinition } from 'src/redux/transport/report-workspace-api';

import { it, vi, expect } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import TransportReportFilters from './report-filters';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const definition: TransportReportDefinition = {
  id: 'RouteRegister',
  name: 'Route Register',
  category: 'Routes & Stops',
  description: 'Routes',
  icon: 'mdi:bus',
  filters: ['routeId'],
};

it('keeps report actions outside the scrolling filters and queues the configured export', async () => {
  const onPreview = vi.fn();
  const onQueue = vi.fn(async () => {});
  const request = { academicYearId: 'year-1', reportType: definition.id, format: 'pdf' as const };
  render(
    <TransportReportFilters
      definition={definition}
      catalog={{ reportTypes: [definition], canGenerate: true, options: {} }}
      initialRequest={request}
      year={{ id: 'year-1' }}
      scopeLabel="2026–2027"
      onPreview={onPreview}
      onQueue={onQueue}
      isQueueing={false}
    />
  );

  const settings = screen.getByRole('region', { name: 'Report settings' });
  const preview = screen.getByRole('button', { name: 'Preview' });
  const queue = screen.getByRole('button', { name: 'Queue export' });
  expect(settings).toContainElement(screen.getByRole('combobox', { name: /Format/ }));
  expect(settings).not.toContainElement(preview);
  expect(settings).not.toContainElement(queue);
  expect(preview.closest('footer')).toContainElement(queue);
  fireEvent.click(queue);
  await waitFor(() => expect(onQueue).toHaveBeenCalledExactlyOnceWith(request));
  expect(onPreview).not.toHaveBeenCalled();
});
