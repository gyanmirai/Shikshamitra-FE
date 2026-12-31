'use client';

import type { ReactNode } from 'react';
import type { AssignmentContext } from 'src/redux/finance/studentFeeAssignment';
import type { IData, IParams, IColumn } from 'src/components/customizabaleTable/types';

import { useMemo } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import {
  Box,
  Link,
  Stack,
  Button,
  Tooltip,
  Checkbox,
  TextField,
  IconButton,
  Typography,
} from '@mui/material';

import StudentPendingTasks from './student-pending-tasks';
import { getFinanceFeeStatus } from './student-setup-fee-status';
import StudentPhotoAvatar from '../../components/student-photo-avatar';
import StudentSetupDivisionEditor from './student-setup-division-editor';
import { hasAssignedDivision, type StudentSetupView } from './student-setup-view';
import { getStudentPendingTasks, getStudentSetupSummary } from './student-setup-summary';
import {
  type StudentOnboardingItem,
  type OnboardingAccountStatus,
} from './student-onboarding-model';
import {
  studentSetupSortFields,
  studentSetupStatusOptions,
  getStudentSetupWorklistStatus,
} from './student-setup-worklist-config';

import type { StudentSetupAssignmentResult } from './student-setup-assignment-model';

const needsAttention = { label: 'Needs attention', color: 'error' } as const;

function getAppLoginStatus(status: OnboardingAccountStatus, failed: boolean) {
  if (status === 'not-required') return { label: 'Not required' } as const;
  if (failed) return { label: 'Failed', color: 'error' } as const;
  if (status === 'not-connected') return { label: 'Unavailable' } as const;
  return status === 'ready'
    ? ({ label: 'Account linked', color: 'success' } as const)
    : ({ label: 'Pending setup' } as const);
}

function NumberLock({ numberType }: { numberType: 'GR number' | 'Roll number' }) {
  const label = `${numberType} is locked`;
  return (
    <Tooltip title={label}>
      <Box
        component="span"
        role="img"
        aria-label={label}
        tabIndex={0}
        sx={{ display: 'inline-flex', color: 'text.secondary' }}
      >
        <Iconify icon={GlobalIcons.lockIcon} width={16} aria-hidden />
      </Box>
    </Tooltip>
  );
}

