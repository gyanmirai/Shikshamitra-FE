import type React from 'react';

import { useState } from 'react';
import { vi, it, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from 'src/test/test-utils';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { screen, waitFor, fireEvent } from '@testing-library/react';

import { AssignmentLookup } from './AssignmentTargetPicker';
import { AssignmentPolicyDrawer } from './AssignmentPolicyDrawer';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('src/routes/hooks', () => ({ useRouter: () => ({ push }) }));

const lookups = vi.hoisted(() => ({
  staff: vi.fn(({ page }: { page: number }) => ({
    unwrap: async () => ({
      items: [
        {
          id: page === 1 ? 'employee-2' : 'employee-3',
          fullName: page === 1 ? 'Bina Teacher' : 'Celia Teacher',
        },
      ],
      hasMore: page === 1,
    }),
  })),
  groups: vi.fn(({ skipCount }: { skipCount: number }) => ({
    unwrap: async () => ({
      items: [
        {
          id: `group-${skipCount}`,
          name: skipCount === 0 ? 'Teaching Staff' : 'Staff from page two',
          employeeCount: 2,
        },
      ],
      totalCount: 26,
    }),
  })),
}));
vi.mock('src/redux/hr/employeeApi', () => ({
  useLazyGetEmployeeOptionsQuery: () => [lookups.staff],
}));
vi.mock('src/redux/calendar/GroupManagement/groupManagementApi', () => ({
  groupManagementApi: { endpoints: { getGroups: { useLazyQuery: () => [lookups.groups] } } },
}));
vi.mock('src/redux/hr/hr-policy-api', () => ({
  useLazyGetPayrollPoliciesQuery: () => [
    () => ({ unwrap: async () => ({ items: [], totalCount: 0 }) }),
  ],
  useLazyGetAttendancePoliciesQuery: () => [
    () => ({ unwrap: async () => ({ items: [], totalCount: 0 }) }),
  ],
  useLazyGetWorkCalendarPoliciesQuery: () => [vi.fn()],
}));
vi.mock('src/redux/hr/leaveApi', () => ({
  useLazyGetLeavePoliciesQuery: () => [vi.fn()],
}));

vi.mock('@mui/material', async () => {
  const actual = await vi.importActual('@mui/material');
  return {
    ...actual,
    Paper: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  };
});

vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({ label }: { label?: string }) => <input aria-label={label || 'date'} readOnly />,
}));

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

vi.mock('./HRPolicySharedUI', () => ({
  DrawerField: ({
    label,
    helperText,
    children,
  }: {
    label: string;
    helperText?: string;
    children: React.ReactNode;
  }) => (
    <div>
      <span>{label}</span>
      {children}
      {helperText ? <small>{helperText}</small> : null}
    </div>
  ),
  DrawerHeader: ({ title }: { title: string }) => <h2>{title}</h2>,
  DrawerFormGrid: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DrawerSelectField: ({
    label,
    value,
    disabled,
    children,
  }: {
    label: string;
    value: string;
    disabled?: boolean;
    children: React.ReactNode;
  }) => (
    <div>
      <span>{label}</span>
      <div data-value={value} data-disabled={disabled ? 'true' : 'false'}>
        {children}
      </div>
    </div>
  ),
  SectionTable: ({ children }: { children: React.ReactNode }) => (
    <table>
      <tbody>{children}</tbody>
    </table>
  ),
}));

const assignmentContext = () => ({
  formError: '',
  setAssignmentForm: vi.fn(),
  assignmentConflict: null,
  assignmentDateError: '',
  setAssignmentDateError: vi.fn(),
  assignmentPreview: null,
  assignmentPreviewLoading: false,
  assignmentPreviewError: null,
  payroll: [{ id: 'payroll-1', name: 'Teacher Payroll' }],
  attendance: [{ id: 'attendance-1', name: 'Teacher Attendance' }],
  activePayroll: [{ id: 'payroll-1', name: 'Teacher Payroll' }],
  activeAttendance: [{ id: 'attendance-1', name: 'Teacher Attendance' }],
  academicYearId: 'ay-2026',
  activePolicyOperation: null,
  isPolicyOperationActive: false,
  createAssignmentState: { isLoading: false },
  updateAssignmentState: { isLoading: false },
  previewPolicyAssignmentImpactState: { isLoading: false },
  canAssignPolicy: true,
  canPreviewImpact: true,
  closeDrawer: vi.fn(),
  discardDrawer: () => true,
  saveAssignment: vi.fn(),
  previewCurrentAssignmentImpact: vi.fn(),
  previewAssignment: vi.fn(),
});

