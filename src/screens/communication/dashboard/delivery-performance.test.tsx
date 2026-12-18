import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';
import type { CommunicationDeliveryPerformance } from 'src/redux/communication/communicationTypes';

import { it, vi, expect, describe } from 'vitest';
import { skipToken } from '@reduxjs/toolkit/query';
import { render, screen, within } from '@testing-library/react';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';

import CommunicationDashboard from './index';
import { DeliveryPerformanceContent } from './components/DeliveryPerformanceContent';

const { dashboardQuery, access } = vi.hoisted(() => ({
  dashboardQuery: vi.fn(),
  access: { permissions: [] as { name: string; isGranted: boolean }[] },
}));

vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({
      globalState: { currentYear: { id: 'year-1', name: '2026-2027' } },
      auth: { permissions: access.permissions },
    }),
}));
vi.mock('src/redux/communication/communicationApi', () => ({
  useGetCommunicationDeliveryPerformanceQuery: dashboardQuery,
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/chart', () => ({
  Chart: ({ series }: { series: unknown }) => (
    <div data-testid="delivery-chart">{JSON.stringify(series)}</div>
  ),
  useChart: (options: unknown) => options,
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ headerContent, data, columns }: ICustomizableTableProps) => (
    <>
      {headerContent}
      <table aria-label="Channel performance">
        <tbody>
          {data.map((row) => (
            <tr key={row.id}>
              {columns.map((column) => (
                <td key={column.id}>
                  {column.render ? column.render(row[column.id] ?? '-', row) : row[column.id]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  ),
}));

const data: CommunicationDeliveryPerformance = {
  fromDate: '2026-12-12',
  toDate: '2026-12-18',
  timeZone: 'Asia/Kolkata',
  generatedAt: '2026-12-18T10:00:00Z',
  totals: { attempts: 12, confirmed: 8, exceptions: 3, unconfirmed: 1 },
  daily: [
    { date: '2026-12-12', attempts: 10, confirmed: 7, exceptions: 2, unconfirmed: 1 },
    { date: '2026-12-13', attempts: 2, confirmed: 1, exceptions: 1, unconfirmed: 0 },
  ],
  channels: [
    {
      channel: CommunicationChannelType.InApp,
      attempts: 10,
      confirmed: 7,
      exceptions: 2,
      unconfirmed: 1,
    },
    {
      channel: CommunicationChannelType.WebPush,
      attempts: 2,
      confirmed: 1,
      exceptions: 1,
      unconfirmed: 0,
    },
    {
      channel: CommunicationChannelType.Email,
      attempts: 0,
      confirmed: 0,
      exceptions: 0,
      unconfirmed: 0,
    },
  ],
};

describe('Communication delivery performance', () => {
  it('does not display cached delivery data after dashboard view permission is removed', () => {
    dashboardQuery.mockReturnValue({ currentData: data, isFetching: false, isError: false });
    render(<CommunicationDashboard />);
    expect(dashboardQuery.mock.calls[0][0]).toBe(skipToken);
    expect(
      screen.getByText('Delivery performance requires Communication Dashboard view permission.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Delivery Outcomes')).not.toBeInTheDocument();
  });

  it('does not offer a refresh or retry after the selected year is forbidden', () => {
    access.permissions = [{ name: 'Communication.Dashboard.View', isGranted: true }];
    dashboardQuery.mockReturnValue({
      currentData: data,
      isFetching: false,
      isError: true,
      error: { status: 403 },
    });
    try {
      render(<CommunicationDashboard />);
      expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
      expect(screen.queryByText('Delivery Outcomes')).not.toBeInTheDocument();
      expect(
        screen.getByText(/permission to view the entire selected academic year/)
      ).toBeVisible();
    } finally {
      access.permissions = [];
    }
  });

  it('uses the same period and outcome in metric, channel and history drilldowns', () => {
    render(<DeliveryPerformanceContent performance={data} canViewHistory canViewReports />);
    expect(screen.getByRole('link', { name: /View delivery exceptions, 3,/ })).toHaveAttribute(
      'href',
      '/communication/notification-history?fromDate=2026-12-12&toDate=2026-12-18&outcome=2'
    );
    expect(screen.getByRole('link', { name: /View confirmed delivered, 8,/ })).toHaveAttribute(
      'href',
      '/communication/notification-history?fromDate=2026-12-12&toDate=2026-12-18&outcome=1'
    );
    const table = screen.getByRole('table', { name: 'Channel performance' });
    expect(within(table).getByRole('link', { name: 'Website push' })).toHaveAttribute(
      'href',
      '/communication/notification-history?fromDate=2026-12-12&toDate=2026-12-18&channel=4'
    );
    expect(screen.getByTestId('delivery-chart')).toHaveTextContent('"data":[10,2]');
    expect(screen.getByTestId('delivery-chart')).toHaveTextContent('"data":[7,1]');
    expect(within(table).getByText('N/A')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View history' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'View reports' })).toBeVisible();
    expect(
      screen.getByRole('progressbar', { name: 'In-App share of delivery attempts' })
    ).toHaveAttribute('aria-valuetext', '83.3%, 10 attempts');
    expect(
      screen.getByRole('progressbar', { name: 'Email share of delivery attempts' })
    ).toHaveAttribute('aria-valuetext', '0.0%, 0 attempts');
  });

  it('displays a real empty period without inventing a success percentage or unauthorized actions', () => {
    const zero = { attempts: 0, confirmed: 0, exceptions: 0, unconfirmed: 0 };
    const empty: CommunicationDeliveryPerformance = {
      ...data,
      totals: zero,
      daily: data.daily.map((day) => ({ date: day.date, ...zero })),
      channels: data.channels.map((channel) => ({ channel: channel.channel, ...zero })),
    };
    render(
      <DeliveryPerformanceContent
        performance={empty}
        canViewHistory={false}
        canViewReports={false}
      />
    );
    expect(screen.getByText('No delivery activity in this period')).toBeInTheDocument();
    expect(screen.getByText('No delivery attempts in this period.')).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Channel performance' });
    expect(within(table).getAllByText('N/A')).toHaveLength(empty.channels.length);
    expect(within(table).queryByText('NaN%')).not.toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'In-App share of delivery attempts' })
    ).toHaveAttribute('aria-valuetext', 'N/A, 0 attempts');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByTestId('delivery-chart')).not.toBeInTheDocument();
  });
});
