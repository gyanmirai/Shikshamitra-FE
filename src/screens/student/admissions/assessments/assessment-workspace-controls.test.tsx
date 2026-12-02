import { it, vi, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { AssessmentStatusFilter, AssessmentWorkspaceControls } from './assessment-workspace-controls';

const academic = vi.hoisted(() => ({ props: null as any }));
vi.mock('../admission-academic-filters', () => ({
  AdmissionAcademicFilters: (props: any) => {
    const { additionalFilters } = props;
    academic.props = props;
    return <div aria-label="Academic filter row">{additionalFilters}</div>;
  },
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label }: any) => <select aria-label={label} />,
}));
vi.mock('../admission-query-error', () => ({ AdmissionQueryError: () => <div>Query failed</div> }));

it('shows exactly four progress choices using server counts and resets paging when changing status', () => {
  const update = vi.fn();
  const data: any = {
    state: { status: 'pending', sessionId: '' },
    academic: {},
    statusCounts: { all: 30, pending: 20, complete: 6, ongoing: 4 },
    sessions: {},
    sessionChoices: [],
    selectedSession: {},
    updateWorkbench: update,
    setScope: vi.fn(),
  };
  render(
    <>
      <AssessmentWorkspaceControls data={data} />
      <AssessmentStatusFilter data={data} />
    </>
  );
  expect(academic.props.allowAllHierarchy).not.toBe(true);
  expect(academic.props.filterAction).toBeUndefined();
  expect(screen.getByLabelText('Academic filter row')).toContainElement(
    screen.getByRole('combobox', { name: 'Slot' })
  );
  const group = screen.getByRole('group', { name: 'Assessment Status Filter' });
  expect([...group.querySelectorAll('button')].map((button) => button.textContent)).toEqual([
    'All30',
    'Pending20',
    'Ongoing4',
    'Complete6',
  ]);
  expect(screen.getByRole('button', { name: 'Pending 20' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  fireEvent.click(screen.getByRole('button', { name: 'Complete 6' }));
  expect(update).toHaveBeenCalledWith({
    assessmentStatus: 'complete',
    assessmentQueue: undefined,
    assessmentPage: 0,
  });
  expect(
    screen.queryByRole('button', { name: /More Filters|View All Insights/ })
  ).not.toBeInTheDocument();
});

it('reserves each count badge before the first response without displaying zero', () => {
  render(
    <AssessmentStatusFilter
      data={{ state: { status: 'all' }, updateWorkbench: vi.fn() } as any}
    />
  );
  const group = screen.getByRole('group', { name: 'Assessment Status Filter' });
  expect([...group.querySelectorAll('button')].map((button) => button.textContent)).toEqual([
    'All—',
    'Pending—',
    'Ongoing—',
    'Complete—',
  ]);
});
