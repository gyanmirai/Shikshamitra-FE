'use client';

import type { RootState } from 'src/redux/store';
import type { IData, IColumn, IParams } from 'src/components/customizabaleTable/types';
import type {
  House,
  HouseStudent,
  HouseDivision,
} from 'src/redux/student/house-management/house-management-types';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { useRef, useState, useEffect } from 'react';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { usePopover, CustomPopover } from 'src/components/custom-popover';
import { studentPaths, studentPermissions } from 'src/constants/student-menu';
import { useStudentAcademicScope } from 'src/hooks/use-student-academic-scope';
import { SubjectColorIndicator } from 'src/components/subject-color/SubejctColor';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { Box, Tab, Card, Link, Alert, Stack, Button, Checkbox, Typography } from '@mui/material';
import {
  useStudentSetupEmbedding,
  StudentSetupManagerHeader as CustomBreadcrumbs,
} from 'src/screens/student/setup/embedding';
import {
  useGetManagedHousesQuery,
  useGetHouseStudentsQuery,
  useGetHouseDivisionsQuery,
  useSetHouseLeaderMutation,
  useSetDivisionLeaderMutation,
  useLazyGetHouseDivisionsQuery,
  useCreateManagedHouseMutation,
  useUpdateManagedHouseMutation,
  useDeleteManagedHouseMutation,
  useCommitHouseAssignmentMutation,
  usePreviewHouseAssignmentMutation,
} from 'src/redux/student/house-management/house-management-api';

import { HousePicker } from './house-pickers';
import HouseFormDialog from './house-form-dialog';
import HouseLogoAvatar from './house-logo-avatar';
import HouseMembersDrawer from './house-members-drawer';
import DivisionLeaderDialog from './division-leader-dialog';
import HouseRowLeaderDialog from './house-row-leader-dialog';
import HouseAssignmentDialog from './house-assignment-dialog';
import { recordsQueryUrl } from '../records/records-url-state';
import StudentPhotoAvatar from '../components/student-photo-avatar';
import { studentAcademicFilterRowSx } from '../student-academic-filter-layout';
import { houseWorkspaceState, selectionForContext } from './house-management-model';

import type { HouseWorkspace } from './house-management-model';

type Session =
  | { kind: 'house'; house?: House }
  | { kind: 'members'; house: House }
  | { kind: 'houseLeader'; student: HouseStudent & { houseId: string } }
  | {
      kind: 'divisionLeader';
      student: HouseStudent & { divisionId: string };
      reviewed?: HouseDivision;
    }
  | {
      kind: 'assignment';
      ids: string[];
      assignedIds: string[];
      canAssignEntireDivision: boolean;
      initialMode: 'assign' | 'remove';
    }
  | { kind: 'delete'; house: House };

function classDivisionLabel(standardName: string, divisionName?: string | null) {
  return divisionName ? `${standardName} / ${divisionName}` : standardName;
}

const classDivisionValue = (value: unknown, row: IData) =>
  classDivisionLabel(String(value ?? '—'), row.divisionName);

function StudentLeaderIcon({
  title,
  icon,
  color,
}: {
  title: string;
  icon: 'mdi:crown' | 'mdi:account-tie-hat-outline';
  color: 'success' | 'info';
}) {
  return (
    <CustomTooltip title={title} placement="right" arrow>
      <Box
        component="span"
        role="img"
        tabIndex={0}
        aria-label={title}
        sx={(theme) => ({
          display: 'inline-flex',
          alignItems: 'center',
          flexShrink: 0,
          color: theme.vars.palette[color].dark,
          borderRadius: 0.5,
          ...theme.applyStyles('dark', { color: theme.vars.palette[color].light }),
          '&:focus-visible': {
            outline: '2px solid',
            outlineColor: 'primary.main',
            outlineOffset: 2,
          },
        })}
      >
        <Iconify icon={icon} width={16} aria-hidden />
      </Box>
    </CustomTooltip>
  );
}

