import type { RootState } from 'src/redux/store';
import type { Standards, Organization } from 'src/types/school';

import { IconButton } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useSelector, useDispatch } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { academicPermissions } from 'src/constants/academic-menu';
import { useMemo, useState, useEffect, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { examScheduledStatus } from 'src/enums/exam-scheduled-status';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { GradeEntryWorkflowStatus } from 'src/enums/grade-entry-status';
import { useGetExamsQuery } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/schedule-examApi';
import { useGetSubjectsQuery } from 'src/redux/classManagementApi/subjectProgressManageApi/subjectProgressManageApi';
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

import { type GradeEntryProps } from './grade-entry-props';
import { useExaminationDiscardGuard } from '../use-examination-discard-guard';
import {
  ALL_EXAM_MONTHS,
  getExamMonthRange,
  getDefaultExamMonth,
  buildExamMonthOptions,
} from '../exam-month-filter';

import type {
  IExamMarkItem,
  IExamAnalyticsStats,
  IStudentExamGradeEntry,
  IExamMarksWorkflowFlags,
} from './type';

export function useGradeEntry({ searchParams, progressScope }: GradeEntryProps) {
  const { permissions } = useSelector((state: RootState) => state.auth);
  const canManageMarks = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.recordMarks}.Add`
  );
  const canVerifyMarks = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.recordMarks}.Verify`
  );
  const canPublishMarks = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.recordMarks}.Publish`
  );
  const canUnlockMarks = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.recordMarks}.Unlock`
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
  const monthOptions = useMemo(
    () => buildExamMonthOptions(currentYear, includeAllMonths),
    [currentYear, includeAllMonths]
  );
  const selectedMonthRange = useMemo(
    () => getExamMonthRange(monthOptions, selectedMonth),
    [monthOptions, selectedMonth]
  );

  // States for changes protection
  const [isDirty, setIsDirty] = useState(false);
  const [pendingFilterSwitch, setPendingFilterSwitch] = useState<{
    type: 'class' | 'division' | 'subject' | 'month' | 'exam';
    value: string;
  } | null>(null);

  // Autosave State
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [isReviewLoading, setIsReviewLoading] = useState(false);
  const [isDraftActionLoading, setIsDraftActionLoading] = useState(false);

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
    value: string
  ) => {
    if (isDirty) {
      setPendingFilterSwitch({ type, value });
      return;
    }
    applyFilter(type, value);
  };

  const applyFilter = (
    type: 'class' | 'division' | 'subject' | 'month' | 'exam',
    value: string
  ) => {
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
    const raw = Array.isArray(subjectData)
      ? subjectData
      : (subjectData?.data?.items ?? subjectData?.items ?? subjectData?.records ?? []);
    return raw.map(
      (s: { subjectId?: string; id?: string; name?: string; subjectName?: string }) => ({
        id: s.subjectId ?? s.id ?? '',
        name: s.subjectName ?? s.name ?? '',
      })
    );
  }, [subjectData]);
  const isLinkedSubjectAvailable =
    !progressScope ||
    subject !== progressScope.subjectId ||
    subjectOptions.some(({ id }) => id === subject);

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
      skip: !(
        medium?.id &&
        classes &&
        division &&
        subject &&
        selectedMonthRange &&
        isLinkedSubjectAvailable
      ),
    },
  });

  const examOptions = useMemo<{ examId: string; examName: string }[]>(() => {
    const raw = examData?.data?.items ?? examData?.items ?? [];
    return raw.map((e: { examId?: string; id?: string; name?: string; examName?: string }) => ({
      examId: e.examId ?? e.id ?? '',
      examName: e.examName ?? e.name ?? '',
    }));
  }, [examData]);
  const selectedExam = isLinkedSubjectAvailable
    ? examOptions.find((option) => option.examId === examId)
    : undefined;
  const linkedExamUnavailable =
    progressScope?.examId === examId &&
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
    return summaryData.data ?? summaryData;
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
    return auditLogsData.data ?? auditLogsData;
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

  const [saveDraftMarks] = useQueryAndMutation({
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
    const data = validationData.data ?? validationData;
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

  const handleImportSpreadsheet = async (importedRows: unknown[]) => {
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
    if (
      !canManageMarks ||
      !examId ||
      !division ||
      !subject ||
      isReviewLoading ||
      saveState === 'saving'
    )
      return;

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
    if (!canPublishMarks || !examId || !division || !subject) return;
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
    if (!examId || !division || !subject) return;
    if (action === 'draft' ? !canManageMarks : !canVerifyMarks) return;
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
    if (action === 'draft') setIsDraftActionLoading(true);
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
    } finally {
      if (action === 'draft') setIsDraftActionLoading(false);
    }
  };

  const handleRetrySave = async () => {
    await handleWorkflowAction('draft');
  };

  const handleRequestChanges = async () => {
    if (!canVerifyMarks) return;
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
    if (!canUnlockMarks) return;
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
    ({ row, isLocked: locked }: { row: IExamMarkItem; isLocked: boolean }) => {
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
              setSelectedStudent({
                ...row,
                examType: row.examType || '',
                examName: row.examName || '',
                obtainedMarks: row.obtainedMarks ?? row.marks,
                subject: row.subject || '',
                weightedAverage: row.weightedAverage || '',
                subjectId: subject,
                examId: row.examId || examId,
              });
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
  return {
    canManageMarks,
    canVerifyMarks,
    canPublishMarks,
    canUnlockMarks,
    subject,
    examId,
    selectedMonth,
    allClass,
    classes,
    allDivision,
    division,
    monthOptions,
    pendingFilterSwitch,
    setPendingFilterSwitch,
    saveState,
    isReviewLoading,
    isDraftActionLoading,
    tableRows,
    editedRows,
    bulkEditRequest,
    handleFilterChange,
    applyFilter,
    handleDirtyChange,
    isSubjectsLoading,
    isSubjectsFetching,
    subjectOptions,
    isExamsLoading,
    isExamsFetching,
    examOptions,
    selectedExam,
    linkedExamUnavailable,
    selectedStudent,
    selectedStudents,
    clearSelection,
    handleRowsChange,
    allMarksAssigned,
    setAllMarksAssigned,
    analyticsStats,
    setAnalyticsStats,
    workflowStatus,
    insightsOpen,
    openInsights,
    closeInsights,
    targetSummaryData,
    handleWorkflowFlagsChange,
    viewSubmissionDialog,
    publishMarksDialog,
    importMarksDialog,
    reviewDialog,
    keyboardHelpDialog,
    auditLogsDialog,
    requestChangesDialog,
    unlockDialog,
    reviewerNote,
    setReviewerNote,
    reviewerNoteError,
    setReviewerNoteError,
    unlockReason,
    setUnlockReason,
    unlockReasonError,
    setUnlockReasonError,
    resolvedAuditLogs,
    handleSelectStudent,
    isPublishLoading,
    isSubmitLoading,
    isVerifyLoading,
    isBulkSaveLoading,
    isRequestChangesLoading,
    isUnlockLoading,
    resolvedValidation,
    handleBulkMarkAttendance,
    handleBulkApplyMarks,
    handleBulkApplyRemark,
    handleBulkClearMarks,
    handleExportTemplate,
    handleImportSpreadsheet,
    handleTriggerReview,
    handleFinalSubmit,
    handlePublishMarks,
    handleWorkflowAction,
    handleRetrySave,
    handleRequestChanges,
    handleUnlockMarks,
    isStudentFormBusy,
    setIsStudentFormBusy,
    studentFormClose,
    handleClose,
    actions,
    isGradeEntryLocked,
  };
}
