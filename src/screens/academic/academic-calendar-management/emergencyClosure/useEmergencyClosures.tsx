import type { RootState } from 'src/redux/store';
import type { Standards, Organization } from 'src/types/school';
import type { IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { Stack, Typography } from '@mui/material';
import { useBoolean } from 'src/hooks/use-boolean';
import { alpha, useTheme } from '@mui/material/styles';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import ThreeDotsActions from 'src/components/three-dots-actions';
import { academicPermissions } from 'src/constants/academic-menu';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CalendarDayStatus, CALENDAR_DAY_STATUS_LABELS } from 'src/enums/academic-calendar';
import {
  useGetEmergencyClosuresQuery,
  useCreateEmergencyClosureMutation,
  useCancelEmergencyClosureMutation,
  useUpdateEmergencyClosureMutation,
} from 'src/redux/academicAPI/AcademicCalendarApi/academic-calendar-api';

import { statusColor, getClosureId, emergencyClosureSchema } from './closure-fields';

export function useEmergencyClosures() {
  const theme = useTheme();
  const addDialog = useBoolean();
  const cancelDialog = useBoolean();
  const viewDialog = useBoolean();
  const confirmDiscardDialog = useBoolean();
  const { permissions } = useSelector((state: RootState) => state.auth);
  const { currentMedium: medium } = useSelector((state: RootState) => state.globalState);
  const [selectedClosure, setSelectedClosure] = useState<Closure | null>(null);
  const [viewingClosure, setViewingClosure] = useState<Closure | null>(null);
  const [editingClosureId, setEditingClosureId] = useState<string | null>(null);
  const [activeStatusTab, setActiveStatusTab] = useState<number | 'all'>('all');

  const standards =
    medium?.educationMediumStages?.flatMap((stage: Organization) => stage.standards || []) || [];

  const canDeclare = hasGrantedPermission(
    permissions,
    `${academicPermissions.academicCalendar.emergencyClosure}.Add`
  );
  const canCancel = hasGrantedPermission(
    permissions,
    `${academicPermissions.academicCalendar.emergencyClosure}.Delete`
  );

  // API calls via useQueryAndMutation (SKILL.md Section 4)
  const { data: closuresData, isLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetEmergencyClosuresQuery,
    params: {
      academicMediumId: medium?.id,
      skipCount: 0,
      maxResultCount: 200,
    },
    options: { skip: !medium?.id },
  });

  const [createEmergencyClosure, { isLoading: creating }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreateEmergencyClosureMutation,
  });

  const [updateEmergencyClosure, { isLoading: updating }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateEmergencyClosureMutation,
  });

  const [cancelEmergencyClosure, { isLoading: cancelling }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCancelEmergencyClosureMutation,
  });

  const formik = useFormik({
    initialValues: {
      date: null as string | null,
      startDate: null as string | null,
      endDate: null as string | null,
      hasTimeRange: false,
      startTime: '',
      endTime: '',
      title: '',
      description: '',
      appliesToAll: true,
      standardIds: [] as string[],
      notifyParents: true,
      notifyTeachers: true,
      notifyStudents: false,
      autoScanImpacts: true,
    },
    validationSchema: emergencyClosureSchema,
    onSubmit: async (values, helpers) => {
      const formattedStartDate = values.startDate
        ? dayjs(values.startDate).format('YYYY-MM-DDTHH:mm:ssZ')
        : null;
      const formattedEndDate = values.endDate
        ? dayjs(values.endDate).format('YYYY-MM-DDTHH:mm:ssZ')
        : formattedStartDate;
      const payload = {
        ...values,
        academicMediumId: medium?.id,
        date: formattedStartDate,
        startDate: formattedStartDate,
        endDate: formattedEndDate,
        startTime: values.hasTimeRange ? values.startTime : null,
        endTime: values.hasTimeRange ? values.endTime : null,
        standardIds: values.appliesToAll ? [] : values.standardIds,
        divisionIds: [],
        autoScanImpacts: Boolean(values.autoScanImpacts),
      };

      try {
        if (editingClosureId) {
          await updateEmergencyClosure({
            id: editingClosureId,
            body: {
              startDate: formattedStartDate,
              endDate: formattedEndDate,
              startTime: payload.startTime,
              endTime: payload.endTime,
              title: values.title,
              description: values.description,
              appliesToAll: values.appliesToAll,
              standardIds: values.appliesToAll ? [] : values.standardIds,
              notifyParents: values.notifyParents,
              notifyTeachers: values.notifyTeachers,
              notifyStudents: values.notifyStudents,
              autoScanImpacts: payload.autoScanImpacts,
            },
          }).unwrap();
          shikshaMitraToast.success({ message: 'Emergency closure updated successfully' });
        } else {
          await createEmergencyClosure(payload).unwrap();
          shikshaMitraToast.success({ message: 'Emergency closure declared successfully' });
        }
        helpers.resetForm();
        setEditingClosureId(null);
        addDialog.onFalse();
      } catch (err) {
        shikshaMitraToast.error({
          message: err?.data?.detail || 'Failed to save emergency closure',
        });
      }
    },
  });

  // Stable rows keep tab counts and summary calculations from rerunning for an empty response.
  const tableData = useMemo(
    () => (Array.isArray(closuresData) ? closuresData : (closuresData?.items ?? [])),
    [closuresData]
  );

  /**
   * Memoization Justification:
   * - Tab counts scan the closure table multiple times.
   * - Keeping the derived tab array stable prevents unnecessary Tabs subtree updates.
   * - The computation depends only on refreshed table data from the query.
   */
  const statusTabs = useMemo(
    () => [
      { label: 'All', value: 'all', count: tableData.length, color: 'default' },
      {
        label: 'Active',
        value: CalendarDayStatus.Active,
        count: tableData.filter((r: Closure) => Number(r.status) === CalendarDayStatus.Active)
          .length,
        color: 'success',
      },
      {
        label: 'Cancelled',
        value: CalendarDayStatus.Cancelled,
        count: tableData.filter((r: Closure) => Number(r.status) === CalendarDayStatus.Cancelled)
          .length,
        color: 'default',
      },
      {
        label: 'Rescheduled',
        value: CalendarDayStatus.Rescheduled,
        count: tableData.filter((r: Closure) => Number(r.status) === CalendarDayStatus.Rescheduled)
          .length,
        color: 'warning',
      },
    ],
    [tableData]
  );

  /**
   * Memoization Justification:
   * - Filtering the table data is recalculated only when data or the active tab changes.
   * - CustomizableTable receives the filtered array, so a stable reference avoids redundant table work.
   * - The table can hold up to the query page size and is user-filtered repeatedly.
   */
  const filteredData = useMemo(() => {
    if (activeStatusTab === 'all') return tableData;
    return tableData.filter((r: Closure) => Number(r.status) === activeStatusTab);
  }, [tableData, activeStatusTab]);

  const getScopeLabel = (row: Closure) => {
    if (row.appliesToAll) return 'Entire school';
    const standard = standards.find((item: Standards) => item.id === row.standardId);
    return standard?.name ?? 'Selected classes';
  };

  const formatTimeInput = (value?: string | null) => {
    if (!value) return '';
    return value.slice(0, 5);
  };

  const formatTimeRange = (row: Closure) => {
    if (!row.startTime || !row.endTime) return 'Full day';
    return `${formatTimeInput(row.startTime)} - ${formatTimeInput(row.endTime)}`;
  };

  const closeAddDialog = () => {
    addDialog.onFalse();
    formik.resetForm();
    setEditingClosureId(null);
  };

  const handleAttemptCloseAddDialog = () => {
    if (formik.dirty) {
      confirmDiscardDialog.onTrue();
    } else {
      closeAddDialog();
    }
  };

  const handleConfirmDiscard = () => {
    confirmDiscardDialog.onFalse();
    closeAddDialog();
  };

  const handleDeclareClick = () => {
    formik.resetForm();
    setEditingClosureId(null);
    addDialog.onTrue();
  };

  const handleCancelClick = (row: Closure) => {
    setSelectedClosure(row);
    cancelDialog.onTrue();
  };

  const handleViewClick = (row: Closure) => {
    setViewingClosure(row);
    viewDialog.onTrue();
  };

  const handleEditClick = (row: Closure) => {
    const closureId = getClosureId(row);
    if (!closureId) {
      shikshaMitraToast.error({
        message: 'Cannot edit this emergency closure because the record ID is missing.',
      });
      return;
    }

    setEditingClosureId(closureId);
    const hasTimeRange = Boolean(row.startTime && row.endTime);
    formik.setValues({
      date: row.date ?? null,
      startDate: row.date ?? null,
      endDate: row.date ?? null,
      hasTimeRange,
      startTime: hasTimeRange ? formatTimeInput(row.startTime) : '',
      endTime: hasTimeRange ? formatTimeInput(row.endTime) : '',
      title: row.title ?? '',
      description: row.description ?? '',
      appliesToAll: Boolean(row.appliesToAll),
      standardIds: row.appliesToAll ? [] : [row.standardId].filter(Boolean),
      notifyParents: row.notifyParents === true,
      notifyTeachers: row.notifyTeachers === true,
      notifyStudents: row.notifyStudents === true,
      autoScanImpacts: row.autoScanImpacts ?? true,
    });
    addDialog.onTrue();
  };

  const handleCancelClosure = async () => {
    if (!selectedClosure?.id) return;

    try {
      await cancelEmergencyClosure(selectedClosure.id).unwrap();
      shikshaMitraToast.success({ message: 'Emergency closure cancelled successfully' });
      cancelDialog.onFalse();
      setSelectedClosure(null);
    } catch (err) {
      shikshaMitraToast.error({
        message: err?.data?.detail || 'Failed to cancel emergency closure',
      });
    }
  };

  const columns: IColumn[] = [
    {
      id: 'title',
      label: 'Title',
      filterType: 'string' as const,
      isFilter: true,
      sticky: true,
      width: '34%',
      minWidth: 280,
      maxWidth: 420,
      cellSx: { maxWidth: 420 },
      render: (value, row) => {
        const sColor = statusColor[Number(row.status)] ?? 'default';
        const accentHex =
          sColor === 'success'
            ? theme.palette.success.main
            : sColor === 'warning'
              ? theme.palette.warning.main
              : theme.palette.grey[400];
        return (
          <Stack
            direction="row"
            spacing={1}
            alignItems="flex-start"
            sx={{
              pl: 1,
              borderLeft: `3px solid ${alpha(accentHex, 0.7)}`,
              minWidth: 0,
            }}
          >
            <Stack spacing={0.25} sx={{ minWidth: 0 }}>
              <Typography variant="body2" fontWeight={700} noWrap>
                {value}
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                noWrap
                sx={{ display: 'block', maxWidth: 360 }}
              >
                {row.description || 'No reason provided'}
              </Typography>
            </Stack>
          </Stack>
        );
      },
    },
    {
      id: 'date',
      label: 'Closure Date',
      filterType: 'date' as const,
      isFilter: true,
      width: 150,
      minWidth: 150,
      render: (value) => dayjs(value).format('DD-MM-YYYY'),
    },
    {
      id: 'timeRange',
      label: 'Time',
      filterType: 'string' as const,
      width: 120,
      minWidth: 120,
      isSort: false,
      isFilter: true,
      render: (_, row) => (
        <Typography
          variant="caption"
          color={row.startTime && row.endTime ? 'text.primary' : 'text.secondary'}
        >
          {formatTimeRange(row as Closure)}
        </Typography>
      ),
    },
    {
      id: 'scope',
      label: 'Scope',
      filterType: 'string' as const,
      isFilter: true,
      width: 170,
      minWidth: 170,
      maxWidth: 190,
      cellSx: { maxWidth: 190 },
      render: (_, row) => getScopeLabel(row as Closure),
    },
    {
      id: 'status',
      label: 'Status',
      filterType: 'enum' as const,
      enumOptions: Object.values(CALENDAR_DAY_STATUS_LABELS).map((label) => ({
        label,
        value: label,
      })),
      isFilter: true,
      sticky: true,
      width: 128,
      minWidth: 128,
      render: (value) => (
        <Label color={statusColor[Number(value)] ?? 'default'}>
          {CALENDAR_DAY_STATUS_LABELS[Number(value) as CalendarDayStatus] ?? 'Unknown'}
        </Label>
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      align: 'left',
      sticky: true,
      stickyPosition: 'right',
      width: 50,
      minWidth: 50,
      isSort: false,
      isFilter: false,
      excludeFromExport: true,
      render: (_, row) => (
        <ThreeDotsActions
          showViewIcon
          showEditIcon={canDeclare && Number(row.status) === CalendarDayStatus.Active}
          showDeleteIcon={canCancel && Number(row.status) === CalendarDayStatus.Active}
          deleteLabel="Cancel closure"
          handleViewClick={() => handleViewClick(row as Closure)}
          handleEditClick={() => handleEditClick(row as Closure)}
          handleDeleteClick={() => handleCancelClick(row as Closure)}
          showThreeDots={false}
        />
      ),
    },
  ];
  return {
    theme,
    addDialog,
    cancelDialog,
    viewDialog,
    confirmDiscardDialog,
    selectedClosure,
    viewingClosure,
    editingClosureId,
    activeStatusTab,
    setActiveStatusTab,
    standards,
    canDeclare,
    isLoading,
    creating,
    updating,
    cancelling,
    formik,
    statusTabs,
    filteredData,
    getScopeLabel,
    formatTimeRange,
    handleAttemptCloseAddDialog,
    handleConfirmDiscard,
    handleDeclareClick,
    handleCancelClosure,
    columns,
  };
}

type Closure = {
  id: string;
  status: number;
  date: string;
  startTime?: string;
  endTime?: string;
  title: string;
  description?: string;
  appliesToAll: boolean;
  standardId: string;
  notifyParents?: boolean;
  notifyTeachers?: boolean;
  notifyStudents?: boolean;
  autoScanImpacts?: boolean;
};
