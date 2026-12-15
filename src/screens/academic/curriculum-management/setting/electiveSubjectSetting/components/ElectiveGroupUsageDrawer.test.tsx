import { it, vi, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, within, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import ElectiveGroupUsageDrawer from './ElectiveGroupUsageDrawer';

import type { IElectiveSubject } from '../type';
import type { ElectiveGroupUsageDrawerProps } from './electiveGroupUsageTypes';

const mocks = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('src/routes/hooks', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden="true" /> }));

const group: IElectiveSubject = {
  id: 'group-1',
  name: 'Languages',
  groupType: 'Language',
  description: 'Saved language choices.',
  color: '#8E33FF',
  status: 'Active',
  createdBy: 'Admin',
  subjectIds: ['english', 'hindi'],
  subjects: [
    { id: 'english', name: 'English' },
    { id: 'hindi', name: 'Hindi' },
  ],
};

function renderUsage(overrides: Partial<ElectiveGroupUsageDrawerProps> = {}) {
  const props = {
    open: true,
    onClose: vi.fn(),
    selectedGroup: group,
    usageData: { canDelete: true },
    ...overrides,
  };
  renderWithProviders(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ElectiveGroupUsageDrawer {...props} />
    </ThemeProvider>
  );
}

function section(name: string) {
  const card = screen.getByRole('heading', { name }).closest('section');
  expect(card).not.toBeNull();
  return card as HTMLElement;
}

describe('Elective group detail presentation', () => {
  it('retains saved identity and opens the subject list from its compact preview', () => {
    renderUsage();
    expect(within(section('Group Details')).getByText('Languages')).toBeVisible();
    expect(within(section('Group Details')).getByText('Language')).toBeVisible();
    expect(within(section('Group Details')).getByText(group.description!)).toBeVisible();
    expect(within(section('Group Details')).getByText(group.color)).toBeVisible();
    const related = within(section('Related Records'));
    const subjects = related.getByRole('button', { name: 'Subject Selection (2)' });
    expect(subjects).toHaveTextContent('English · Hindi');
    expect(subjects).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(subjects);
    expect(subjects).toHaveAttribute('aria-expanded', 'true');
    expect(related.getByRole('region', { name: 'Subject Selection (2)' })).toHaveTextContent(
      'English'
    );
    expect(screen.getByRole('button', { name: 'Group Details information' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Related Records information' })).toBeVisible();
    expect(screen.queryByText('6 Tracked Metrics')).not.toBeInTheDocument();
  });

  it('preserves real zero usage counts', () => {
    renderUsage();
    expect(within(section('Dependencies & Usage')).getAllByText('0')).toHaveLength(5);
    expect(screen.queryByText('No active dependencies')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Safe to Modify or Delete' })
    ).not.toBeInTheDocument();
  });

  it.each([
    {
      subjectWiseStudentCount: [
        { subject: 'English', count: 8 },
        { subject: 'Hindi', count: 13 },
      ],
      total: 21,
    },
    { subjectWiseStudentCount: [], total: 99 },
  ])(
    'shows the total of $total without the Student Distribution card',
    ({ subjectWiseStudentCount, total }) => {
      renderUsage({
        usageData: { usage: { studentSelectionsCount: 99, subjectWiseStudentCount } },
      });
      const totalLabel = within(section('Dependencies & Usage')).getByText('Total students');
      expect(totalLabel.nextElementSibling).toHaveTextContent(new RegExp(`^${total}$`));
      expect(
        screen.queryByRole('heading', { name: 'Student Distribution' })
      ).not.toBeInTheDocument();
    }
  );

  it('keeps dependency shortcuts visible and closes the view before navigating', () => {
    mocks.push.mockClear();
    const onClose = vi.fn();
    renderUsage({
      onClose,
      usageData: { canDelete: false, usage: { classAllocationsCount: 2 } },
    });
    const details = screen.getByRole('button', { name: 'Collapse Group Details' });
    const usage = screen.getByRole('button', { name: 'Collapse Dependencies & Usage' });
    fireEvent.click(usage);
    expect(usage).toHaveAttribute('aria-expanded', 'false');
    expect(details).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByText('Used across 1 module')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Impact & System Restrictions' })
    ).not.toBeInTheDocument();
    const shortcuts = screen.getByRole('group', { name: 'Dependency shortcuts' });
    fireEvent.click(within(shortcuts).getByRole('button', { name: 'Class allocations' }));
    expect(mocks.push).toHaveBeenCalledWith('/academic/curriculumSubjects');
    expect(onClose).toHaveBeenCalledOnce();
    expect(onClose.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.push.mock.invocationCallOrder[0]
    );
    expect(screen.queryByRole('button', { name: 'Archive group' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^close$/i })).toHaveLength(1);
  });

  it('retains the loading presentation with a single close control', () => {
    renderUsage({
      isLoading: true,
      selectedGroup: { ...group, status: 'Archived' },
    });
    expect(screen.getByLabelText('Loading elective group details')).toHaveAttribute(
      'aria-busy',
      'true'
    );
    expect(screen.queryByRole('heading', { name: 'Related Records' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^close$/i })).toHaveLength(1);
  });
});
