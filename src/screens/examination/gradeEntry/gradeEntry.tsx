'use client';

import type { RootState } from 'src/redux/store';
import type { Standards, Organization } from 'src/types/school';

import { LoadingButton } from '@mui/lab';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { Scrollbar } from 'src/components/scrollbar';
import { useSelector, useDispatch } from 'react-redux';
import CustomSelect from 'src/components/custom-select';
import CancelButton from 'src/components/cancel-button';
import SubmitButton from 'src/components/submit-button';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { academicPermissions } from 'src/constants/academic-menu';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { examScheduledStatus } from 'src/enums/exam-scheduled-status';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useGetExamsQuery } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/schedule-examApi';
import { useGetSubjectsQuery } from 'src/redux/classManagementApi/subjectProgressManageApi/subjectProgressManageApi';
import {
  GradeEntryWorkflowStatus,
  GradeEntryWorkflowStatusColor,
  GradeEntryWorkflowStatusLabel,
} from 'src/enums/grade-entry-status';
import {
  Box,
  Card,
  List,
  Chip,
  Paper,
  Stack,
  Alert,
  Button,
  ListItem,
  TextField,
  IconButton,
  Typography,
  Autocomplete,
  ListItemText,
  DialogActions,
  CircularProgress,
} from '@mui/material';
import {
  useVerifyMarksMutation,
  useUnlockMarksMutation,
  useBulkSaveMarksMutation,
  useValidateMarksMutation,
  useSaveDraftMarksMutation,
  useRequestChangesMutation,
  useGetExamMarksSummaryQuery,
  useGetExamMarksAuditLogsQuery,
  usePublishAndLockMarksMutation,
  useSubmitMarksForVerificationMutation,
} from 'src/redux/academicAPI/ExaminationApi/RecordMarksApi/recordMarksApi';

import AssignGrade from './components/assignGradeForm';
import GradeEntryTable from './components/GradeEntryTable';
import { GradeEntryInsights } from './components/GradeEntryInsights';
import { BulkGradeEntryToolbar } from './components/BulkGradeEntryToolbar';
import { GradeEntryReviewDialog } from './components/GradeEntryReviewDialog';
import { useExaminationDiscardGuard } from '../use-examination-discard-guard';
import { GradeEntryToolbarActions } from './components/GradeEntryToolbarActions';
import { ImportMarksPreviewDialog } from './components/ImportMarksPreviewDialog';
import {
  ALL_EXAM_MONTHS,
  getExamMonthRange,
  getDefaultExamMonth,
  buildExamMonthOptions,
} from '../exam-month-filter';

import type { GradeEntryProgressScope } from './grade-entry-progress-link';
import type {
  IExamMarkItem,
  IExamAnalyticsStats,
  IStudentExamGradeEntry,
  IExamMarksWorkflowFlags,
} from './type';

type GradeEntryProps = {
  searchParams?: { subject?: string; assignmentType?: string; examId?: string };
  progressScope?: GradeEntryProgressScope;
};

