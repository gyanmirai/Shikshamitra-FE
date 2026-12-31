'use client';

import type { RootState } from 'src/redux/store';
import type { Standards, Organization } from 'src/types/school';
import type { IColumn } from 'src/components/customizabaleTable/types';

import { cloneDeep } from 'lodash';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { useRouter } from 'src/routes/hooks';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Card, Button } from '@mui/material';
import { dropdownScrollbar } from 'src/theme/styles';
import CustomDialog from 'src/components/customDialog';
import CustomSelect from 'src/components/custom-select';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useConfirmDialog } from 'src/hooks/use-confirm-dialog';
import { academicPermissions } from 'src/constants/academic-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { TimetableSettingsSummaryCards } from 'src/screens/academic/components/AcademicSummaryInsights';
import { useGetTimetableManagementByStandardQuery } from 'src/redux/academicAPI/timetableApi/timetableManagementApi';

import { TimeTableForm } from './TimeTableForm';
import { timetableData, subjectGroupsData } from './timetable-sample';
import { getDisplayStatus, DISPLAY_STATUS_COLORS } from './timetable-validation';
import {
  ReadinessChecklistDialog,
  type ReadinessChecklistDivision,
} from './component/ReadinessChecklistDialog';

import type { TimetableSlot } from './type';

export { subjectGroupsData } from './timetable-sample';

const DISPLAY_STATUS_FILTER_OPTIONS = Object.keys(DISPLAY_STATUS_COLORS).map((status) => ({
  value: status,
  label: status,
}));

