import { it, vi, expect, describe } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import PolicyAuditTimeline from './PolicyAuditTimeline';

import type { PolicyVersion } from '../../hooks/useFinancePolicyVersion';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const versions: PolicyVersion[] = [
  {
    versionNumber: 3,
    eventId: 'updated',
    actor: 'Admin DDVS',
    date: '2026-10-05T10:57:00',
    createdAt: '2026-10-05T10:57:00',
    action: 'updated',
    summary: 'Policy updated',
    changedFields: [{ field: 'status', oldValue: 'Draft', newValue: 'Active' }],
  },
  {
    versionNumber: 2,
    eventId: 'activated',
    actor: 'Admin DDVS',
    date: '2026-10-05T10:52:00',
    createdAt: '2026-10-05T10:52:00',
    action: 'activated',
    summary: 'Policy activated',
    changeReason: 'Approved at the policy review.',
    changedFields: [],
  },
  {
    versionNumber: 1,
    eventId: 'created',
    actor: 'Admin DDVS',
    date: '2026-09-30T17:43:00',
    createdAt: '2026-09-30T17:43:00',
    action: 'created',
    summary: 'Policy created',
    changedFields: [{ field: 'name', oldValue: null, newValue: 'Merit Scholarship' }],
  },
];

describe('PolicyAuditTimeline', () => {
  it('groups events by date and keeps the audit diff available after collapsing a day', async () => {
    render(<PolicyAuditTimeline versions={versions} valueContext={{}} />);

    const dateButton = screen.getByRole('button', { name: /5 Oct 2026.*2 events/i });
    expect(screen.getByRole('button', { name: /30 Sep 2026.*1 event/i })).toBeInTheDocument();
    expect(screen.getByText('10:57 AM')).toBeInTheDocument();
    expect(screen.getByText('Policy updated')).toBeInTheDocument();
    const reasonOnly = screen.getByRole('button', {
      name: /Policy activated.*View event details/i,
    });
    fireEvent.click(reasonOnly);
    expect(screen.getByText('Approved at the policy review.')).toBeVisible();
    expect(screen.getByText('No changes recorded')).toBeInTheDocument();
    expect(screen.queryByText('v3')).not.toBeInTheDocument();
    expect(screen.queryByText('Merit Scholarship')).not.toBeInTheDocument();

    fireEvent.click(dateButton);
    expect(dateButton).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(screen.queryByText('Policy updated')).not.toBeInTheDocument());

    fireEvent.click(dateButton);
    const changes = screen.getByRole('button', {
      name: /Policy updated.*Admin DDVS.*10:57 AM.*View changes/i,
    });
    expect(changes).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(changes);
    expect(changes).toHaveAttribute('aria-expanded', 'true');
    const comparison = within(screen.getByRole('table', { name: 'Changes in version 3' }));
    expect(comparison.getByText('Draft')).toBeVisible();
    expect(comparison.getByText('Active')).toBeVisible();
  });

  it('opens the only event by default while letting the reader hide its changes', () => {
    render(<PolicyAuditTimeline versions={[versions[2]]} valueContext={{}} />);

    expect(screen.getByRole('heading', { name: '30 Sep 2026' })).toBeInTheDocument();
    const event = screen.getByRole('button', { name: /Policy created.*Hide changes/i });
    expect(event).toHaveAttribute('aria-expanded', 'true');
    const comparison = within(screen.getByRole('table', { name: 'Changes in version 1' }));
    expect(comparison.getByText('Merit Scholarship')).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Changes' })).not.toBeInTheDocument();
    fireEvent.click(event);
    expect(event).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the last event collapsed when it is on its own page in a longer history', () => {
    render(<PolicyAuditTimeline versions={[versions[2]]} totalCount={21} valueContext={{}} />);

    expect(screen.getByRole('button', { name: /Policy created.*View changes/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.queryByRole('table', { name: 'Changes in version 1' })).not.toBeInTheDocument();
  });
});