describe('AssignmentPolicyDrawer precedence copy', () => {
  it('pages sample staff, preserves the selected ID and leaves target-only filters off', async () => {
    const onChange = vi.fn();
    renderWithProviders(
      <AssignmentLookup kind="sample" academicYearId="ay-2026" onChange={onChange} />
    );
    fireEvent.focus(screen.getByPlaceholderText('Select sample staff'));
    fireEvent.scroll(await screen.findByRole('listbox'));
    fireEvent.click(await screen.findByRole('option', { name: 'Celia Teacher' }));
    expect(lookups.staff).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, pageSize: 25, status: undefined })
    );
    expect(onChange).toHaveBeenCalledWith('employee-3', 'Celia Teacher');
  });
  it('discards results arriving after the session changes', async () => {
    lookups.staff.mockReturnValueOnce({
      unwrap: async () => {
        clearCachedAuthSession();
        return { items: [{ id: 'old', fullName: 'Previous school staff' }], hasMore: false };
      },
    });
    renderWithProviders(
      <AssignmentLookup kind="sample" academicYearId="year" onChange={vi.fn()} />
    );
    fireEvent.focus(screen.getByPlaceholderText('Select sample staff'));
    await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
    expect(screen.queryByText('Previous school staff')).not.toBeInTheDocument();
  });
  it('shows the resolver precedence used by backend assignment resolution', () => {
    renderWithProviders(
      <AssignmentPolicyDrawer
        ctx={
          {
            ...assignmentContext(),
            drawer: { kind: 'assignment', mode: 'create' },
            assignmentForm: {
              targetType: 'employee',
              targetKey: 'employee-1',
              targetDisplayName: 'Asha Teacher',
              payrollPolicyId: 'payroll-1',
              attendancePolicyId: 'attendance-1',
              effectiveFrom: '2026-06-01',
              effectiveTo: '',
              priority: '100',
              assignmentReason: '',
              isActive: true,
            },
          } as any
        }
      />
    );

    expect(screen.getByText('Precedence: Staff > Group > Default')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Search staff...')).toHaveValue('Asha Teacher');
    expect(screen.queryByText(/Shift > Role > Department/)).not.toBeInTheDocument();
  });

  it('renders assignment view mode without submit controls', () => {
    renderWithProviders(
      <AssignmentPolicyDrawer
        ctx={
          {
            ...assignmentContext(),
            drawer: { kind: 'assignment', mode: 'view' },
            assignmentForm: {
              targetType: 'group',
              targetKey: 'group-1',
              targetDisplayName: 'Teaching Staff',
              payrollPolicyId: 'payroll-1',
              attendancePolicyId: 'attendance-1',
              effectiveFrom: '2026-06-01',
              effectiveTo: '2027-05-31',
              priority: '10',
              assignmentReason: 'Seeded assignment',
              isActive: true,
            },
          } as any
        }
      />
    );

    expect(screen.getByText('View Assignment')).toBeInTheDocument();
    expect(screen.getByText('Close')).toBeInTheDocument();
    expect(screen.queryByText('Submit')).not.toBeInTheDocument();
  });

  it('shows the backend member count for group assignment options', async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <AssignmentPolicyDrawer
        ctx={
          {
            ...assignmentContext(),
            drawer: { kind: 'assignment', mode: 'create' },
            assignmentForm: {
              targetType: 'group',
              targetKey: '',
              targetDisplayName: '',
              payrollPolicyId: 'payroll-1',
              attendancePolicyId: 'attendance-1',
              effectiveFrom: '2026-06-01',
              effectiveTo: '',
              priority: '100',
              assignmentReason: '',
              isActive: true,
            },
          } as any
        }
      />
    );

    await user.click(screen.getByPlaceholderText('Select group...'));

    expect(await screen.findByText('Teaching Staff')).toBeInTheDocument();
    expect(screen.getByText('2 members')).toBeInTheDocument();
    expect(screen.queryByText('0 members')).not.toBeInTheDocument();
    fireEvent.scroll(screen.getByRole('listbox'));
    expect(await screen.findByText('Staff from page two')).toBeVisible();
    expect(lookups.groups).toHaveBeenCalledWith(
      expect.objectContaining({
        academicYearId: 'ay-2026',
        skipCount: 25,
        maxResultCount: 25,
        includeDetails: false,
      })
    );
  });

  it('clears a selected staff member and protects changed assignments during setup recovery', async () => {
    const user = userEvent.setup();
    push.mockClear();

    function Harness() {
      const [assignmentForm, setAssignmentForm] = useState({
        targetType: 'employee',
        targetKey: 'employee-1',
        targetDisplayName: 'Asha Teacher',
        payrollPolicyId: 'payroll-1',
        attendancePolicyId: 'attendance-1',
        leavePolicyId: 'leave-1',
        effectiveFrom: '2026-06-01',
        effectiveTo: '',
        priority: '100',
        assignmentReason: '',
        isActive: true,
      });

      return (
        <>
          <output data-testid="selected-target">{assignmentForm.targetKey}</output>
          <AssignmentPolicyDrawer
            ctx={
              {
                drawer: { kind: 'assignment', mode: 'create' },
                formError: '',
                assignmentForm,
                setAssignmentForm,
                assignmentConflict: null,
                assignmentDateError: '',
                setAssignmentDateError: vi.fn(),
                assignmentPreview: null,
                assignmentPreviewLoading: false,
                assignmentPreviewError: null,
                payroll: [{ id: 'payroll-1', name: 'Teacher Payroll' }],
                attendance: [{ id: 'attendance-1', name: 'Teacher Attendance' }],
                activePayroll: [{ id: 'payroll-1', name: 'Teacher Payroll' }],
                activeAttendance: [{ id: 'attendance-1', name: 'Teacher Attendance' }],
                activeLeavePolicies: [{ id: 'leave-1', name: 'Default Leave' }],
                defaultLeavePolicy: { id: 'leave-1', name: 'Default Leave' },
                leaveSetupState: 'missing',
                canOpenLeavePolicies: true,

                academicYearId: 'ay-2026',
                activePolicyOperation: null,
                isPolicyOperationActive: false,
                createAssignmentState: { isLoading: false },
                updateAssignmentState: { isLoading: false },
                previewPolicyAssignmentImpactState: { isLoading: false },
                canAssignPolicy: true,
                canPreviewImpact: true,
                closeDrawer: vi.fn(),
                discardDrawer: () => true,
                saveAssignment: vi.fn(),
                previewCurrentAssignmentImpact: vi.fn(),
                previewAssignment: vi.fn(),
              } as any
            }
          />
        </>
      );
    }

    renderWithProviders(<Harness />);

    const employeePicker = screen.getByPlaceholderText('Search staff...');
    await user.clear(employeePicker);
    await user.type(employeePicker, 'Bina');

    expect(screen.getByTestId('selected-target')).toBeEmptyDOMElement();

    const binaOption = await screen.findByRole('option', { name: 'Bina Teacher' });
    await user.click(binaOption);

    await waitFor(() => {
      expect(screen.getByTestId('selected-target')).toHaveTextContent('employee-2');
      expect(employeePicker).toHaveValue('Bina Teacher');
    });

    await user.click(screen.getByRole('button', { name: 'Open Leave Policies' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Discard changes?');
    expect(push).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Keep editing' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(employeePicker).toHaveValue('Bina Teacher');
    await user.click(screen.getByRole('button', { name: 'Open Leave Policies' }));
    await user.click(screen.getByRole('button', { name: 'Discard and open Leave Policies' }));
    expect(push).toHaveBeenCalledWith('/hr/leave-policies');
  });
});