export default function StudentSetupTable({
  rows,
  isLoading,
  isRefreshing = false,
  isError,
  onRetry,
  view,
  tableId,
  tableTitle,
  noDataText,
  noDataDescription,
  onClearWorklistFilters,
  toolbarFilters,
  onOpen,
  onOpenTask,
  selectedStudentIds,
  onToggleSelection,
  allStudentsSelected,
  someStudentsSelected,
  onToggleAll,
  showSelection = false,
  divisionEditorIds = [],
  divisionChoices,
  focusedDivisionStudentId,
  feeConfirmationErrors,
  feeAssignments,
  feeAssignmentsLoading,
  onAssignDivision,
  onChangeEnrolledDivision,
  manualEditing = false,
  editableIds = [],
  manualValues = {},
  manualErrors = {},
  assignmentMessages = {},
  onManualChange,
  onManualBlur,
  assignmentBusy = false,
  selectionLocked = false,
  totalCount,
  page,
  rowsPerPage,
  searchTerm,
  onPaginationChange,
  onSearchChange,
  columnFilters,
  onColumnFilterChange,
  sorts,
  onSortChange,
  placementOptions,
  isServerBacked,
}: {
  rows: StudentOnboardingItem[];
  isLoading: boolean;
  isRefreshing?: boolean;
  isError: boolean;
  onRetry: () => void;
  view: StudentSetupView;
  tableId: string;
  tableTitle: string;
  noDataText: string;
  noDataDescription?: string;
  onClearWorklistFilters?: () => void;
  toolbarFilters?: ReactNode;
  onOpen: (studentId: string) => void;
  onOpenTask: (studentId: string, view: StudentSetupView) => void;
  selectedStudentIds: string[];
  onToggleSelection: (studentId: string) => void;
  allStudentsSelected: boolean;
  someStudentsSelected: boolean;
  onToggleAll: () => void;
  showSelection?: boolean;
  divisionEditorIds?: string[];
  divisionChoices?: { id: string; name: string }[];
  focusedDivisionStudentId?: string | null;
  feeConfirmationErrors?: Record<string, true>;
  feeAssignments?: ReadonlyMap<string, AssignmentContext['status']>;
  feeAssignmentsLoading?: boolean;
  onAssignDivision?: (studentId: string) => void;
  onChangeEnrolledDivision?: (studentId: string) => void;
  manualEditing?: boolean;
  editableIds?: string[];
  manualValues?: Record<string, string>;
  manualErrors?: Record<string, string | undefined>;
  assignmentMessages?: Record<string, Pick<StudentSetupAssignmentResult, 'status' | 'message'>>;
  onManualChange?: (id: string, value: string) => void;
  onManualBlur?: (id: string) => void;
  assignmentBusy?: boolean;
  selectionLocked?: boolean;
  totalCount: number;
  page: number;
  rowsPerPage: number;
  searchTerm: string;
  onPaginationChange: (page: number, rowsPerPage: number) => void;
  onSearchChange: (searchTerm: string) => void;
  columnFilters: IParams['filters'];
  onColumnFilterChange: (filters: IParams['filters']) => void;
  sorts: IParams['sorts'];
  onSortChange: (sorts: IParams['sorts']) => void;
  placementOptions: Array<{ label: string; value: string }>;
  isServerBacked: boolean;
}) {
  const assignmentView = view === 'division' || view === 'gr-number' || view === 'roll-number';
  const tableData = useMemo(
    () =>
      rows.map((student) => {
        const setup = getStudentSetupSummary(student);
        const pendingTasks = getStudentPendingTasks(student);
        const originals = student.physicalOriginalsPendingCount ?? 0;
        const originalsPendingLabel = originals > 0
          ? `${originals} ${originals === 1 ? 'original' : 'originals'} pending`
          : '';
        const assigned =
          view === 'division'
            ? hasAssignedDivision(student)
            : view === 'gr-number'
              ? student.grNo != null
              : student.rollNo != null;
        const hasError = Boolean(
          manualErrors[student.id] || assignmentMessages[student.id]?.status === 'failed'
        );
        const failedCheck = (key: string) =>
          student.readinessItems.some((check) => check.key === key && check.status === 'failed');
        const feeStatus = student.studentEnrollmentId
          ? feeAssignmentsLoading
            ? ({ label: '—', color: 'default' } as const)
            : getFinanceFeeStatus(feeAssignments?.get(student.studentId ?? ''))
          : feeConfirmationErrors?.[student.id] || failedCheck('fee_structure')
            ? needsAttention
            : student.feeStructureConfirmed
              ? getFinanceFeeStatus('Assigned')
              : getFinanceFeeStatus('Unassigned');
        const studentLogin = getAppLoginStatus(
          student.studentAccountStatus,
          failedCheck('student-account')
        );
        const guardianLogin = getAppLoginStatus(
          student.guardianAccountStatus,
          failedCheck('guardian-account')
        );
        const setupStatus = getStudentSetupWorklistStatus(student.status);
        return {
          ...student,
          assignmentStatus: hasError
            ? needsAttention.label
            : assigned
              ? 'Assigned'
              : 'Not assigned',
          assignmentStatusColor: hasError ? needsAttention.color : assigned ? 'success' : 'warning',
          feesTask: feeStatus.label,
          feesTaskColor: feeStatus.color,
          setup,
          pendingTasks,
          placement: `${student.standardName} / ${student.divisionName}`,
          identifiers: `GR ${student.grNo ?? student.grPreview ?? 'Pending'} · Roll ${student.rollNo ?? 0}`,
          grNumberTask: student.grNo ?? student.grPreview ?? 'Not assigned',
          rollNumberTask: student.rollNo ?? 0,
          divisionTask: `${student.standardName} / ${student.divisionName}`,
          originalsPendingLabel,
          pendingWork: [...pendingTasks.map((task) => task.label), originalsPendingLabel]
            .filter(Boolean).join('; ') || setup.pendingText,
          studentLogin,
          guardianLogin,
          accounts: `Student: ${studentLogin.label} · Parent / guardian: ${guardianLogin.label}`,
          statusLabel: setupStatus.label,
          statusLabelColor: setupStatus.color,
          enrollmentStatusLabel: student.studentEnrollmentId ? 'Active' : 'Not active',
        };
      }),
    [rows, view, manualErrors, assignmentMessages, feeConfirmationErrors, feeAssignments, feeAssignmentsLoading]
  );

  const columns = useMemo<IColumn[]>(() => {
    const allColumns: IColumn[] = [
      {
        id: 'selection',
        label: '',
        width: 48,
        sticky: true,
        stickyPosition: 'left',
        isFilter: false,
        isSort: false,
        excludeFromExport: true,
        renderColumn: () => (
          <Checkbox
            checked={allStudentsSelected}
            indeterminate={someStudentsSelected}
            disabled={
              assignmentBusy ||
              selectionLocked ||
              manualEditing ||
              !rows.some(
                (row) =>
                  row.source === 'onboarding-case' &&
                  !row.studentEnrollmentId &&
                  ![4, 5, 6].includes(row.backendStatus ?? -1) &&
                  !['completed', 'cancelled', 'provisioning'].includes(row.status)
              )
            }
            onChange={onToggleAll}
            inputProps={{ 'aria-label': 'Select all visible students' }}
          />
        ),
        render: (_value, row) => (
          <Checkbox
            checked={selectedStudentIds.includes(String(row.id))}
            disabled={
              assignmentBusy ||
              selectionLocked ||
              manualEditing ||
              row.source !== 'onboarding-case' ||
              Boolean(row.studentEnrollmentId) ||
              [4, 5, 6].includes(row.backendStatus ?? -1) ||
              ['completed', 'cancelled', 'provisioning'].includes(row.status)
            }
            onChange={() => onToggleSelection(String(row.id))}
            inputProps={{ 'aria-label': `Select ${String(row.studentName)}` }}
          />
        ),
      },
      {
        id: 'studentName',
        label: 'Student',
        filterType: 'string',
        minWidth: 230,
        sticky: true,
        stickyPosition: 'left',
        stickyOnMobile: !['readiness', 'division', 'gr-number', 'roll-number'].includes(view),
        render: (value, row) => (
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0, py: 0.25 }}>
            <StudentPhotoAvatar
              studentId={row.studentId}
              alt={String(value)}
              lazy
              sx={{
                width: 36,
                height: 36,
                bgcolor: 'background.neutral',
                color: 'text.secondary',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {String(value)
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join('')
                .toUpperCase()}
            </StudentPhotoAvatar>
            <Stack spacing={0.25} sx={{ minWidth: 0 }}>
              {['readiness', 'division', 'gr-number', 'roll-number'].includes(view) ? (
                <Link
                  component="button"
                  type="button"
                  color="inherit"
                  underline="hover"
                  aria-label={`Review ${String(value)}`}
                  disabled={assignmentBusy}
                  onClick={() => onOpen(String(row.id))}
                  sx={{
                    p: 0,
                    justifyContent: 'flex-start',
                    minWidth: 0,
                    textAlign: 'left',
                    height: 'auto',
                    overflowWrap: 'anywhere',
                    typography: 'subtitle2',
                    '&:disabled': { color: 'text.disabled', pointerEvents: 'none' },
                  }}
                >
                  {value}
                </Link>
              ) : (
                <Typography variant="subtitle2">{value}</Typography>
              )}
              {row.grNo != null && row.grNo !== '' && (
                <Typography variant="caption" color="text.secondary" noWrap>
                  {row.grNo}
                </Typography>
              )}
            </Stack>
          </Stack>
        ),
      },
      {
        id: 'admissionRoute',
        label: 'Admission route',
        minWidth: 160,
        cellSx: { whiteSpace: 'normal' },
      },
      {
        id: 'placement',
        label: view === 'readiness' || assignmentView ? 'Class & Division' : 'Placement',
        minWidth: 160,
        filterType: 'enum',
        enumOptions: placementOptions,
        cellSx: { whiteSpace: 'normal' },
      },
      {
        id: 'pendingWork',
        label: 'Pending work',
        minWidth: 240,
        cellSx: { whiteSpace: 'normal' },
        render: (_value, row) => (
          <Stack spacing={0.5} alignItems="flex-start">
            {(row.pendingTasks.length > 0 || !row.originalsPendingLabel) && (
              <StudentPendingTasks
                studentName={row.studentName}
                tasks={row.pendingTasks}
                emptyText={row.setup.pendingText}
                disabled={assignmentBusy}
                onOpenTask={(nextView) => onOpenTask(String(row.id), nextView)}
              />
            )}
            {row.originalsPendingLabel && <Label color="warning">{row.originalsPendingLabel}</Label>}
          </Stack>
        ),
      },
      {
        id: 'identifiers',
        label: 'Identifiers',
        minWidth: 190,
        isFilter: false,
        render: (_value, row) => {
          const grText =
            row.grNo !== undefined && row.grNo !== null
              ? `GR: ${row.grNo}`
              : row.grPreview
                ? `GR: ${row.grPreview} (preview)`
                : 'GR: Pending';

          const rollText = `Roll: ${row.rollNo ?? 0}`;

          return (
            <Stack spacing={0.5} alignItems="flex-start">
              <Label
                variant="soft"
                color="default"
                sx={{
                  px: 0.75,
                  height: 22,
                  fontSize: 11,
                  fontWeight: 600,
                  borderRadius: 0.75,
                }}
              >
                {grText}
              </Label>
              <Label
                variant="soft"
                color="default"
                sx={{
                  px: 0.75,
                  height: 22,
                  fontSize: 11,
                  fontWeight: 600,
                  borderRadius: 0.75,
                }}
              >
                {rollText}
              </Label>
            </Stack>
          );
        },
      },
      {
        id: 'feesTask',
        label: 'Fee structure',
        minWidth: 170,
        sticky: true,
        stickyPosition: 'right',
        render: (value, row) => <Label color={row.feesTaskColor}>{value}</Label>,
      },
      {
        id: 'grNumberTask',
        label: 'GR number',
        minWidth: 180,
        isFilter: false,
        render: (_value, row) => {
          const hasCommittedValue = row.grNo !== undefined && row.grNo !== null;
          const value = hasCommittedValue ? row.grNo : row.grPreview;

          return (
            <Stack
              spacing={0.5}
              justifyContent="center"
              sx={{ width: 180, minHeight: 40, overflowWrap: 'anywhere' }}
            >
              {view === 'gr-number' && manualEditing && editableIds.includes(String(row.id)) ? (
                <ShakingTextField
                  error={Boolean(manualErrors[String(row.id)])}
                  animateOnError={false}
                >
                  <TextField
                    fullWidth
                    size="small"
                    label="GR number"
                    value={manualValues[String(row.id)] ?? ''}
                    disabled={assignmentBusy}
                    onChange={(event) => onManualChange?.(String(row.id), event.target.value)}
                    onBlur={() => onManualBlur?.(String(row.id))}
                    error={Boolean(manualErrors[String(row.id)])}
                    slotProps={{
                      htmlInput: { 'aria-label': `GR number for ${String(row.studentName)}` },
                    }}
                  />
                </ShakingTextField>
              ) : (
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <Typography variant="body2" fontWeight={hasCommittedValue ? 700 : 500}>
                    {hasCommittedValue && row.studentEnrollmentId && !row.grNumberLocked ? (
                      <CustomTooltip
                        title="This GR number was finalized at enrollment and is read-only in Student Enrollment."
                        describeChild
                      >
                        <Box component="span" tabIndex={0}>
                          {value}
                        </Box>
                      </CustomTooltip>
                    ) : (
                      (value ?? '—')
                    )}
                    {!hasCommittedValue && row.grPreview && ' (preview)'}
                  </Typography>
                  {hasCommittedValue && row.grNumberLocked && <NumberLock numberType="GR number" />}
                </Stack>
              )}
            </Stack>
          );
        },
      },
      {
        id: 'rollNumberTask',
        label: 'Roll number',
        minWidth: 150,
        filterType: 'number',
        render: (_value, row) => {
          const hasCommittedValue = row.rollNo !== undefined && row.rollNo !== null;
          const needsDivision = view === 'roll-number' && !hasCommittedValue && !row.divisionId;
          const canAssignDivision =
            onAssignDivision &&
            row.source === 'onboarding-case' &&
            !row.studentEnrollmentId &&
            ![4, 5, 6].includes(row.backendStatus ?? -1);

          return (
            <Stack
              spacing={0.5}
              justifyContent="center"
              sx={{ width: 150, minHeight: 40, overflowWrap: 'anywhere' }}
            >
              {view === 'roll-number' && manualEditing && editableIds.includes(String(row.id)) ? (
                <ShakingTextField
                  error={Boolean(manualErrors[String(row.id)])}
                  animateOnError={false}
                >
                  <NumericFormatCustom
                    fullWidth
                    size="small"
                    label="Roll number"
                    value={manualValues[String(row.id)] ?? ''}
                    placeholder="0"
                    disabled={assignmentBusy}
                    onValueChange={({ value }) => onManualChange?.(String(row.id), value)}
                    roundToWholeRupees={false}
                    prefix=""
                    thousandSeparator={false}
                    decimalScale={0}
                    isAllowed={({ floatValue }) =>
                      floatValue === undefined || floatValue <= 2147483647
                    }
                    onBlur={() => onManualBlur?.(String(row.id))}
                    error={Boolean(manualErrors[String(row.id)])}
                    slotProps={{
                      htmlInput: {
                        'aria-label': `Roll number for ${String(row.studentName)}`,
                        inputMode: 'numeric',
                      },
                    }}
                  />
                </ShakingTextField>
              ) : needsDivision ? (
                canAssignDivision ? (
                  <Link
                    component="button"
                    type="button"
                    color="inherit"
                    underline="always"
                    disabled={assignmentBusy}
                    onClick={() => onAssignDivision(String(row.id))}
                    sx={{ alignSelf: 'flex-start', textAlign: 'left', typography: 'body2' }}
                  >
                    Assign division first
                  </Link>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Assign division first
                  </Typography>
                )
              ) : (
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <Typography variant="body2" fontWeight={hasCommittedValue ? 700 : 500}>
                    {row.rollNo ?? 0}
                  </Typography>
                  {hasCommittedValue && row.rollNumberLocked && (
                    <NumberLock numberType="Roll number" />
                  )}
                </Stack>
              )}
            </Stack>
          );
        },
      },
      {
        id: 'divisionTask',
        label: 'Current placement',
        minWidth: 180,
        filterType: 'enum',
        enumOptions: placementOptions,
        render: (_value, row) => (
          <Stack
            spacing={0.5}
            justifyContent="center"
            sx={{ width: 180, minHeight: 40, overflowWrap: 'anywhere' }}
          >
            {view === 'division' &&
            (divisionEditorIds.includes(String(row.id)) ||
              (manualEditing && editableIds.includes(String(row.id)))) ? (
              <StudentSetupDivisionEditor
                caseId={String(row.id)}
                currentDivisionId={row.divisionId}
                studentName={String(row.studentName)}
                classDivisions={divisionChoices}
                autoFocus={String(row.id) === focusedDivisionStudentId}
                value={manualValues[String(row.id)] ?? row.divisionId ?? ''}
                disabled={assignmentBusy}
                onChange={(value) => onManualChange?.(String(row.id), String(value))}
                onBlur={() => onManualBlur?.(String(row.id))}
                error={Boolean(manualErrors[String(row.id)])}
              />
            ) : (
              <Stack direction="row" alignItems="center" spacing={0.5}>
                <Typography variant="body2" fontWeight={600}>
                  {row.standardName} / {row.divisionName || '—'}
                </Typography>
                {onChangeEnrolledDivision &&
                  row.studentId &&
                  row.studentEnrollmentId &&
                  row.divisionId &&
                  row.status !== 'cancelled' && (
                    <CustomTooltip title="Change division">
                      <IconButton
                        size="small"
                        aria-label={`Change division for ${String(row.studentName)}`}
                        aria-haspopup="dialog"
                        disabled={assignmentBusy}
                        onClick={(event) => {
                          event.stopPropagation();
                          onChangeEnrolledDivision(String(row.studentId));
                        }}
                      >
                        <Iconify icon={GlobalIcons.edit} width={18} />
                      </IconButton>
                    </CustomTooltip>
                  )}
              </Stack>
            )}
          </Stack>
        ),
      },
      {
        id: 'accounts',
        label: 'Account access',
        minWidth: 210,
        sticky: view === 'credentials',
        stickyPosition: 'right',
        render: (_value, row) => (
          <Stack spacing={0.5} alignItems="flex-start">
            {[
              { recipient: 'Student', status: row.studentLogin },
              { recipient: 'Guardian', status: row.guardianLogin },
            ].map(({ recipient, status }) => (
              <Stack key={recipient} direction="row" spacing={0.75} alignItems="center">
                <Typography variant="caption" color="text.secondary" sx={{ minWidth: 54 }}>
                  {recipient}
                </Typography>
                {status.color ? (
                  <Label variant="soft" color={status.color}>
                    {status.label}
                  </Label>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    {status.label}
                  </Typography>
                )}
              </Stack>
            ))}
          </Stack>
        ),
      },

      {
        id: 'assignmentStatus',
        label: 'Status',
        width: 140,
        minWidth: 140,
        isFilter: false,
        isSort: false,
        sticky: true,
        stickyPosition: 'right',
        render: (value, row) => <Label color={row.assignmentStatusColor}>{value}</Label>,
      },
      {
        id: 'enrollmentStatusLabel',
        label: 'Enrollment status',
        width: 145,
        minWidth: 145,
        isFilter: false,
        isSort: false,
        render: (_value, row) => (
          <Label variant="soft" color={row.studentEnrollmentId ? 'success' : 'default'}>
            {row.enrollmentStatusLabel}
          </Label>
        ),
      },
      {
        id: 'statusLabel',
        label: 'Setup status',
        width: 156,
        minWidth: 156,
        filterType: 'enum',
        enumOptions: [
          ...studentSetupStatusOptions.map(({ label }) => ({
            label,
            value: label,
          })),
          { label: 'Cancelled', value: 'Cancelled' },
        ],
        sticky: true,
        stickyPosition: 'right',
        stickyOnMobile: false,
        render: (_value, row) => (
          <Label variant="soft" color={row.statusLabelColor}>
            {row.statusLabel}
          </Label>
        ),
      },
      {
        id: 'actions',
        align: 'left',
        label: view === 'readiness' ? 'Action' : 'Actions',
        width: view === 'readiness' ? 180 : 88,
        minWidth: view === 'readiness' ? 180 : 88,
        isFilter: false,
        isSort: false,
        excludeFromExport: true,
        sticky: true,
        stickyPosition: 'right',
        render: (_value, row: IData) =>
          view === 'readiness' ? (
            <Button
              size="small"
              color="inherit"
              variant={row.setup.action.primary ? 'contained' : 'outlined'}
              aria-label={`${row.setup.action.label} for ${row.studentName}`}
              disabled={assignmentBusy}
              onClick={(event) => {
                event.stopPropagation();
                if (row.setup.action.view) onOpenTask(String(row.id), row.setup.action.view);
                else onOpen(String(row.id));
              }}
              sx={{ width: 1, whiteSpace: 'nowrap' }}
            >
              {row.setup.action.label}
            </Button>
          ) : (
            <Tooltip title={`Review ${String(row.studentName)}`}>
              <IconButton
                aria-label={`Review ${String(row.studentName)}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (view === 'fees' || view === 'credentials') onOpenTask(String(row.id), view);
                  else onOpen(String(row.id));
                }}
                sx={{ color: 'text.secondary' }}
              >
                <Iconify icon={GlobalIcons.eye} width={20} />
              </IconButton>
            </Tooltip>
          ),
      },
    ];

    const visibleColumns: Record<StudentSetupView, string[]> = {
      readiness: [
        'selection',
        'studentName',
        'admissionRoute',
        'placement',
        'pendingWork',
        'identifiers',
        'accounts',
        'enrollmentStatusLabel',
        'statusLabel',
        'actions',
      ],
      'gr-number': ['selection', 'studentName', 'placement', 'grNumberTask', 'assignmentStatus'],
      'roll-number': [
        'selection',
        'studentName',
        'placement',
        'rollNumberTask',
        'assignmentStatus',
      ],
      division: ['selection', 'studentName', 'divisionTask', 'rollNumberTask', 'assignmentStatus'],
      fees: ['selection', 'studentName', 'placement', 'feesTask', 'actions'],
      credentials: ['selection', 'studentName', 'placement', 'accounts', 'actions'],
    };

    const filterableColumns = new Set(['studentName', 'statusLabel']);
    filterableColumns.add('rollNumberTask');
    if (placementOptions.length > 0) {
      filterableColumns.add('placement');
      filterableColumns.add('divisionTask');
    }

    return allColumns
      .filter(
        (column) =>
          visibleColumns[view].includes(column.id) &&
          (column.id !== 'selection' || (showSelection && assignmentView))
      )
      .map((column) => ({
        ...column,
        defaultHidden:
          (view === 'readiness' &&
            ['admissionRoute', 'identifiers', 'accounts'].includes(column.id)) ||
          (view === 'division' && column.id === 'rollNumberTask'),
        isSort: column.id in studentSetupSortFields,
        isFilter: filterableColumns.has(column.id),
      }));
  }, [
    allStudentsSelected,
    onOpen,
    onOpenTask,
    onToggleAll,
    onToggleSelection,
    placementOptions,
    rows,
    selectedStudentIds,
    someStudentsSelected,
    showSelection,
    divisionEditorIds,
    divisionChoices,
    focusedDivisionStudentId,
    onAssignDivision,
    onChangeEnrolledDivision,
    manualEditing,
    editableIds,
    manualValues,
    manualErrors,
    onManualChange,
    onManualBlur,
    assignmentBusy,
    selectionLocked,
    view,
    assignmentView,
  ]);

  return (
    <CustomizableTable
      key={view === 'readiness' ? 'setup-status' : 'assignment'}
      tableId={tableId}
      tableTitle={tableTitle}
      exportLabel="Export"
      columns={columns}
      data={tableData}
      isLoading={isLoading}
      isRefreshing={isRefreshing}
      isFilter
      isSearch
      serverSide={isServerBacked}
      serverSidePagination={isServerBacked}
      serverSideSearch={isServerBacked}
      serverSideFilter={isServerBacked}
      serverSideSort={isServerBacked}
      serverSideSortMode="single"
      filters={columnFilters}
      onServerFilter={onColumnFilterChange}
      sorts={sorts}
      onServerSort={(_column, nextSorts) => onSortChange(nextSorts)}
      totalCount={totalCount}
      page={page - 1}
      rowsPerPage={rowsPerPage}
      searchTerm={searchTerm}
      toolbarFilters={toolbarFilters}
      rowsPerPageOptions={[10, 25, 100]}
      onServerPagination={onPaginationChange}
      onServerSearch={onSearchChange}
      noDataText={
        <Stack component="span" alignItems="center" spacing={1}>
          <Box component="span">{noDataText}</Box>
          {noDataDescription && (
            <Typography component="span" variant="caption" color="text.secondary">
              {noDataDescription}
            </Typography>
          )}
          {onClearWorklistFilters && (
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              onClick={onClearWorklistFilters}
            >
              Clear filters
            </Button>
          )}
        </Stack>
      }
      errorContent={
        isError ? (
          <StudentFeedback
            notificationKey="STU-1055"
            presentation="toast"
            severity="error"
            toastAction={
              <Button color="inherit" onClick={onRetry}>
                Retry
              </Button>
            }
          >
            The student setup list could not be loaded. Refresh the page.
          </StudentFeedback>
        ) : undefined
      }
      searchFieldProps={{
        placeholder: 'Search students...',
      }}
      wrapperProps={{ sx: { minWidth: 0, minHeight: { xs: 360, md: 0 }, flex: 1 } }}
      tableContainerProps={{ sx: { minWidth: 0, minHeight: 0, height: 1 } }}
    />
  );
}