const GradeEntry = ({ searchParams, progressScope }: GradeEntryProps) => {
  const { permissions } = useSelector((state: RootState) => state.auth);
  const canManageMarks = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.recordMarks}.Add`
  );
  const [subject, setSubject] = useState(progressScope?.subjectId ?? searchParams?.subject ?? '');
  const [assignmentType] = useState(
    searchParams?.assignmentType ? searchParams?.assignmentType : ''
  );
  const [examId, setExamId] = useState(progressScope?.examId ?? searchParams?.examId ?? '');
  const [selectedClass, setClass] = useState(progressScope?.classId ?? '');
  const [selectedDivision, setDivision] = useState(progressScope?.divisionId ?? '');
  const [selectedMonth, setSelectedMonth] = useState(progressScope?.month ?? '');

  const { currentMedium: medium, currentYear } = useSelector(
    (state: RootState) => state.globalState
  );
  const allClass: Standards[] =
    medium?.educationMediumStages?.flatMap((stage: Organization) => stage.standards || []) ?? [];
  const currentClass = allClass.find((item) => item.id === selectedClass) ?? allClass[0];
  const classes = currentClass?.id ?? '';
  const allDivision = currentClass?.divisions ?? [];
  const division =
    (allDivision.find((item) => item.id === selectedDivision) ?? allDivision[0])?.id ?? '';
  const includeAllMonths = progressScope?.month === ALL_EXAM_MONTHS;
  const monthOptions = useMemo(() => buildExamMonthOptions(currentYear, includeAllMonths), [currentYear, includeAllMonths]);
  const selectedMonthRange = useMemo(
    () => getExamMonthRange(monthOptions, selectedMonth),
    [monthOptions, selectedMonth]
  );

  // States for changes protection
  const [isDirty, setIsDirty] = useState(false);
  const [pendingFilterSwitch, setPendingFilterSwitch] = useState<{
    type: 'class' | 'division' | 'subject' | 'month' | 'exam';
    value: any;
  } | null>(null);

  // Autosave State
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [isReviewLoading, setIsReviewLoading] = useState(false);

  // Rows state for bulk operations
  const [tableRows, setTableRows] = useState<IExamMarkItem[]>([]);
  const [editedRows, setEditedRows] = useState<IExamMarkItem[]>([]);
  const [bulkEditRequest, setBulkEditRequest] = useState<{
    id: number;
    studentIds: string[];
    action: 'attendance' | 'marks' | 'remark' | 'clear';
    value?: number | string;
  } | null>(null);

  useEffect(() => {
    if (progressScope) return;
    setSelectedMonth(getDefaultExamMonth(monthOptions));
    setExamId('');
  }, [monthOptions, progressScope]);

  // Dependent dropdown loading
  const handleFilterChange = (
    type: 'class' | 'division' | 'subject' | 'month' | 'exam',
    value: any
  ) => {
    if (isDirty) {
      setPendingFilterSwitch({ type, value });
      return;
    }
    applyFilter(type, value);
  };

  const applyFilter = (type: 'class' | 'division' | 'subject' | 'month' | 'exam', value: any) => {
    if (type === 'class') {
      setClass(value);
      setDivision('');
      setSubject('');
      setExamId('');
    } else if (type === 'division') {
      setDivision(value);
      setSubject('');
      setExamId('');
    } else if (type === 'subject') {
      setSubject(value);
      setExamId('');
    } else if (type === 'month') {
      setSelectedMonth(value);
      setExamId('');
    } else if (type === 'exam') {
      setExamId(value);
    }
    setIsDirty(false);
    setSaveState('idle');
    setTableRows([]);
    setEditedRows([]);
    setAnalyticsStats(null);
    setSelectedStudents([]);
    setBulkEditRequest(null);
  };

  const handleDirtyChange = useCallback((dirty: boolean) => {
    setIsDirty(dirty);
    if (dirty) {
      setSaveState('idle');
    }
  }, []);

  const {
    currentData: subjectData,
    isLoading: isSubjectsLoading,
    isFetching: isSubjectsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSubjectsQuery,
    params: {
      academicMediumId: medium?.id,
      classId: classes,
      divisionId: division,
    },
    options: {
      skip: !(medium?.id && classes && division),
    },
  });

  const subjectOptions = useMemo<{ id: string; name: string }[]>(() => {
    const raw: any[] = Array.isArray(subjectData)
      ? subjectData
      : (subjectData?.data?.items ?? subjectData?.items ?? subjectData?.records ?? []);
    return raw.map((s: any) => ({
      id: s.subjectId ?? s.id ?? '',
      name: s.subjectName ?? s.name ?? '',
    }));
  }, [subjectData]);
  const isLinkedSubjectAvailable =
    !progressScope || subject !== progressScope.subjectId || subjectOptions.some(({ id }) => id === subject);

  const {
    currentData: examData,
    isLoading: isExamsLoading,
    isFetching: isExamsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamsQuery,
    params: {
      AcademicMediumId: medium?.id,
      StandardId: classes,
      DivisionId: division,
      SubjectId: subject,
      Status: examScheduledStatus.Completed,
      StartDate: selectedMonthRange?.startDate,
      EndDate: selectedMonthRange?.endDate,
      MaxResultCount: 1000,
      ...(assignmentType ? { ExamType: assignmentType } : {}),
    },
    options: {
      skip: !(medium?.id && classes && division && subject && selectedMonthRange && isLinkedSubjectAvailable),
    },
  });

  const examOptions = useMemo<{ examId: string; examName: string }[]>(() => {
    const raw: any[] = examData?.data?.items ?? examData?.items ?? [];
    return raw.map((e: any) => ({
      examId: e.examId ?? e.id ?? '',
      examName: e.examName ?? e.name ?? '',
    }));
  }, [examData]);
  const selectedExam = isLinkedSubjectAvailable ? examOptions.find((option) => option.examId === examId) : undefined;
  const linkedExamUnavailable = progressScope?.examId === examId &&
    ((Boolean(subjectData) && !isLinkedSubjectAvailable) || (Boolean(examData) && !selectedExam));

  const [selectedStudent, setSelectedStudent] = useState<IStudentExamGradeEntry | null>(null);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const clearSelection = useCallback(() => setSelectedStudents([]), []);
  const handleRowsChange = useCallback((rows: IExamMarkItem[], edits: IExamMarkItem[]) => {
    setTableRows(rows);
    setEditedRows(edits);
  }, []);
  const [allMarksAssigned, setAllMarksAssigned] = useState(false);
  const [analyticsStats, setAnalyticsStats] = useState<IExamAnalyticsStats | null>(null);

  const [workflowStatus, setWorkflowStatus] = useState<GradeEntryWorkflowStatus>(
    GradeEntryWorkflowStatus.Draft
  );
  const { value: insightsOpen, onTrue: openInsights, onFalse: closeInsights } = useBoolean();

  useEffect(() => {
    closeInsights();
  }, [examId, closeInsights]);

  const { currentData: summaryData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamMarksSummaryQuery,
    params: {
      ExamId: examId,
      SubjectId: subject,
      DivisionId: division,
    },
    options: {
      skip: !(selectedExam && subject && division),
    },
  });

  const targetSummaryData = useMemo(() => {
    if (!summaryData) return null;
    return (summaryData as any).data ?? summaryData;
  }, [summaryData]);

  const handleWorkflowFlagsChange = useCallback((flags: IExamMarksWorkflowFlags) => {
    setWorkflowStatus(flags.workflowStatus as GradeEntryWorkflowStatus);
  }, []);

  const viewSubmissionDialog = useBoolean();
  const publishMarksDialog = useBoolean();

  // Review & Verification Workflow Dialogs
  const importMarksDialog = useBoolean();
  const reviewDialog = useBoolean();
  const keyboardHelpDialog = useBoolean();
  const auditLogsDialog = useBoolean();
  const requestChangesDialog = useBoolean();
  const unlockDialog = useBoolean();

  // Controlled note inputs for Request Corrections / Unlock dialogs
  const [reviewerNote, setReviewerNote] = useState('');
  const [reviewerNoteError, setReviewerNoteError] = useState('');
  const [unlockReason, setUnlockReason] = useState('');
  const [unlockReasonError, setUnlockReasonError] = useState('');

  // Reset note fields whenever the dialogs close so stale/autofilled text never persists
  useEffect(() => {
    if (!requestChangesDialog.value) {
      setReviewerNote('');
      setReviewerNoteError('');
    }
  }, [requestChangesDialog.value]);

  useEffect(() => {
    if (!unlockDialog.value) {
      setUnlockReason('');
      setUnlockReasonError('');
    }
  }, [unlockDialog.value]);

  // Audit Logs data query
  const { data: auditLogsData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamMarksAuditLogsQuery,
    params: {
      examId,
      subjectId: subject,
      divisionId: division,
    },
    options: {
      skip: !auditLogsDialog.value || !(examId && subject && division),
    },
  });

  const resolvedAuditLogs = useMemo(() => {
    if (!auditLogsData) return [];
    return (auditLogsData as any).data ?? auditLogsData;
  }, [auditLogsData]);

  const handleSelectStudent = (studentId: string) => {
    setSelectedStudents((prev) => {
      if (prev.includes(studentId)) {
        return prev.filter((id) => id !== studentId);
      }
      return [...prev, studentId];
    });
  };

  // Mutations
  const [publishExamMarks, { isLoading: isPublishLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePublishAndLockMarksMutation,
  });

  const [saveDraftMarks, { isLoading: isSaveDraftLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSaveDraftMarksMutation,
  });

  const [submitMarksForVerification, { isLoading: isSubmitLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSubmitMarksForVerificationMutation,
  });

  const [verifyMarks, { isLoading: isVerifyLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useVerifyMarksMutation,
  });

  const [bulkSaveMarks, { isLoading: isBulkSaveLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useBulkSaveMarksMutation,
  });

  const [validateMarks, { data: validationData }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useValidateMarksMutation,
  });

  const [requestChanges, { isLoading: isRequestChangesLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRequestChangesMutation,
  });

  const [unlockMarks, { isLoading: isUnlockLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUnlockMarksMutation,
  });

  const resolvedValidation = useMemo(() => {
    if (!validationData) return { isValid: true, blockers: [], warnings: [] };
    const data = (validationData as any).data ?? validationData;
    return {
      isValid: data.isValid ?? true,
      blockers: data.blockers ?? [],
      warnings: data.warnings ?? [],
    };
  }, [validationData]);

  // Bulk operation actions stay local; Save Draft persists them in one API call.
  const queueBulkEdit = useCallback(
    (action: 'attendance' | 'marks' | 'remark' | 'clear', value?: number | string) => {
      if (!canManageMarks || selectedStudents.length === 0) return;
      setBulkEditRequest({
        id: Date.now(),
        studentIds: selectedStudents,
        action,
        value,
      });
      setSelectedStudents([]);
      setSaveState('idle');
    },
    [canManageMarks, selectedStudents]
  );

  const handleBulkMarkAttendance = async (attendance: number) => {
    queueBulkEdit('attendance', attendance);
    shikshaMitraToast.success({
      message: `Marked ${selectedStudents.length} students locally. Click Save Draft to save.`,
    });
  };

  const handleBulkApplyMarks = async (marks: number | string) => {
    const numMarks = Number(marks);
    const selectedIds = new Set(selectedStudents);
    const selectedRows = tableRows.filter((r) => selectedIds.has(r.studentId));
    const maxTotalMarks =
      selectedRows.length > 0 ? Math.max(...selectedRows.map((r) => r.totalMarks ?? 100)) : 100;

    if (numMarks > maxTotalMarks) {
      shikshaMitraToast.error({
        message: `Obtained marks (${numMarks}) cannot be greater than Total Marks (${maxTotalMarks}).`,
      });
      return;
    }

    queueBulkEdit('marks', marks);
    shikshaMitraToast.success({
      message: `Applied marks ${marks} locally. Click Save Draft to save.`,
    });
  };

  const handleBulkApplyRemark = async (remark: string) => {
    queueBulkEdit('remark', remark);
    shikshaMitraToast.success({
      message: `Applied custom remark locally. Click Save Draft to save.`,
    });
  };

  const handleBulkClearMarks = async () => {
    queueBulkEdit('clear');
    shikshaMitraToast.success({ message: `Cleared marks locally. Click Save Draft to save.` });
  };

  // CSV/Spreadsheet Template Export/Import
  const handleExportTemplate = () => {
    try {
      const headers = [
        'Roll Number',
        'Student Name',
        'Attendance (Present/Absent/MedicalLeave/Exempted)',
        'Obtained Marks',
        'Remarks',
      ];
      const csvRows = [headers.join(',')];

      tableRows.forEach((row) => {
        const attLabel =
          row.attendanceStatus === 1
            ? 'Absent'
            : row.attendanceStatus === 2
              ? 'MedicalLeave'
              : row.attendanceStatus === 3
                ? 'Exempted'
                : 'Present';
        csvRows.push(
          [
            `"${row.rollNo || ''}"`,
            `"${row.studentName}"`,
            `"${attLabel}"`,
            row.marks !== null ? row.marks : '',
            `"${row.feedback || ''}"`,
          ].join(',')
        );
      });

      const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute(
        'download',
        `Grade_Entry_${subjectOptions.find((s) => s.id === subject)?.name || 'Template'}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      shikshaMitraToast.success({ message: 'CSV Template downloaded successfully.' });
    } catch (e) {
      console.error(e);
    }
  };

  const handleImportSpreadsheet = async (importedRows: any[]) => {
    if (!canManageMarks) return;
    try {
      await bulkSaveMarks({
        examId,
        body: { subjectId: subject, divisionId: division, rows: importedRows },
      }).unwrap();
      importMarksDialog.onFalse();
      setIsDirty(false);
      setSaveState('saved');
      shikshaMitraToast.success({
        message: `Successfully imported ${importedRows.length} student records.`,
      });
    } catch (e) {
      console.error(e);
    }
  };

  // Review before submit validation trigger
  const handleTriggerReview = async () => {
    if (!canManageMarks || !examId || !division || !subject || isReviewLoading || saveState === 'saving') return;

    setIsReviewLoading(true);
    try {
      const focusedElement = document.activeElement;
      if (
        focusedElement instanceof HTMLElement &&
        focusedElement.matches('input, textarea, [role="combobox"]')
      ) {
        focusedElement.blur();
      }

      if (editedRows.length > 0) {
        setSaveState('saving');
        await bulkSaveMarks({
          examId,
          body: { subjectId: subject, divisionId: division, rows: buildMarksPayload(editedRows) },
        }).unwrap();
        await saveDraftMarks({ examId, divisionId: division, subjectId: subject }).unwrap();
        setIsDirty(false);
        setSaveState('saved');
      }
      await validateMarks({ examId, divisionId: division, subjectId: subject }).unwrap();
      reviewDialog.onTrue();
    } catch (e) {
      console.error(e);
      if (editedRows.length > 0) {
        setSaveState('failed');
      }
      shikshaMitraToast.error({
        message: 'Unable to prepare grade review. Please check your connection and try again.',
      });
    } finally {
      setIsReviewLoading(false);
    }
  };

  const handleFinalSubmit = async () => {
    if (!canManageMarks) return;
    try {
      await submitMarksForVerification({
        examId,
        divisionId: division,
        subjectId: subject,
      }).unwrap();
      reviewDialog.onFalse();
      setWorkflowStatus(GradeEntryWorkflowStatus.Submitted);
      setIsDirty(false);
      shikshaMitraToast.success({ message: 'Marks successfully submitted for verification.' });
    } catch (e) {
      console.error(e);
    }
  };

  const handlePublishMarks = async () => {
    if (!canManageMarks || !examId || !division || !subject) return;
    try {
      await publishExamMarks({ examId, divisionId: division, subjectId: subject }).unwrap();
      publishMarksDialog.onFalse();
      setWorkflowStatus(GradeEntryWorkflowStatus.Published);
      setIsDirty(false);
      shikshaMitraToast.success({
        message: `Marks published successfully for ${examOptions.find((o) => o.examId === examId)?.examName ?? 'selected exam'}.`,
      });
    } catch (error) {
      console.error('[GradeEntry] Failed to publish marks:', error);
    }
  };

  const buildMarksPayload = useCallback(
    (rows: IExamMarkItem[]) =>
      rows.map((row) => {
        const attendanceStatus = row.attendanceStatus ?? 0;
        return {
          studentId: row.studentId,
          attendanceStatus,
          obtainedMarks: attendanceStatus === 0 ? row.marks : null,
          feedback: attendanceStatus === 0 ? (row.feedback ?? '') : '',
        };
      }),
    []
  );

  const handleWorkflowAction = async (action: 'draft' | 'verify') => {
    if (!canManageMarks || !examId || !division || !subject) return;
    if (action === 'draft' && (!tableRows.length || !editedRows.length)) return;
    const params = { examId, divisionId: division, subjectId: subject };
    const actionMap = {
      draft: {
        fn: saveDraftMarks,
        next: GradeEntryWorkflowStatus.Draft,
        msg: 'Draft saved successfully.',
      },
      verify: {
        fn: verifyMarks,
        next: GradeEntryWorkflowStatus.Verified,
        msg: 'Marks verified successfully.',
      },
    };
    const { fn, next, msg } = actionMap[action];
    try {
      if (action === 'draft') {
        setSaveState('saving');
        await bulkSaveMarks({
          examId,
          body: { subjectId: subject, divisionId: division, rows: buildMarksPayload(editedRows) },
        }).unwrap();
      }
      await fn(params).unwrap();
      setWorkflowStatus(next);
      setIsDirty(false);
      if (action === 'draft') setSaveState('saved');
      shikshaMitraToast.success({ message: msg });
    } catch (error) {
      if (action === 'draft') setSaveState('failed');
      console.error(`[GradeEntry] Failed to ${action}:`, error);
    }
  };

  const handleRetrySave = async () => {
    await handleWorkflowAction('draft');
  };

  const handleRequestChanges = async () => {
    if (!canManageMarks) return;
    const note = reviewerNote.trim();
    if (!note) {
      setReviewerNoteError('Reviewer note is required. Describe what needs to be corrected.');
      return;
    }
    try {
      await requestChanges({
        examId,
        body: { subjectId: subject, divisionId: division, reviewerNote: note },
      }).unwrap();
      requestChangesDialog.onFalse();
      setWorkflowStatus(GradeEntryWorkflowStatus.ChangesRequested);
      shikshaMitraToast.success({ message: 'Correction request successfully sent.' });
    } catch (e) {
      console.error(e);
    }
  };

  const handleUnlockMarks = async () => {
    if (!canManageMarks) return;
    const reason = unlockReason.trim();
    if (!reason) {
      setUnlockReasonError('Unlock reason is required for the audit trail.');
      return;
    }
    try {
      await unlockMarks({
        examId,
        body: { subjectId: subject, divisionId: division, reason },
      }).unwrap();
      unlockDialog.onFalse();
      setWorkflowStatus(GradeEntryWorkflowStatus.Draft);
      setIsDirty(false);
      shikshaMitraToast.success({ message: 'Marks successfully unlocked back to Draft.' });
    } catch (e) {
      console.error(e);
    }
  };

  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const dispatch = useDispatch();

  const [isStudentFormBusy, setIsStudentFormBusy] = useState(false);
  const closeStudentForm = () => {
    viewSubmissionDialog.onFalse();
    setSelectedStudent(null);
    dispatch(setIsChanges(false));
  };
  const studentFormClose = useExaminationDiscardGuard(
    viewSubmissionDialog.value && isChanges,
    'Your unsaved marks and feedback for this student will be lost.',
    viewSubmissionDialog.value && isStudentFormBusy
  );
  const handleClose = (_event?: unknown, submitted?: boolean) => {
    if (submitted) closeStudentForm();
    else studentFormClose.requestNavigation(closeStudentForm);
  };

  const actions = useCallback(
    ({ row, isLocked: locked }: any) => {
      if (!canManageMarks) return null;
      if (locked) {
        return (
          <CustomTooltip
            title="Marks can be edited only in Draft or Changes Requested status."
            placement="left"
          >
            <span>
              <IconButton size="small" disabled aria-label={`Marks locked for ${row.studentName}`}>
                <Iconify icon="solar:lock-bold" width={18} sx={{ color: 'text.disabled' }} />
              </IconButton>
            </span>
          </CustomTooltip>
        );
      }
      return (
        <CustomTooltip title={row.status === 1 ? 'Update Marks' : 'Assign Marks'} placement="left">
          <IconButton
            aria-label={`${row.status === 1 ? 'Update' : 'Assign'} marks for ${row.studentName} (${row.grNo})`}
            size="small"
            onClick={() => {
              viewSubmissionDialog.onTrue();
              setSelectedStudent({ ...row, subjectId: subject, examId: row.examId || examId });
            }}
          >
            <Iconify
              icon={row.status === 1 ? GlobalIcons.edit : 'mdi:arrow-right-circle'}
              width={18}
            />
          </IconButton>
        </CustomTooltip>
      );
    },
    [canManageMarks, viewSubmissionDialog, subject, examId]
  );

  const isGradeEntryEditable =
    workflowStatus === GradeEntryWorkflowStatus.Draft ||
    workflowStatus === GradeEntryWorkflowStatus.ChangesRequested;
  const isGradeEntryLocked = !canManageMarks || !isGradeEntryEditable;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: { xs: 'auto', md: 1 }, minHeight: 0 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        <CustomBreadcrumbs
          sx={{ mb: 1, flexShrink: 0 }}
          heading="Grade Entry"
          description={
            <Box sx={{ p: 1.5, maxWidth: 350 }}>
              <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                Grade Entry Workflow
              </Typography>
              <Box component="ol" sx={{ m: 0, pl: 2.5, '& li': { mb: 0.5 } }}>
                <Typography component="li" variant="caption" color="text.secondary">
                  Select the class, division, subject, month, and completed exam to load its roster.
                </Typography>
                <Typography component="li" variant="caption" color="text.secondary">
                  Enter marks or record attendance. Save a draft to continue later.
                </Typography>
                <Typography component="li" variant="caption" color="text.secondary">
                  When all students have marks or an attendance status, review and submit for verification.
                </Typography>
              </Box>
            </Box>
          }
          links={[
            { name: 'Academics', href: '/academic/dashboard' },
            { name: 'Examination', href: '/academic/scheduleExam' },
            { name: 'Grade Entry' },
          ]}
        />

        <Box
          display="grid"
          sx={{
            borderRadius: 1,
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            flexShrink: 0,
            p: 1,
            gap: 1,
            mb: 1,
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              sm: 'repeat(auto-fit, minmax(min(100%, 210px), 248px))',
            },
            '& > *': { width: '100%', minWidth: 0 },
          }}
        >
          <CustomSelect
            options={allClass}
            label="Class"
            value={classes}
            onChange={(val) => handleFilterChange('class', val as string)}
            labelKey="name"
            valueKey="id"
          />
          <CustomSelect
            options={allDivision}
            label="Division"
            value={division}
            onChange={(val) => handleFilterChange('division', val as string)}
            labelKey="name"
            valueKey="id"
            disabled={!classes}
          />
          <CustomSelect
            label="Subject"
            disabled={!division}
            options={subjectOptions}
            labelKey="name"
            valueKey="id"
            isLoading={isSubjectsLoading || isSubjectsFetching}
            onChange={(val) => handleFilterChange('subject', val as string)}
            value={subject}
          />
          <CustomSelect
            label="Month"
            disabled={!subject || monthOptions.length === 0}
            options={monthOptions}
            labelKey="label"
            valueKey="value"
            onChange={(val) => handleFilterChange('month', val as string)}
            value={selectedMonth}
          />
          <CustomTooltip
            placement="top"
            title={examId && examOptions.find((o) => o.examId === examId)?.examName}
          >
            <Autocomplete
              disabled={!subject || !selectedMonth}
              loading={isExamsLoading || isExamsFetching}
              options={examOptions}
              getOptionLabel={(option: any) => option.examName || ''}
              isOptionEqualToValue={(option, value) => option.examId === value.examId}
              value={selectedExam ?? null}
              onChange={(_event, newValue) => {
                handleFilterChange('exam', newValue?.examId || '');
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Exam title"
                  size="small"
                  fullWidth
                />
              )}
            />
          </CustomTooltip>
        </Box>

        {linkedExamUnavailable && (
          <Alert severity="warning" sx={{ mb: 1 }}>This Marks Entry selection is unavailable. Choose the subject and exam from the filters.</Alert>
        )}

        {selectedExam && (
          <Paper
            elevation={0}
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              flexShrink: 0,
              gap: 1,
              px: 1,
              py: 0.75,
              minHeight: 62,
              borderRadius: 1,
              border: '1px solid',
              borderColor: 'divider',
              mb: 1,
            }}
          >
            <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap sx={{ gap: 1.5 }}>
              {[
                {
                  icon: 'solar:diploma-bold',
                  value: selectedExam.examName,
                },
                {
                  icon: 'solar:book-2-bold',
                  value: `Subject: ${subjectOptions.find((option) => option.id === subject)?.name ?? '—'}`,
                },
                {
                  icon: 'solar:users-group-rounded-bold',
                  value: `${allClass.find((item) => item.id === classes)?.name ?? '—'} / ${allDivision.find((item) => item.id === division)?.name ?? '—'}`,
                },
                {
                  icon: 'solar:checklist-minimalistic-bold',
                  value: `Subjects to publish: ${targetSummaryData?.pendingPublishedCount ?? '—'}`,
                },
              ].map((info, index) => (
                <React.Fragment key={info.icon}>
                  {index === 2 && (
                    <Box
                      aria-hidden="true"
                      sx={{
                        alignSelf: 'stretch',
                        borderLeft: '1px solid',
                        borderColor: 'divider',
                        mx: 0.25,
                      }}
                    />
                  )}
                  <Stack direction="row" alignItems="center" spacing={0.75}>
                    <Iconify icon={info.icon} width={14} sx={{ color: 'text.disabled' }} />
                    <Typography variant="caption" color="text.secondary">
                      {info.value}
                    </Typography>
                  </Stack>
                </React.Fragment>
              ))}
              <Label color={GradeEntryWorkflowStatusColor[workflowStatus] as any} variant="soft">
                {GradeEntryWorkflowStatusLabel[workflowStatus]}
              </Label>
            </Stack>

            <Stack
              direction="row"
              alignItems="center"
              justifyContent="flex-end"
              sx={{ width: { xs: '100%', md: 'auto' }, flexWrap: 'wrap', gap: 1, ml: 'auto' }}
            >
              {saveState !== 'idle' && (
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="center"
                  spacing={0.5}
                  sx={{
                    minWidth: 132,
                    flex: '0 0 132px',
                    whiteSpace: 'nowrap',
                    color: 'text.secondary',
                  }}
                >
                  {saveState === 'saving' ? (
                    <CircularProgress size={13} color="inherit" />
                  ) : (
                    <Iconify
                      icon={saveState === 'saved' ? 'solar:check-circle-bold' : 'solar:danger-bold'}
                      width={14}
                      sx={{ color: saveState === 'saved' ? 'text.secondary' : 'error.main' }}
                    />
                  )}
                  <Typography variant="caption" color="text.secondary" aria-live="polite">
                    {saveState === 'saving'
                      ? 'Saving…'
                      : saveState === 'saved'
                        ? 'Saved'
                        : 'Not saved ·'}
                  </Typography>
                  {canManageMarks && saveState === 'failed' && (
                    <Button
                      size="small"
                      variant="text"
                      color="inherit"
                      onClick={handleRetrySave}
                      sx={{ minWidth: 0, p: 0, color: 'text.primary' }}
                    >
                      Retry
                    </Button>
                  )}
                </Stack>
              )}
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<Iconify icon="solar:chart-2-outline" width={18} />}
                onClick={openInsights}
                disabled={!tableRows.length}
              >
                View all insights
              </Button>
              <GradeEntryToolbarActions
                canManageMarks={canManageMarks}
                canSaveDraft={tableRows.length > 0 && editedRows.length > 0}
                workflowStatus={workflowStatus}
                allMarksAssigned={allMarksAssigned && saveState !== 'saving'}
                isSaveDraftLoading={isSaveDraftLoading}
                isBulkSaveLoading={isBulkSaveLoading}
                isReviewLoading={isReviewLoading}
                isRequestChangesLoading={isRequestChangesLoading}
                isVerifyLoading={isVerifyLoading}
                isPublishLoading={isPublishLoading}
                isUnlockLoading={isUnlockLoading}
                onSaveDraft={() => handleWorkflowAction('draft')}
                onReview={handleTriggerReview}
                onRequestChanges={requestChangesDialog.onTrue}
                onVerify={() => handleWorkflowAction('verify')}
                onPublish={publishMarksDialog.onTrue}
                onUnlock={unlockDialog.onTrue}
              />{' '}
            </Stack>
          </Paper>
        )}
        <GradeEntryInsights
          open={insightsOpen}
          onClose={closeInsights}
          stats={analyticsStats}
          allMarksAssigned={allMarksAssigned}
          workflowStatus={workflowStatus}
        />
        {selectedExam ? (
          <Box
            sx={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              flex: { xs: '0 0 auto', md: 1 },
              minHeight: { xs: 'auto', md: 0 },
              overflow: 'hidden',
            }}
          >
            {/* Bulk actions toolbar */}
            {!isGradeEntryLocked && tableRows.length > 0 && (
              <BulkGradeEntryToolbar
                selectedCount={selectedStudents.length}
                onClearSelection={clearSelection}
                onMarkPresent={() => handleBulkMarkAttendance(0)}
                onMarkAbsent={() => handleBulkMarkAttendance(1)}
                onApplyMarks={handleBulkApplyMarks}
                onApplyRemark={handleBulkApplyRemark}
                onClearMarks={handleBulkClearMarks}
                onExport={handleExportTemplate}
                onImport={importMarksDialog.onTrue}
              />
            )}

            <GradeEntryTable
              key={`${classes}:${division}:${subject}:${examId}`}
              selectedStudents={selectedStudents}
              handleSelectStudent={handleSelectStudent}
              actions={actions}
              classId={classes}
              divisionId={division}
              subjectId={subject}
              examId={examId}
              isLocked={isGradeEntryLocked || saveState === 'saving'}
              onAllAssignedChange={setAllMarksAssigned}
              onDirtyChange={handleDirtyChange}
              onStatsChange={setAnalyticsStats}
              onWorkflowFlagsChange={handleWorkflowFlagsChange}
              onRowsChange={handleRowsChange}
              onClearSelection={clearSelection}
              resetEdits={saveState === 'saved'}
              rosterPending={targetSummaryData?.pending}
              bulkEditRequest={bulkEditRequest}
            />
          </Box>
        ) : (
          <Card
            sx={{
              flex: 1,
              minHeight: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              border: (theme) => `1px dashed ${theme.palette.divider}`,
              bgcolor: (theme) => `rgba(${theme.palette.grey['500Channel']} / 0.03)`,
              boxShadow: 'var(--shadows-2)',
            }}
          >
            <EmptyContent
              title="Please select an exam"
              description="Choose an exam title from the filters above to view students and start entering marks."
              sx={{ maxWidth: 460, py: 3 }}
            />
          </Card>
        )}

        {/* Dialogs and drawers */}
        <CustomDialog
          open={canManageMarks && viewSubmissionDialog.value}
          handleClose={() => handleClose()}
          hasForm={false}
          guardUnsavedChanges={false}
          disableClose={isStudentFormBusy}
          title={selectedStudent?.status === 1 ? 'Update Marks' : 'Assign Marks'}
          titleInfo="Enter attendance, marks, and feedback for the selected student."
          maxWidth="sm"
        >
          <AssignGrade
            data={selectedStudent}
            className={allClass.find((item) => item.id === classes)?.name}
            divisionName={allDivision.find((item) => item.id === division)?.name}
            onClose={handleClose}
            onBusyChange={setIsStudentFormBusy}
          />
        </CustomDialog>
        {studentFormClose.confirmation}

        <ImportMarksPreviewDialog
          open={canManageMarks && importMarksDialog.value}
          onClose={importMarksDialog.onFalse}
          studentList={tableRows.map((r) => ({
            studentId: r.studentId,
            studentName: r.studentName,
            rollNo: r.rollNo || '',
            totalMarks: r.totalMarks,
          }))}
          onImport={handleImportSpreadsheet}
          isLoading={isBulkSaveLoading}
        />

        <GradeEntryReviewDialog
          open={canManageMarks && reviewDialog.value}
          onClose={reviewDialog.onFalse}
          stats={{
            totalCount: analyticsStats?.totalCount ?? 0,
            gradedCount: (analyticsStats?.totalCount ?? 0) - (analyticsStats?.pendingCount ?? 0),
            pendingCount: analyticsStats?.pendingCount ?? 0,
            passCount: analyticsStats?.passCount ?? 0,
            failCount: analyticsStats?.failCount ?? 0,
            averageMarks: analyticsStats?.averageMarks ?? 0,
            highestMarks: analyticsStats?.highestMarks ?? 0,
            lowestMarks: analyticsStats?.lowestMarks ?? 0,
          }}
          validation={resolvedValidation}
          onFix={(studentId) => {
            reviewDialog.onFalse();
            setTimeout(() => {
              const el = document.querySelector(
                `input[data-student-id="${studentId}"][data-col-type="marks"]`
              ) as HTMLInputElement;
              el?.focus();
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 300);
          }}
          onSubmit={handleFinalSubmit}
          submitLabel="Confirm & Submit marks"
          isSubmitLoading={isSubmitLoading}
        />

        {/* Keyboard Shortcuts Dialog */}
        <CustomDialog
          open={keyboardHelpDialog.value}
          handleClose={keyboardHelpDialog.onFalse}
          title={
            <Box
              display="flex"
              flexDirection="row"
              gap={1}
              alignItems="center"
              component="span"
              sx={{ fontWeight: 'normal' }}
            >
              <Box component="span" sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
                Keyboard Cell Navigation Shortcuts
              </Box>
              <CustomTooltip
                arrow
                placement="right"
                title="Use these keyboard shortcuts to navigate and edit grade input fields quickly."
              >
                <Iconify
                  icon={GlobalIcons.info}
                  sx={{ cursor: 'pointer' }}
                  color="info.main"
                  width={16}
                  height={16}
                />
              </CustomTooltip>
            </Box>
          }
          maxWidth="xs"
          hasForm={false}
        >
          <Scrollbar sx={{ height: '350px' }}>
            <List>
              {[
                { key: 'Enter / ArrowDown', desc: 'Save and move to next student cell' },
                { key: 'ArrowUp', desc: 'Move to previous student cell' },
                { key: 'ArrowRight', desc: 'Move focus from marks input to remarks input' },
                { key: 'ArrowLeft', desc: 'Move focus from remarks input back to marks input' },
                { key: 'Tab', desc: 'Navigate to next control' },
                { key: 'Esc', desc: 'Revert active inline edits' },
              ].map((shortcut) => (
                <ListItem key={shortcut.key} sx={{ py: 0.75 }}>
                  <ListItemText
                    primary={
                      <Chip
                        label={shortcut.key}
                        size="small"
                        variant="soft"
                        color="primary"
                        sx={{ fontWeight: 700 }}
                      />
                    }
                    secondary={shortcut.desc}
                    secondaryTypographyProps={{ variant: 'caption', sx: { mt: 0.5 } }}
                  />
                </ListItem>
              ))}
            </List>
          </Scrollbar>
          <DialogActions>
            <SubmitButton buttonText="Got it" onClick={keyboardHelpDialog.onFalse} />
          </DialogActions>
        </CustomDialog>

        {/* Audit Logs Dialog */}
        <CustomDialog
          open={auditLogsDialog.value}
          handleClose={auditLogsDialog.onFalse}
          title={
            <Box
              display="flex"
              flexDirection="row"
              gap={1}
              alignItems="center"
              component="span"
              sx={{ fontWeight: 'normal' }}
            >
              <Box component="span" sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
                Marks Revision Audit Logs
              </Box>
              <CustomTooltip
                arrow
                placement="right"
                title="Review grade change logs, workflow updates, and auditor comments."
              >
                <Iconify
                  icon={GlobalIcons.info}
                  sx={{ cursor: 'pointer' }}
                  color="info.main"
                  width={16}
                  height={16}
                />
              </CustomTooltip>
            </Box>
          }
          maxWidth="sm"
          hasForm={false}
        >
          <DialogScrollContent>
            <List>
              {resolvedAuditLogs.length === 0 ? (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ p: 2, textAlign: 'center' }}
                >
                  No historical revision records found.
                </Typography>
              ) : (
                resolvedAuditLogs.map((log: any, idx: number) => (
                  <ListItem
                    key={idx}
                    sx={{
                      borderBottom: '1px solid divider',
                      '&:last-child': { borderBottom: 'none' },
                    }}
                  >
                    <ListItemText
                      primary={log.action}
                      secondary={
                        <>
                          <Typography component="span" variant="body2" color="text.primary">
                            By {log.changedBy}
                          </Typography>
                          {` — ${log.details}`}
                          <Typography
                            variant="caption"
                            display="block"
                            color="text.secondary"
                            sx={{ mt: 0.5 }}
                          >
                            {new Date(log.timestamp).toLocaleString()}
                          </Typography>
                        </>
                      }
                    />
                  </ListItem>
                ))
              )}
            </List>
          </DialogScrollContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <CancelButton buttonText="Close" onClick={auditLogsDialog.onFalse} />
          </DialogActions>
        </CustomDialog>

        {/* Request Changes Note Dialog */}
        <CustomDialog
          open={canManageMarks && requestChangesDialog.value}
          handleClose={requestChangesDialog.onFalse}
          title={
            <Box
              display="flex"
              flexDirection="row"
              gap={1}
              alignItems="center"
              component="span"
              sx={{ fontWeight: 'normal' }}
            >
              <Box component="span" sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
                Request Grade Corrections
              </Box>
              <CustomTooltip
                arrow
                placement="right"
                title="Send the grade entry back to the teacher with reviewer notes for corrections."
              >
                <Iconify
                  icon={GlobalIcons.info}
                  sx={{ cursor: 'pointer' }}
                  color="info.main"
                  width={16}
                  height={16}
                />
              </CustomTooltip>
            </Box>
          }
          maxWidth="xs"
          hasForm={false}
        >
          <DialogScrollContent>
            <TextField
              id="reviewer-note-input"
              name="reviewer-note"
              multiline
              rows={4}
              fullWidth
              required
              label="Reviewer Note"
              placeholder="e.g. Please verify Roll #4 obtained marks, looks lower than average..."
              value={reviewerNote}
              onChange={(e) => {
                setReviewerNote(e.target.value);
                if (reviewerNoteError) setReviewerNoteError('');
              }}
              error={Boolean(reviewerNoteError)}
              helperText={
                reviewerNoteError ||
                'Mention the roll number and correction needed. This note is sent to the teacher.'
              }
              autoComplete="off"
              slotProps={{
                htmlInput: { maxLength: 500 },
                formHelperText: { sx: { whiteSpace: 'normal' } },
              }}
            />
          </DialogScrollContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <CancelButton
              onClick={() => {
                setReviewerNoteError('');
                requestChangesDialog.onFalse();
              }}
            />
            <SubmitButton
              buttonText="Request Changes"
              loading={isRequestChangesLoading}
              startIcon={<Iconify icon="solar:close-circle-bold" />}
              onClick={handleRequestChanges}
            />
          </DialogActions>
        </CustomDialog>

        {/* Unlock Marks Reason Dialog */}
        <CustomDialog
          open={canManageMarks && unlockDialog.value}
          handleClose={unlockDialog.onFalse}
          title={
            <Box
              display="flex"
              flexDirection="row"
              gap={1}
              alignItems="center"
              component="span"
              sx={{ fontWeight: 'normal' }}
            >
              <Box component="span" sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
                Unlock Published Marks
              </Box>
              <CustomTooltip
                arrow
                placement="right"
                title="Unlock the published grades to allow editing and revision."
              >
                <Iconify
                  icon={GlobalIcons.info}
                  sx={{ cursor: 'pointer' }}
                  color="info.main"
                  width={16}
                  height={16}
                />
              </CustomTooltip>
            </Box>
          }
          maxWidth="xs"
          hasForm={false}
        >
          <DialogScrollContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2, pt: 1 }}>
              Are you sure you want to unlock published marks? Provide an unlock reason for audit
              trail:
            </Typography>
            <TextField
              id="unlock-reason-input"
              name="unlock-reason"
              multiline
              rows={3}
              fullWidth
              required
              label="Unlock Reason"
              placeholder="e.g. Correcting clerical mistake in roll #8..."
              value={unlockReason}
              onChange={(e) => {
                setUnlockReason(e.target.value);
                if (unlockReasonError) setUnlockReasonError('');
              }}
              error={Boolean(unlockReasonError)}
              helperText={unlockReasonError || 'This reason is recorded in the marks audit logs.'}
              autoComplete="off"
              slotProps={{
                htmlInput: { maxLength: 500 },
                formHelperText: { sx: { whiteSpace: 'normal' } },
              }}
            />
          </DialogScrollContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <CancelButton
              onClick={() => {
                setUnlockReasonError('');
                unlockDialog.onFalse();
              }}
            />
            <SubmitButton
              buttonText="Confirm Unlock"
              loading={isUnlockLoading}
              startIcon={<Iconify icon="solar:lock-open-bold" />}
              onClick={handleUnlockMarks}
            />
          </DialogActions>
        </CustomDialog>

        {/* Unsaved Changes switch confirmation */}
        <ConfirmDialog
          open={Boolean(pendingFilterSwitch)}
          onClose={() => setPendingFilterSwitch(null)}
          title="Discard Unsaved Changes?"
          icon="warning"
          cancelText="Keep editing"
          content="Changing the selection will discard unsaved marks in this table."
          action={
            <Button
              variant="contained"
              color="error"
              size="small"
              startIcon={<Iconify icon={GlobalIcons.delete} /> }
              onClick={() => {
                if (pendingFilterSwitch) {
                  applyFilter(pendingFilterSwitch.type, pendingFilterSwitch.value);
                  setPendingFilterSwitch(null);
                }
              }}
            >
              Discard changes
            </Button>
          }
        />

        <ConfirmDialog
          open={canManageMarks && publishMarksDialog.value}
          onClose={() => {
            publishMarksDialog.onFalse();
          }}
          title="Publish Marks?"
          icon="warning"
          content={
            <>
              Are you sure you want to publish marks for{' '}
              <strong>{examOptions.find((o) => o.examId === examId)?.examName ?? examId}</strong>?
              This will make the marks visible to students and parents and lock editing.
            </>
          }
          action={
            <LoadingButton
              variant="contained"
              size="small"
              loading={isPublishLoading}
              startIcon={<Iconify icon={GlobalIcons.publish} />}
              onClick={handlePublishMarks}
            >
              Publish and lock
            </LoadingButton>
          }
        />
      </Box>
    </Box>
  );
};

export default GradeEntry;