const TimeTableGrid = ({ workspaceTabs }: { workspaceTabs: React.ReactNode }) => {
  const router = useRouter();
  // Dialog state for creating time slots modal
  // const createSlotsDialog = useBoolean();
  const [subjectsGroups, setSubjectsGroups] = useState<unknown>(subjectGroupsData);
  const [showConfirm, ConfirmDialog] = useConfirmDialog();
  const [isDirty, setIsDirty] = useState(false);

  const { permissions } = useSelector((state: RootState) => state.auth);

  // Permission checks
  const canAdd = hasGrantedPermission(
    permissions,
    `${academicPermissions.timetable.management}.Add`
  );

  // State to store all classes/standards for the selected organization
  const [allClass, setAllClass] = useState<Standards[]>([]);
  // State to store selected class/standard name
  const [classes, setClasses] = useState<string>('');
  const [selectedStandardId, setSelectedStandardId] = useState<string>('');
  const [division, setDivision] = useState<string>('');
  const [selectedDivisionId, setSelectedDivisionId] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<number | null>(null);
  const [readinessCheckDivision, setReadinessCheckDivision] =
    useState<ReadinessChecklistDivision | null>(null);

  // Get current board, medium and medium setter from global state
  const { currentMedium: medium } = useSelector((state: RootState) => state.globalState);

  // Update classes when organization changes
  useEffect(() => {
    // Flatten the list of standards from all stages
    const allClasses =
      medium?.educationMediumStages?.flatMap((stage: Organization) => stage.standards || []) || [];

    setAllClass(allClasses);
    setClasses(allClasses[0]?.name || '');
    setSelectedStandardId(allClasses[0]?.id || '');
  }, [medium]);

  // State for managing modal/dialog open state
  const [open, setOpen] = useState(false);
  const [isEdit, setIsEdit] = useState(false);

  const handleCloseDialog = async (isSubmit?: boolean) => {
    if (
      isSubmit ||
      !isDirty ||
      (await showConfirm({
        title: 'Alert',
        message: 'Are you sure you want to leave this page? Your changes will be lost.',
        icon: 'warning',
      }))
    ) {
      setIsDirty(false);
      setTimetable(initialTimetableData);
      setSubjectsGroups(initialSubjectsGroups);
      setOpen(false);
      setIsEdit(false);
      setSelectedStatus(null);
    }
  };

  // Theme object from Material-UI
  const [initialTimetableData, setInitialTimetableData] = useState<TimetableSlot[]>([]);
  const [initialSubjectsGroups, setInitialSubjectsGroups] = useState<unknown>([]);

  // Initialize timetable as an array of arrays
  const defaultTimetableData = useMemo(() => cloneDeep(timetableData), []);

  const [timetable, setTimetable] = useState<TimetableSlot[]>(defaultTimetableData);

  // Function to open dialog and store initial state
  const handleOpenDialog = useCallback(() => {
    setInitialTimetableData(cloneDeep(timetable));
    setInitialSubjectsGroups(cloneDeep(subjectsGroups));
    setOpen(true);
  }, [timetable, subjectsGroups]);

  const columns: IColumn[] = useMemo(
    () => [
      {
        id: 'divisionName',
        label: 'Division',
        filterType: 'string',
        align: 'left',
        sticky: true,
        stickyPosition: 'left',
        minWidth: 130,
      },
      {
        id: 'weeklySlots',
        label: 'Weekly Slots',
        filterType: 'number',
        align: 'left',
        render: (value, row) => (row.weeklySlots === 0 ? '-' : `${row.weeklySlots} slots`),
      },
      {
        id: 'filledSlots',
        label: 'Filled Slots',
        filterType: 'number',
        align: 'left',
        render: (value, row) =>
          row.weeklySlots === 0 ? '-' : `${row.filledSlots}/${row.weeklySlots}`,
      },
      {
        id: 'subjectProgressText',
        label: 'Subject Progress',
        filterType: 'string',
        align: 'left',
        render: (value, row) =>
          row.weeklySlots === 0
            ? '-'
            : `${row.subjectCompletedCount}/${row.subjectTotalCount} complete`,
      },
      {
        id: 'teacherAssignmentText',
        label: 'Teacher Assignment',
        filterType: 'string',
        align: 'left',
        render: (value, row) => {
          if (row.weeklySlots === 0) return '-';
          if (row.teacherTotalCount === 0) return 'No slots filled';
          const pending = row.teacherTotalCount - row.teacherAssignedCount;
          return pending === 0 ? 'All assigned' : `${pending} pending`;
        },
      },
      {
        id: 'roomAssignmentText',
        label: 'Room Assignment',
        filterType: 'string',
        align: 'left',
        render: (value, row) => {
          if (row.weeklySlots === 0) return '-';
          if (row.roomTotalCount === 0) return 'No slots filled';
          const pending = row.roomTotalCount - row.roomAssignedCount;
          return pending === 0
            ? 'All assigned'
            : `${row.roomAssignedCount}/${row.roomTotalCount} assigned`;
        },
      },
      {
        id: 'conflictCount',
        label: 'Conflicts',
        filterType: 'number',
        align: 'left',
        render: (value, row) =>
          row.conflictCount > 0 ? (
            <Label color="error">{row.conflictCount} conflicts</Label>
          ) : (
            <Label color="success">0 conflicts</Label>
          ),
      },
      {
        id: 'displayStatus',
        label: 'Status',
        filterType: 'enum',
        enumOptions: DISPLAY_STATUS_FILTER_OPTIONS,
        sticky: true,
        stickyPosition: 'right',
        align: 'left',
        render: (value, row) => {
          const displayStatus = getDisplayStatus(row as Parameters<typeof getDisplayStatus>[0]);
          const color = DISPLAY_STATUS_COLORS[displayStatus];
          return <Label color={color}>{displayStatus}</Label>;
        },
      },
      {
        id: 'action',
        label: 'Action',
        align: 'left',
        sticky: true,
        stickyPosition: 'right',
        isSort: false,
        isFilter: false,
        render: (value, row) => {
          const displayStatus = getDisplayStatus(row as Parameters<typeof getDisplayStatus>[0]);

          if (displayStatus === 'Not Ready') {
            return (
              <Button
                size="small"
                variant="outlined"
                color="error"
                sx={{ whiteSpace: 'nowrap' }}
                startIcon={
                  <Iconify icon="lucide:settings" sx={{ height: '14px', width: '14px' }} />
                }
                onClick={() => {
                  setReadinessCheckDivision({
                    divisionName: String(row.divisionName ?? ''),
                    readinessScore: Number(row.readinessScore ?? 0),
                    missingItems: Array.isArray(row.missingItems)
                      ? row.missingItems.filter(
                          (item: unknown): item is string => typeof item === 'string'
                        )
                      : [],
                  });
                }}
              >
                Setup Required
              </Button>
            );
          }

          let buttonText = 'Edit';
          let buttonIcon = GlobalIcons.edit;
          let buttonColor:
            'inherit' | 'primary' | 'success' | 'warning' | 'error' | 'info' | 'secondary' =
            'primary';

          if (displayStatus === 'Not Started') {
            buttonText = 'Create';
            buttonIcon = 'mdi:add';
            buttonColor = 'primary';
          } else if (displayStatus === 'Draft' || displayStatus === 'In Progress') {
            buttonText = 'Continue';
            buttonIcon = 'mdi:play-circle-outline';
            buttonColor = 'warning';
          } else if (displayStatus === 'Ready to Publish') {
            buttonText = 'Review';
            buttonIcon = 'mdi:eye-outline';
            buttonColor = 'info';
          } else if (displayStatus === 'Published') {
            buttonText = row.hasDraftRevision ? 'Continue Draft' : 'Edit / View';
            buttonIcon = GlobalIcons.edit;
            buttonColor = 'success';
          } else if (displayStatus === 'Conflict Found') {
            buttonText = 'Fix Issues';
            buttonIcon = 'mdi:alert-circle-outline';
            buttonColor = 'error';
          }

          return canAdd ? (
            <Button
              size="small"
              variant="outlined"
              color={buttonColor}
              sx={{ minWidth: '110px' }}
              startIcon={<Iconify icon={buttonIcon} sx={{ height: '16px', width: '16px' }} />}
              onClick={() => {
                handleOpenDialog();
                setDivision(row.divisionName);
                setSelectedDivisionId(row.divisionId);
                setSelectedStatus(row.status);
                setIsEdit(row.status !== 0);
              }}
            >
              {buttonText}
            </Button>
          ) : null;
        },
      },
    ],
    [handleOpenDialog, canAdd]
  );

  const {
    currentData: timetableManagementData,
    isLoading: isTimetableManagementLoading,
    isFetching: isTimetableManagementFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetTimetableManagementByStandardQuery,
    params: selectedStandardId,
    options: {
      skip: !selectedStandardId,
    },
  });

  const stats = useMemo(() => {
    const itemsList = timetableManagementData?.items || [];
    const total = itemsList.length;
    let published = 0;
    let draftInProgress = 0;
    let readyToPublish = 0;
    let conflicts = 0;
    let notReady = 0;

    itemsList.forEach((row: Parameters<typeof getDisplayStatus>[0]) => {
      const status = getDisplayStatus(row as Parameters<typeof getDisplayStatus>[0]);
      if (status === 'Published') published += 1;
      else if (status === 'Draft' || status === 'In Progress') draftInProgress += 1;
      else if (status === 'Ready to Publish') readyToPublish += 1;
      else if (status === 'Not Ready') notReady += 1;

      if (row.conflictCount > 0) conflicts += 1;
    });

    return { total, published, draftInProgress, readyToPublish, conflicts, notReady };
  }, [timetableManagementData?.items]);

  const summaryCards = useMemo(
    () => [
      {
        label: 'Total Divisions',
        value: stats.total,
        icon: 'solar:users-group-two-rounded-bold',
        color: 'primary' as const,
      },
      {
        label: 'Published',
        value: stats.published,
        icon: 'mdi:check-circle-outline',
        color: 'success' as const,
      },
      {
        label: 'Draft / In Progress',
        value: stats.draftInProgress,
        icon: 'mdi:play-circle-outline',
        color: 'warning' as const,
      },
      {
        label: 'Ready to Publish',
        value: stats.readyToPublish,
        icon: 'mdi:eye-outline',
        color: 'info' as const,
      },
      {
        label: 'Conflicts',
        value: stats.conflicts,
        icon: 'mdi:alert-circle-outline',
        color: 'error' as const,
      },
      {
        label: 'Not Ready',
        value: stats.notReady,
        icon: 'lucide:settings',
        color: 'error' as const,
      },
    ],
    [stats]
  );

  const timetableRows = useMemo(
    () =>
      (timetableManagementData?.items || []).map(
        (
          row: Parameters<typeof getDisplayStatus>[0] & {
            readinessScore: number;
            hasDraftRevision: boolean;
            divisionId: string;
            divisionName: string;
            missingItems: string[];
            subjectCompletedCount: number;
            subjectTotalCount: number;
          }
        ) => {
          const teacherPending = row.teacherTotalCount - row.teacherAssignedCount;
          const roomPending = row.roomTotalCount - row.roomAssignedCount;

          return {
            ...row,
            displayStatus: getDisplayStatus(row as Parameters<typeof getDisplayStatus>[0]),
            subjectProgressText:
              row.weeklySlots === 0
                ? '-'
                : `${row.subjectCompletedCount}/${row.subjectTotalCount} complete`,
            teacherAssignmentText:
              row.weeklySlots === 0
                ? '-'
                : row.teacherTotalCount === 0
                  ? 'No slots filled'
                  : teacherPending === 0
                    ? 'All assigned'
                    : `${teacherPending} pending`,
            roomAssignmentText:
              row.weeklySlots === 0
                ? '-'
                : row.roomTotalCount === 0
                  ? 'No slots filled'
                  : roomPending === 0
                    ? 'All assigned'
                    : `${row.roomAssignedCount}/${row.roomTotalCount} assigned`,
          };
        }
      ),
    [timetableManagementData?.items]
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {open ? (
        <CustomBreadcrumbs
          sx={{ mb: 1 }}
          heading="Timetable"
          links={[{ name: 'Academics', href: '/academic/dashboard' }, { name: 'Timetable' }]}
          description="Create and manage class schedules by assigning subjects, teachers and rooms to specific time slots"
          isBack
          onBack={() => handleCloseDialog()}
        />
      ) : (
        <CustomBreadcrumbs
          sx={{ mb: 1 }}
          heading="Timetable Management"
          links={[
            { name: 'Academics', href: '/academic/dashboard' },
            { name: 'Timetable' },
            { name: 'Timetable Management' },
          ]}
          description="View and manage timetables for different classes and divisions. Create new schedules or modify existing ones to organize academic activities"
        />
      )}
      <CustomDialog
        title={isEdit ? 'Update Timetable' : 'Create Timetable'}
        titleInfo="Create or update class and division schedules."
        handleClose={() => handleCloseDialog()}
        open={open}
        fullScreen
      >
        <TimeTableForm
          selectedClass={classes}
          classId={selectedStandardId}
          selectedDivision={division}
          standardId={selectedStandardId}
          divisionId={selectedDivisionId}
          onClose={() => handleCloseDialog(true)}
          setIsDirty={setIsDirty}
          timetableStatus={selectedStatus}
        />
      </CustomDialog>

      {ConfirmDialog}
      <ReadinessChecklistDialog
        open={Boolean(readinessCheckDivision)}
        className={classes}
        division={readinessCheckDivision}
        onClose={() => setReadinessCheckDivision(null)}
      />
      {!open && (
        <>
          {workspaceTabs}
          <Box
            role="tabpanel"
            id="timetable-panel"
            aria-labelledby="timetable-tab-weekly"
            sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
          >
            <Card sx={{ boxShadow: 'var(--shadows-4)', px: 1, py: 1, mb: 1 }}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 1,
                  flexWrap: 'wrap',
                }}
              >
                <CustomSelect
                  label="Class"
                  MenuProps={{ PaperProps: { sx: (theme) => dropdownScrollbar(theme) } }}
                  name="class"
                  options={allClass}
                  valueKey="name"
                  labelKey="name"
                  formControlProps={{ sx: { maxWidth: '248px', width: '100%' } }}
                  value={classes}
                  onChange={(value) => {
                    const name = value as string;
                    setClasses(name);
                    const found = allClass.find((c) => c.name === name);
                    setSelectedStandardId(found?.id || '');
                  }}
                />
                <TimetableSettingsSummaryCards cards={summaryCards} buttonSx={{ mb: 0 }} />
              </Box>
            </Card>
            <CustomizableTable
              tableTitle="Timetables"
              tableId="timetable-table"
              noDataText={
                <>
                  No Time Table Data Found. <br />
                  <Box
                    component="span"
                    onClick={() => router.push('/academic/timetableSettings/lectureSlots')}
                    color="primary.main"
                    fontWeight={600}
                    sx={{
                      '&:hover': {
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      },
                    }}
                  >
                    Create Lecture Slots
                  </Box>
                </>
              }
              columns={columns}
              isLoading={isTimetableManagementLoading || isTimetableManagementFetching}
              data={timetableRows}
            />
          </Box>
        </>
      )}
    </Box>
  );
};

export default TimeTableGrid;
