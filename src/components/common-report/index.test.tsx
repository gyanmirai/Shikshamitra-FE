import { it, vi, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import CommonReport from '.';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const categories = [
  { id: 'daily', name: 'Daily', icon: 'mdi:file' },
  { id: 'monthly', name: 'Monthly', icon: 'mdi:file' },
];
const subCategories = [
  {
    id: 'day',
    name: 'One day',
    categoryId: 'daily',
    icon: 'mdi:file',
    render: () => <div>Day fields</div>,
  },
  {
    id: 'month',
    name: 'One month',
    categoryId: 'monthly',
    icon: 'mdi:file',
    render: () => <div>Month fields</div>,
  },
];

it('restores the report and category when the supplied history selection changes', () => {
  const { rerender } = render(
    <CommonReport
      categories={categories}
      subCategories={subCategories}
      initialReportId="day"
      synchronizeSelection
    />
  );
  expect(screen.getByText('Day fields')).toBeInTheDocument();
  rerender(
    <CommonReport
      categories={categories}
      subCategories={subCategories}
      initialReportId="month"
      synchronizeSelection
    />
  );
  expect(screen.getByText('Month fields')).toBeInTheDocument();
  expect(screen.queryByText('Day fields')).not.toBeInTheDocument();
});
