import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

import { AttendanceSnapshot } from './AttendanceSnapshot';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

describe('AttendanceSnapshot', () => {
  it('uses the submitted credit percentage instead of recalculating marked statuses', () => {
    render(<AttendanceSnapshot isLoading={false} attendance={{
      totalDays: 2, presentDays: 2, percentage: 75,
    }} />);
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.queryByText('100%')).not.toBeInTheDocument();
  });

  it('keeps excluded history visible without inventing a percentage', () => {
    render(<AttendanceSnapshot isLoading={false} attendance={{
      totalDays: 0,
      presentDays: 0,
      percentage: null,
      recentHistory: [{ date: '2026-12-01', status: 'Absent' }],
    }} />);
    expect(screen.getByText('No eligible submitted attendance')).toBeInTheDocument();
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
    expect(screen.getByText('2026-12-01')).toBeInTheDocument();
  });
});