export default function HouseManagement({
  workspace = 'operations',
}: {
  workspace?: HouseWorkspace;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const routeParams = useSearchParams();
  const { embedded } = useStudentSetupEmbedding();
  const [embeddedQuery, setEmbeddedQuery] = useState('');
  const params = embedded ? new URLSearchParams(embeddedQuery) : routeParams;
  const currentQuery = params.toString();
  const state = houseWorkspaceState(new URLSearchParams(currentQuery), workspace);
  const isHouseTab = state.tab === 'houses';
  const isAssignment = state.tab === 'assign';
  const academic = useStudentAcademicScope();
  const permissions = useSelector((store: RootState) => store.auth.permissions);
  const canManage = hasGrantedPermission(
    permissions,
    studentPermissions.records.manageHouseManagement
  );
  const canDelete = hasGrantedPermission(
    permissions,
    studentPermissions.records.deleteHouseManagement
  );
  const canViewProfile = hasGrantedPermission(permissions, studentPermissions.records.studentList);
  const requestedBoard = params.get('board');
  const requestedMedium = params.get('medium');
  const board = requestedBoard
    ? academic.boards.find((item) => item.id === requestedBoard)
    : academic.currentBoard;
  const mediums = board?.educationMediums ?? [];
  // A board change leaves the medium empty until the user chooses one for that board.
  const selectedMediumId =
    requestedMedium ?? (requestedBoard ? undefined : academic.currentMedium?.id);
  const medium = mediums.find((item) => item.id === selectedMediumId);
  const mediumId = medium?.id ?? '';
  const standards = medium?.educationMediumStages.flatMap((stage) => stage.standards) ?? [];
  const requestedClass = params.get('class');
  const standard =
    standards.find((item) => item.id === requestedClass) ??
    standards.find((item) => item.divisions?.length) ??
    standards[0];
  const standardId = standard?.id ?? '';
  const divisions = standard?.divisions ?? [];
  const requestedDivision = standardId === requestedClass ? params.get('division') : null;
  const division = divisions.find((item) => item.id === requestedDivision) ?? divisions[0];
  const divisionId = division?.id ?? '';
  const houseId = params.get('house') ?? '';
  const unassignedOnly = params.get('assignment') === 'unassigned';
  const validScope = Boolean(medium);
  const awaitingMedium = Boolean(board && requestedBoard && !requestedMedium);
  const hasSelectedDivision = Boolean(divisionId);
  const ready =
    validScope && (isHouseTab || hasSelectedDivision) && !academic.isLoading && !academic.isError;
  const input = {
    academicMediumId: mediumId,
    filter: state.search,
    sorting: state.sorting,
    skipCount: state.page * state.pageSize,
    maxResultCount: state.pageSize,
  };
  const houses = useGetManagedHousesQuery(input, { skip: !ready || !isHouseTab });
  const students = useGetHouseStudentsQuery(
    {
      ...input,
      standardId: standardId || undefined,
      divisionId: divisionId || undefined,
      houseId: unassignedOnly ? undefined : houseId || undefined,
      unassignedOnly: unassignedOnly || undefined,
    },
    { skip: !ready || isHouseTab }
  );
  const assignmentDivision = useGetHouseDivisionsQuery(
    { academicMediumId: mediumId, divisionId, maxResultCount: 1 },
    {
      skip:
        !ready ||
        !isAssignment ||
        !canManage ||
        !hasSelectedDivision ||
        (students.currentData?.totalCount ?? 0) <= state.pageSize,
    }
  );
  const query = isHouseTab ? houses : students;
  const rows = ready ? (query.currentData?.items ?? []) : [];
  const divisionAssignmentScope = assignmentDivision.currentData?.items.find(
    (row) => row.id === divisionId && row.canManage
  );
  const divisionStudentCount = assignmentDivision.isError
    ? 0
    : (divisionAssignmentScope?.studentCount ?? 0);
  const mediumCanManage = houses.currentData?.canManage === true;
  const [createHouse] = useCreateManagedHouseMutation();
  const [updateHouse] = useUpdateManagedHouseMutation();
  const [deleteHouse, deleting] = useDeleteManagedHouseMutation();
  const [previewAssignment] = usePreviewHouseAssignmentMutation();
  const [commitAssignment] = useCommitHouseAssignmentMutation();
  const [setHouseLeader] = useSetHouseLeaderMutation();
  const [setDivisionLeader] = useSetDivisionLeaderMutation();
  const [loadDivisionLeader] = useLazyGetHouseDivisionsQuery();
  const [session, setSession] = useState<{ context: string; value: Session } | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const houseFilterPopover = usePopover();
  const houseFilterName = params.get('houseName') || 'Selected house';
  const houseFilters: IParams['filters'] =
    houseId || unassignedOnly
      ? [
          {
            column: 'houseName',
            type: 'equals',
            valueType: 'enum',
            value: unassignedOnly ? 'unassigned' : houseId,
            label: 'House',
            displayValue: unassignedOnly ? 'Unassigned' : houseFilterName,
          },
        ]
      : [];
  const context = JSON.stringify([
    academic.currentYear?.id,
    mediumId,
    academic.scopeRevision,
    state.tab,
    standardId,
    divisionId,
    houseId,
    unassignedOnly,
    state.search,
    state.sorting,
    state.pageSize,
    canManage,
    canDelete,
  ]);
  const [selection, setSelection] = useState<{
    context: string;
    ids: string[];
    assignedIds?: string[];
    assignedIdsByPage?: Record<number, string[]>;
  }>({ context, ids: [] });
  const selected =
    canManage && isAssignment && hasSelectedDivision && ready && !query.isError
      ? selectionForContext(selection, context)
      : [];
  const currentSession = session?.context === context ? session.value : null;
  const pendingDivisionReview =
    currentSession?.kind === 'divisionLeader' && !currentSession.reviewed ? currentSession : null;
  useEffect(() => {
    setSession((previous) => (previous?.context === context ? previous : null));
  }, [context]);
  useEffect(() => {
    if (!pendingDivisionReview || !ready) return undefined;
    let active = true;
    const { divisionId: targetDivisionId } = pendingDivisionReview.student;
    const review = async () => {
      try {
        const result = await loadDivisionLeader(
          { academicMediumId: mediumId, divisionId: targetDivisionId, maxResultCount: 1 },
          false
        ).unwrap();
        if (!active) return;
        const reviewed = result.items.find((item) => item.id === targetDivisionId);
        setSession((previous) => {
          if (previous?.value !== pendingDivisionReview) return previous;
          return reviewed ? { ...previous, value: { ...pendingDivisionReview, reviewed } } : null;
        });
        if (!reviewed) {
          shikshaMitraToast.error({
            message: 'This division is unavailable. Refresh the student list and try again.',
          });
        }
      } catch {
        if (!active) return;
        setSession((previous) => (previous?.value === pendingDivisionReview ? null : previous));
        shikshaMitraToast.error({
          message: 'Could not load the division leader. Try the row action again.',
        });
      }
    };
    review();
    return () => {
      active = false;
    };
  }, [pendingDivisionReview, ready, mediumId, loadDivisionLeader]);
  const previousData = useRef<{ context: string; page: number; data: unknown } | null>(null);
  useEffect(() => {
    if (academic.isError || query.isError) {
      setSelection({ context, ids: [] });
      return;
    }
    setSelection((previous) => (previous.context === context ? previous : { context, ids: [] }));
    if (!query.currentData || query.isFetching) return;
    const previous = previousData.current;
    if (
      previous?.context === context &&
      previous.page === state.page &&
      previous.data !== query.currentData
    ) {
      setSelection({ context, ids: [] });
    }
    previousData.current = { context, page: state.page, data: query.currentData };
  }, [context, state.page, query.currentData, query.isFetching, query.isError, academic.isError]);
  const settledTotal =
    !query.isFetching && !query.isError ? query.currentData?.totalCount : undefined;
  useEffect(() => {
    if (!ready || settledTotal === undefined) return;
    if (embedded) {
      const lastPage = Math.max(0, Math.ceil(settledTotal / state.pageSize) - 1);
      if (state.page > lastPage)
        setEmbeddedQuery(
          new URL(
            recordsQueryUrl(pathname, currentQuery, { page: lastPage || undefined }),
            'https://local.invalid'
          ).search.slice(1)
        );
      return;
    }
    const lastPage = Math.max(0, Math.ceil(settledTotal / state.pageSize) - 1);
    if (state.page > lastPage)
      router.replace(recordsQueryUrl(pathname, currentQuery, { page: lastPage || undefined }), {
        scroll: false,
      });
  }, [ready, settledTotal, state.page, state.pageSize, router, pathname, currentQuery, embedded]);
  const update = (changes: Record<string, string | number | undefined>) => {
    const url = recordsQueryUrl(pathname, currentQuery, changes);
    if (embedded) {
      setEmbeddedQuery(new URL(url, 'https://local.invalid').search.slice(1));
      return;
    }
    if (url !== `${pathname}${currentQuery ? `?${currentQuery}` : ''}`)
      router.push(url, { scroll: false });
  };
  const clearHouseFilter = () =>
    update({ house: undefined, houseName: undefined, assignment: undefined, page: undefined });
  const open = (value: Session) => {
    setDeleteError('');
    setSession({ context, value });
  };
  const success = (message: string) => {
    shikshaMitraToast.success({ message });
    setSelection({ context, ids: [] });
  };
  const toggle = (studentsToSelect: HouseStudent[], checked: boolean, wholePage = false) => {
    if (
      !canManage ||
      !isAssignment ||
      !hasSelectedDivision ||
      !ready ||
      query.isFetching ||
      query.isError
    )
      return;
    setSelection((previous) => {
      const next = new Set(selectionForContext(previous, context));
      const assignedIds = new Set(previous.context === context ? previous.assignedIds : []);
      const assignedIdsByPage =
        previous.context === context ? { ...previous.assignedIdsByPage } : {};
      studentsToSelect.forEach((student) => {
        if (!checked) {
          next.delete(student.enrollmentId);
          assignedIds.delete(student.enrollmentId);
        } else if (next.size < 500) {
          next.add(student.enrollmentId);
          if (student.houseId) assignedIds.add(student.enrollmentId);
        }
      });
      if (!checked && (wholePage || studentsToSelect.some((student) => !student.houseId))) {
        delete assignedIdsByPage[state.page];
      }
      if (
        wholePage &&
        checked &&
        studentsToSelect.some((student) => !student.houseId) &&
        studentsToSelect.every((student) => next.has(student.enrollmentId))
      ) {
        assignedIdsByPage[state.page] = visibleStudents
          .filter((student) => student.houseId)
          .map((student) => student.enrollmentId);
      }
      return { context, ids: [...next], assignedIds: [...assignedIds], assignedIdsByPage };
    });
  };
  const name = (student: HouseStudent, variant: 'body2' | 'subtitle1' = 'body2') =>
    canViewProfile ? (
      <Link
        component={RouterLink}
        color="inherit"
        underline="hover"
        href={`${studentPaths.records.studentList}?student=${encodeURIComponent(student.studentId)}`}
        sx={{ typography: variant, fontWeight: 'fontWeightSemiBold', overflowWrap: 'anywhere' }}
      >
        {student.studentName}
      </Link>
    ) : (
      <Typography
        component="span"
        variant={variant}
        sx={{ fontWeight: 'fontWeightSemiBold', overflowWrap: 'anywhere' }}
      >
        {student.studentName}
      </Typography>
    );
  const leader = (
    student: HouseStudent | null | undefined,
    canManageRole: boolean,
    variant: 'body2' | 'subtitle1' = 'body2'
  ) =>
    student ? (
      name(student, variant)
    ) : canManageRole ? (
      <Label color="default" sx={{ typography: 'caption', height: 22 }}>
        Not assigned
      </Label>
    ) : (
      <Typography component="span" variant="body2" color="text.disabled">
        Not available
      </Typography>
    );
  const disabled = !ready || query.isFetching || query.isError;
  const membershipSelectionDisabled = disabled || !hasSelectedDivision;
  const houseColumns: IColumn[] = [
    {
      id: 'name',
      label: 'House',
      isSort: true,
      isFilter: true,
      filterType: 'string',
      minWidth: 145,
      render: (_, row) => (
        <Stack direction="row" spacing={1} alignItems="center">
          <SubjectColorIndicator color={row.color} />
          <HouseLogoAvatar name={String(row.name)} logoUrl={row.logoUrl} />
          <Typography
            variant="body2"
            sx={{ fontWeight: 'fontWeightSemiBold', overflowWrap: 'anywhere' }}
          >
            {row.name}
          </Typography>
        </Stack>
      ),
    },
    {
      id: 'memberCount',
      label: 'Visible students',
      minWidth: 120,
      isFilter: true,
      filterType: 'number',
      render: (value, data) => (
        <Button
          size="small"
          color="primary"
          aria-label={`View students in ${data.name}`}
          onClick={() => open({ kind: 'members', house: data as House })}
          sx={{ minWidth: 32, fontVariantNumeric: 'tabular-nums' }}
        >
          {value ?? 0}
        </Button>
      ),
    },
    {
      id: 'leader',
      label: 'House leader',
      minWidth: 160,
      isFilter: false,
      render: (_, row) => leader(row.leader, row.canManage),
      exportValue: (_, row) => row.leader?.studentName ?? null,
    },
    {
      id: 'description',
      label: 'Description',
      minWidth: 200,
      isFilter: true,
      filterType: 'string',
      render: (value) => value || '—',
    },
    ...(canManage || canDelete
      ? [
          {
            id: 'actions',
            label: 'Actions',
            align: 'right',
            minWidth: 100,
            excludeFromExport: true,
            isSort: false,
            isFilter: false,
            sticky: true,
            stickyPosition: 'right',
            render: (_, data) => {
              const row = data as House;
              return (
                <AdaptiveThreeDotsActions
                  directActionLimit={2}
                  collapseOnOverflow={false}
                  moreLabel={`More actions for ${row.name}`}
                  actions={[
                    ...(canManage
                      ? [
                          {
                            id: 'edit',
                            label: 'Edit',
                            ariaLabel: `Edit ${row.name}`,
                            icon: GlobalIcons.edit,
                            disabled: disabled || !row.canManage,
                            tooltip: !row.canManage ? 'Full house scope is required.' : undefined,
                            onClick: () => open({ kind: 'house', house: row }),
                          },
                        ]
                      : []),
                    ...(canDelete
                      ? [
                          {
                            id: 'delete',
                            label: 'Delete',
                            ariaLabel: `Delete ${row.name}`,
                            icon: GlobalIcons.delete,
                            color: 'error.main',
                            disabled: disabled || !row.canManage || row.memberCount > 0,
                            tooltip:
                              row.memberCount > 0
                                ? 'Remove all students before deleting this house.'
                                : !row.canManage
                                  ? 'Full house scope is required.'
                                  : undefined,
                            onClick: () => open({ kind: 'delete', house: row }),
                          },
                        ]
                      : []),
                  ]}
                />
              );
            },
          } as IColumn,
        ]
      : []),
  ];
  const visibleStudents = students.currentData?.items ?? [];
  const unassignedOnPage = visibleStudents.filter((row) => !row.houseId);
  const pageSelection = unassignedOnPage.length ? unassignedOnPage : visibleStudents;
  const currentPageSelected =
    pageSelection.length > 0 && pageSelection.every((row) => selected.includes(row.enrollmentId));
  const removeSelected =
    selected.length > 0 && selected.every((id) => selection.assignedIds?.includes(id));
  const canAssignEntireDivision =
    currentPageSelected &&
    !membershipSelectionDisabled &&
    !assignmentDivision.isFetching &&
    (students.currentData?.totalCount ?? 0) > state.pageSize &&
    divisionStudentCount > selected.length;
  const studentColumns: IColumn[] = [
    ...(canManage && isAssignment && hasSelectedDivision
      ? [
          {
            id: 'selected',
            label: (
              <Checkbox
                size="small"
                inputProps={{
                  'aria-label':
                    unassignedOnPage.length || !pageSelection.length
                      ? 'Select unassigned students on this page'
                      : 'Select students on this page',
                }}
                checked={currentPageSelected}
                indeterminate={
                  !currentPageSelected &&
                  pageSelection.some((row) => selected.includes(row.enrollmentId))
                }
                disabled={membershipSelectionDisabled || !pageSelection.length}
                onChange={(_, checked) => toggle(pageSelection, checked, true)}
              />
            ),
            width: 60,
            excludeFromExport: true,
            render: (_: unknown, row: HouseStudent) => (
              <Checkbox
                size="small"
                inputProps={{ 'aria-label': `Select ${row.studentName}` }}
                checked={selected.includes(row.enrollmentId)}
                disabled={
                  membershipSelectionDisabled ||
                  (!selected.includes(row.enrollmentId) && selected.length >= 500)
                }
                onChange={(_event, checked) => toggle([row], checked)}
              />
            ),
          } as IColumn,
        ]
      : []),
    {
      id: 'studentName',
      label: 'Student',
      isSort: true,
      isFilter: true,
      filterType: 'string',
      minWidth: 220,
      width: '34%',
      render: (_, data) => {
        const row = data as HouseStudent;
        return (
          <Stack direction="row" spacing={1} alignItems="center">
            <StudentPhotoAvatar
              studentId={row.studentId}
              alt={row.studentName}
              lazy
              sx={{
                width: 32,
                height: 32,
                flexShrink: 0,
                bgcolor: 'background.neutral',
                color: 'text.secondary',
                fontSize: 12,
              }}
            >
              {String(row.studentName)
                .split(' ')
                .filter(Boolean)
                .map((part) => part.charAt(0))
                .join('')
                .slice(0, 2)
                .toUpperCase() || '—'}
            </StudentPhotoAvatar>
            <Stack
              component="span"
              direction="row"
              gap={0.75}
              alignItems="center"
              sx={{ minWidth: 0 }}
            >
              {name(row)}
              {row.isHouseLeader && (
                <StudentLeaderIcon
                  title={row.houseName ? `House leader · ${row.houseName}` : 'House leader'}
                  icon="mdi:crown"
                  color="success"
                />
              )}
              {row.isDivisionLeader && (
                <StudentLeaderIcon
                  title={`Division leader · ${classDivisionLabel(row.standardName, row.divisionName)}`}
                  icon="mdi:account-tie-hat-outline"
                  color="info"
                />
              )}
            </Stack>
          </Stack>
        );
      },
    },
    {
      id: 'admissionNumber',
      label: 'GR number',
      minWidth: 140,
      isSort: false,
      isFilter: true,
      filterType: 'string',
      render: (value) => value || '—',
    },
    {
      id: 'standardName',
      label: 'Class / Division',
      isSort: true,
      isFilter: true,
      filterType: 'string',
      minWidth: 140,
      render: classDivisionValue,
      filterValue: classDivisionValue,
      exportValue: classDivisionValue,
    },
    {
      id: 'rollNumber',
      label: 'Roll number',
      minWidth: 100,
      isFilter: true,
      filterType: 'number',
      render: (value) => (
        <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {value ?? '—'}
        </Typography>
      ),
    },
    {
      id: 'houseName',
      label: 'House',
      isSort: true,
      isFilter: ready,
      onFilterClick: houseFilterPopover.onOpen,
      minWidth: 140,
      render: (_value, row) =>
        row.houseName ? (
          <Typography variant="body2">{row.houseName}</Typography>
        ) : (
          <Label color="default" sx={{ typography: 'caption', height: 22 }}>
            Unassigned
          </Label>
        ),
    },
  ];
  const leaderActions: IColumn = {
    id: 'actions',
    label: 'Actions',
    align: 'right',
    width: 100,
    sticky: true,
    stickyPosition: 'right',
    isSort: false,
    isFilter: false,
    excludeFromExport: true,
    render: (_, data) => {
      const row = data as HouseStudent;
      const houseStudent = row.houseId ? { ...row, houseId: row.houseId } : undefined;
      const divisionStudent = row.divisionId ? { ...row, divisionId: row.divisionId } : undefined;
      if (!houseStudent && !divisionStudent) return '—';
      return (
        <AdaptiveThreeDotsActions
          directActionLimit={2}
          sx={{ justifyContent: 'flex-end' }}
          actions={[
            ...(houseStudent
              ? [
                  {
                    id: 'house-leader',
                    label: row.isHouseLeader ? 'Remove house leader' : 'Assign house leader',
                    ariaLabel: row.isHouseLeader
                      ? `Remove ${row.studentName} as house leader`
                      : `Assign ${row.studentName} as house leader`,
                    icon: 'mdi:crown-outline',
                    disabled,
                    onClick: () => open({ kind: 'houseLeader', student: houseStudent }),
                  },
                ]
              : []),
            ...(divisionStudent
              ? [
                  {
                    id: 'division-leader',
                    label: row.isDivisionLeader
                      ? 'Remove division leader'
                      : 'Assign division leader',
                    ariaLabel: row.isDivisionLeader
                      ? `Remove ${row.studentName} as division leader`
                      : `Assign ${row.studentName} as division leader`,
                    icon: 'mdi:account-tie-hat-outline',
                    disabled,
                    loading: pendingDivisionReview?.student.enrollmentId === row.enrollmentId,
                    onClick: () => open({ kind: 'divisionLeader', student: divisionStudent }),
                  },
                ]
              : []),
          ]}
        />
      );
    },
  };
  const tableTitle = isHouseTab ? 'Houses' : isAssignment ? 'Assign House' : 'Assign Leaders';
  const columns = isHouseTab
    ? houseColumns
    : [
        ...studentColumns.map((column) => ({
          ...column,
          isFilter: column.id === 'houseName' && ready,
        })),
        ...(canManage && !isAssignment ? [leaderActions] : []),
      ];
  const mediumPrompt = mediums.length
    ? 'Select a medium to view records.'
    : 'No mediums are available for this board.';
  const tableError = academic.isError
    ? 'Academic scope could not be loaded. Refresh the page and try again.'
    : !validScope && !academic.isLoading && !awaitingMedium
      ? 'Choose an available board and medium.'
      : ready && query.isError
        ? parseApiProblemDetail(query.error).detail
        : undefined;
  return (
    <Box
      sx={{
        height: { xs: 'auto', md: 1 },
        minHeight: 0,
        minWidth: 0,
        flexShrink: { xs: 0, md: 1 },
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      <CustomBreadcrumbs
        editorOpen={Boolean(currentSession)}
        busy={deleting.isLoading}
        heading={isHouseTab ? 'Create House' : 'House Management'}
        description={
          isHouseTab
            ? 'Create and manage houses for the selected medium.'
            : 'Assign students to houses and manage House and Division leaders.'
        }
        descriptionDisplay="tooltip"
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Student Records', href: studentPaths.records.root },
          ...(isHouseTab
            ? [{ name: 'Settings' }, { name: 'Create House' }]
            : [{ name: 'House Management' }]),
        ]}
        action={
          canManage && isHouseTab ? (
            <Button
              size="small"
              variant="contained"
              color="inherit"
              disabled={disabled || !mediumCanManage}
              onClick={() => open({ kind: 'house' })}
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
            >
              Create house
            </Button>
          ) : undefined
        }
      />
      {!isHouseTab && (
        <Card
          variant="outlined"
          sx={{
            borderRadius: 2,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            flexShrink: 0,
            display: 'flex',
            flexDirection: { xs: 'column', lg: 'row' },
            alignItems: { xs: 'stretch', lg: 'center' },
            minWidth: 0,
          }}
        >
          <CustomTabs
            value={state.tab}
            variant="scrollable"
            scrollButtons="auto"
            guardUnsavedChanges={false}
            onChange={
              embedded
                ? (_, tab: string) =>
                    !currentSession &&
                    update({ tab, search: undefined, sort: undefined, page: undefined })
                : undefined
            }
            aria-label="House management sections"
            sx={{ bgcolor: 'transparent', flex: '1 1 auto', minWidth: 0 }}
          >
            <Tab
              value="assign"
              component={embedded ? 'button' : RouterLink}
              href={
                embedded
                  ? undefined
                  : recordsQueryUrl(pathname, currentQuery, {
                      tab: 'assign',
                      search: undefined,
                      sort: undefined,
                      page: undefined,
                    })
              }
              id="house-management-tab-assign"
              aria-controls="house-management-panel"
              label="Assign House"
              icon={<Iconify icon={GlobalIcons.building} />}
              iconPosition="start"
            />
            <Tab
              value="divisions"
              component={embedded ? 'button' : RouterLink}
              href={
                embedded
                  ? undefined
                  : recordsQueryUrl(pathname, currentQuery, {
                      tab: 'divisions',
                      search: undefined,
                      sort: undefined,
                      page: undefined,
                    })
              }
              id="house-management-tab-divisions"
              aria-controls="house-management-panel"
              label="Assign Leaders"
              icon={<Iconify icon="mdi:account-switch-outline" />}
              iconPosition="start"
            />
          </CustomTabs>
          {canManage && isAssignment && (
            <Stack
              role="toolbar"
              aria-label="House membership actions"
              direction="row"
              gap={1}
              flexWrap="wrap"
              alignItems="center"
              justifyContent="flex-end"
              sx={{ p: 1, ml: 'auto', minWidth: 0 }}
            >
              <Button
                size="small"
                variant="contained"
                color="inherit"
                disabled={!selected.length || membershipSelectionDisabled}
                startIcon={
                  <Iconify icon={removeSelected ? GlobalIcons.delete : GlobalIcons.assigned} />
                }
                onClick={() =>
                  open({
                    kind: 'assignment',
                    ids: selected,
                    assignedIds: [
                      ...new Set([
                        ...(selection.assignedIds ?? []),
                        ...Object.values(selection.assignedIdsByPage ?? {}).flat(),
                      ]),
                    ],
                    canAssignEntireDivision,
                    initialMode: removeSelected ? 'remove' : 'assign',
                  })
                }
              >
                {removeSelected ? 'Remove' : 'Assign or move'}
              </Button>
            </Stack>
          )}
        </Card>
      )}
      <Card
        variant="outlined"
        sx={{
          px: isHouseTab ? 2 : 1,
          py: isHouseTab ? 1.25 : 1,
          borderRadius: 2,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          flexShrink: 0,
        }}
      >
        <Box sx={studentAcademicFilterRowSx}>
          <CustomSelect
            label="Board"
            value={board?.id ?? ''}
            options={academic.boards}
            labelKey="name"
            valueKey="id"
            isLoading={academic.isLoading}
            onChange={(value) =>
              update({
                board: String(value),
                medium: undefined,
                class: undefined,
                division: undefined,
                house: undefined,
                houseName: undefined,
                leaderHouse: undefined,
                leaderHouseName: undefined,
                page: undefined,
              })
            }
          />
          <CustomSelect
            label="Medium"
            value={mediumId}
            options={mediums}
            labelKey="name"
            valueKey="id"
            isLoading={academic.isLoading}
            disabled={!board}
            onChange={(value) =>
              update({
                medium: String(value),
                class: undefined,
                division: undefined,
                house: undefined,
                houseName: undefined,
                leaderHouse: undefined,
                leaderHouseName: undefined,
                page: undefined,
              })
            }
          />
          {state.tab !== 'houses' && (
            <CustomSelect
              label="Class"
              value={standardId}
              options={standards}
              noOptionsMessage="No classes available"
              labelKey="name"
              valueKey="id"
              isLoading={academic.isLoading}
              disabled={!medium || !standards.length}
              onChange={(value) =>
                update({
                  class: String(value),
                  division: undefined,
                  page: undefined,
                })
              }
            />
          )}
          {state.tab !== 'houses' && (
            <CustomSelect
              label="Division"
              value={divisionId}
              options={divisions}
              noOptionsMessage="No divisions available"
              labelKey="name"
              valueKey="id"
              isLoading={academic.isLoading}
              disabled={!standard || !divisions.length}
              onChange={(value) =>
                update({ class: standardId, division: String(value), page: undefined })
              }
            />
          )}
        </Box>
        {!canManage && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            Read-only access. House changes require Add permission.
          </Typography>
        )}
        {canManage && state.tab === 'houses' && houses.currentData && !mediumCanManage && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            House creation and catalogue changes require access to the entire selected medium.
          </Typography>
        )}
      </Card>
      {!isHouseTab && (
        <CustomPopover
          open={houseFilterPopover.open}
          anchorEl={houseFilterPopover.anchorEl}
          onClose={houseFilterPopover.onClose}
          slotProps={{
            paper: {
              role: 'dialog',
              id: 'house-management-house-filter',
              'aria-labelledby': 'house-management-house-filter-title',
              sx: {
                p: 2.5,
                width: 340,
                maxWidth: 'calc(100vw - 32px)',
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              },
            },
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
            <Typography id="house-management-house-filter-title" variant="subtitle1">
              Filter House
            </Typography>
            {houseFilters.length > 0 && (
              <Button
                variant="text"
                color="inherit"
                size="small"
                startIcon={<Iconify icon="mdi:restore" width={16} />}
                onClick={clearHouseFilter}
              >
                Reset
              </Button>
            )}
          </Stack>
          <HousePicker
            key={mediumId}
            academicMediumId={mediumId}
            value={
              houseId && !unassignedOnly
                ? {
                    id: houseId,
                    name: houseFilterName,
                    color: '',
                    memberCount: 0,
                    houseLeaderCount: 0,
                    canManage: false,
                    concurrencyStamp: '',
                  }
                : null
            }
            onChange={(house) =>
              update({
                house: house?.id,
                houseName: house?.name,
                assignment: undefined,
                page: undefined,
              })
            }
            disabled={!ready || unassignedOnly}
            label="House"
          />
          <CustomSelect
            label="Assignment"
            value={unassignedOnly ? 'unassigned' : 'all'}
            options={[
              { value: 'all', label: 'All students' },
              { value: 'unassigned', label: 'Unassigned only' },
            ]}
            onChange={(value) =>
              update({
                assignment: value === 'unassigned' ? 'unassigned' : undefined,
                house: undefined,
                houseName: undefined,
                page: undefined,
              })
            }
          />
          <Stack direction="row" justifyContent="flex-end" sx={{ pt: 0.5 }}>
            <Button variant="contained" size="small" onClick={houseFilterPopover.onClose}>
              Done
            </Button>
          </Stack>
        </CustomPopover>
      )}
      <Box
        role={isHouseTab ? undefined : 'tabpanel'}
        id={isHouseTab ? undefined : 'house-management-panel'}
        aria-labelledby={isHouseTab ? undefined : `house-management-tab-${state.tab}`}
        sx={{
          flex: 1,
          // Mobile filters scroll with the page while the roster retains usable space.
          minHeight: { xs: 400, md: 0 },
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <CustomizableTable
          tableId={`student-house-management-${isHouseTab ? 'houses' : isAssignment ? 'assignment' : 'students'}`}
          tableTitle={tableTitle}
          showColumns
          showFullScreen
          columns={columns.map((column) => ({ ...column, isSort: column.isSort === true }))}
          data={rows}
          wrapperProps={{ sx: { height: 1, minHeight: 0 } }}
          tableContainerProps={{
            sx: { height: 1 },
            'aria-label': tableTitle,
          }}
          serverSidePagination
          serverSideSearch
          serverSideSort
          serverSideSortMode="single"
          showExport
          isFilter
          isSearch
          searchFieldProps={{
            placeholder: isHouseTab ? 'Search house name' : 'Search name or GR number',
            inputProps: {
              'aria-label': isHouseTab ? 'Search houses' : 'Search students',
            },
          }}
          isLoading={
            academic.isLoading || query.isLoading || (query.isFetching && !query.currentData)
          }
          isRefreshing={query.isFetching && Boolean(query.currentData)}
          error={tableError}
          errorContent={
            tableError ? (
              <Alert
                severity="error"
                action={
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => {
                      if (academic.isError) window.location.reload();
                      else if (!validScope)
                        update({
                          board: undefined,
                          medium: undefined,
                          class: undefined,
                          division: undefined,
                        });
                      else query.refetch();
                    }}
                  >
                    {!validScope && !academic.isError ? 'Clear filters' : 'Retry'}
                  </Button>
                }
              >
                {tableError}
              </Alert>
            ) : undefined
          }
          totalCount={ready ? (query.currentData?.totalCount ?? 0) : 0}
          filters={isHouseTab ? undefined : houseFilters}
          onServerFilter={isHouseTab ? undefined : clearHouseFilter}
          page={state.page}
          rowsPerPage={state.pageSize}
          rowsPerPageOptions={[10, 25, 50, 100]}
          maxServerRowsPerPage={100}
          searchTerm={state.search}
          sorts={
            state.sorting
              ? [
                  {
                    column: state.sorting.split(' ')[0],
                    direction: state.sorting.endsWith('desc') ? 'desc' : 'asc',
                  },
                ]
              : []
          }
          onClearCriteria={() =>
            update({
              search: undefined,
              house: undefined,
              houseName: undefined,
              leaderHouse: undefined,
              leaderHouseName: undefined,
              assignment: undefined,
              page: undefined,
            })
          }
          onServerPagination={(page, pageSize) => update({ page: page - 1 || undefined, pageSize })}
          onServerSearch={(search) => update({ search: search || undefined, page: undefined })}
          onServerSort={(_, sorts) =>
            update({
              sort: sorts[0] ? `${sorts[0].column} ${sorts[0].direction}` : undefined,
              page: undefined,
            })
          }
          noDataText={
            awaitingMedium
              ? mediumPrompt
              : validScope && !isHouseTab && !standard
                ? 'No classes are available for this medium.'
                : validScope && !isHouseTab && !division
                  ? 'No divisions are available for this class.'
                  : state.search || (!isHouseTab && houseFilters.length > 0)
                    ? 'No records match these filters.'
                    : state.tab === 'houses'
                      ? canManage && mediumCanManage
                        ? 'No houses in this medium. Create a house to get started.'
                        : 'No houses in this medium.'
                      : 'No enrolled students in this division.'
          }
        />
      </Box>
      {currentSession?.kind === 'house' && canManage && (
        <HouseFormDialog
          key={`${context}:${currentSession.house?.id ?? 'new'}`}
          academicMediumId={mediumId}
          house={currentSession.house}
          onClose={() => setSession(null)}
          onSave={async (values) => {
            if (currentSession.house)
              await updateHouse({
                ...values,
                id: currentSession.house.id,
                concurrencyStamp: currentSession.house.concurrencyStamp,
              }).unwrap();
            else await createHouse(values).unwrap();
            success('House saved.');
          }}
        />
      )}
      {currentSession?.kind === 'members' && ready && (
        <HouseMembersDrawer
          key={`${context}:${currentSession.house.id}`}
          academicMediumId={mediumId}
          house={
            houses.currentData?.items.find((house) => house.id === currentSession.house.id) ??
            currentSession.house
          }
          leaderContent={(student, visible) => leader(student, visible, 'subtitle1')}
          columns={studentColumns.filter(({ id }) => !['selected', 'houseName'].includes(id))}
          canManage={canManage && !houses.isError}
          onClose={() => setSession(null)}
          onSave={async (values) => {
            await setHouseLeader(values).unwrap();
            success('House leader updated.');
          }}
        />
      )}
      {currentSession?.kind === 'divisionLeader' &&
        currentSession.reviewed &&
        canManage &&
        ready && (
          <DivisionLeaderDialog
            key={`${context}:${currentSession.student.enrollmentId}`}
            academicMediumId={mediumId}
            student={currentSession.student}
            reviewed={currentSession.reviewed}
            onClose={() => setSession(null)}
            onSave={async (values) => {
              await setDivisionLeader(values).unwrap();
              success('Division leader updated.');
            }}
          />
        )}
      {currentSession?.kind === 'houseLeader' && canManage && ready && (
        <HouseRowLeaderDialog
          key={`${context}:${currentSession.student.enrollmentId}`}
          academicMediumId={mediumId}
          student={currentSession.student}
          onClose={() => setSession(null)}
          onSave={async (values) => {
            await setHouseLeader(values).unwrap();
            success('House leader updated.');
          }}
        />
      )}
      {currentSession?.kind === 'assignment' && canManage && hasSelectedDivision && (
        <HouseAssignmentDialog
          key={context}
          academicMediumId={mediumId}
          divisionId={divisionId}
          divisionLabel={standard ? classDivisionLabel(standard.name, division?.name) : undefined}
          enrollmentIds={currentSession.ids}
          assignedEnrollmentIds={currentSession.assignedIds}
          canAssignEntireDivision={currentSession.canAssignEntireDivision}
          initialMode={currentSession.initialMode}
          onClose={() => setSession(null)}
          onPreview={(values) => previewAssignment(values).unwrap()}
          onCommit={async (values) => {
            await commitAssignment(values).unwrap();
            success('House membership updated.');
          }}
        />
      )}
      <ConfirmDialog
        open={currentSession?.kind === 'delete' && canDelete}
        title="Delete House?"
        onClose={() => setSession(null)}
        disableCancel={deleting.isLoading}
        bodyBusy={deleting.isLoading}
        content={
          <Stack spacing={1}>
            <Typography variant="body2">
              Delete {currentSession?.kind === 'delete' ? currentSession.house.name : 'this house'}?
              This house must have no students.
            </Typography>
            {deleteError && <Alert severity="error">{deleteError}</Alert>}
          </Stack>
        }
        action={
          <Button
            size="small"
            variant="contained"
            color="error"
            disabled={deleting.isLoading}
            startIcon={<Iconify icon={GlobalIcons.delete} />}
            onClick={async () => {
              if (currentSession?.kind !== 'delete' || deleting.isLoading) return;
              try {
                await deleteHouse({
                  academicMediumId: mediumId,
                  id: currentSession.house.id,
                  concurrencyStamp: currentSession.house.concurrencyStamp,
                }).unwrap();
                success('House deleted.');
                setSession(null);
              } catch (failure) {
                setDeleteError(parseApiProblemDetail(failure).detail);
              }
            }}
          >
            Delete house
          </Button>
        }
      />
    </Box>
  );
}
