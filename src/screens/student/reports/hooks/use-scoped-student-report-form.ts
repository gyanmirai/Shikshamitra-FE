import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { DateRange } from 'src/components/custom-date-range-picker';
import type {
  RecordsReportInput,
  RecordsReportFormat,
  ScopedRecordsReportType,
  RecordsStudentListFilters,
  RecordsReportAdmissionTrack,
} from 'src/redux/student/records/student-record-reports-api';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { hasGrantedPermission } from 'src/utils/permissions';
import { toDateOnly, parseDateOnly } from 'src/utils/date-only';

import { useStudentReportScopeOptions } from './use-student-report-scope-options';
import {
  parseBirthdayDate,
  birthdaySchoolClock,
  birthdayPresetDates,
  getBirthdayDateRange,
} from '../../records/student-birthday-filters';
import {
  listScopeFields,
  isEnhancedStudentList,
  studentListReportFilters,
  initializeStudentListFilters,
} from '../utils/student-list-report-model';
import {
  requiresReportAgeAsOf,
  reportRegenerationInput,
  studentReportExportFormat,
  studentReportSourceGrants,
  reportAdmissionTrackLabels,
} from '../utils/compliance-report-model';

import type {
  StudentListFilterKey,
  StudentListScopeField,
} from '../utils/student-list-report-model';

type StudentReportAcademicScope = {
  academicYearId: string;
  format: RecordsReportFormat;
  ageAsOf: Dayjs | null;
  exitFrom: Dayjs | null;
  exitTo: Dayjs | null;
  udiseExportFrom: Dayjs | null;
  udiseExportTo: Dayjs | null;
  birthdayDates: DateRange;
  studentId: string;
  admissionDates: DateRange;
  admissionTrack: RecordsReportAdmissionTrack | '';
  boardId: string;
  mediumId: string;
  standardId: string;
  divisionId: string;
  listFilters: RecordsStudentListFilters;
};

const emptyAcademicFilters = { boardId: '', mediumId: '', standardId: '', divisionId: '' };
const optionalCalendarDate = Yup.mixed<Dayjs>()
  .nullable()
  .test('valid-calendar-date', 'Enter a valid date.', (value) => !value || value.isValid());

type FormOptions = {
  savedRequest?: RecordsReportInput;
  queueBusy?: boolean;
  onQueue?: (request: RecordsReportInput) => Promise<void>;
};

type SubmitAction = 'preview' | 'queue';

export function useScopedStudentReportForm(
  reportType: ScopedRecordsReportType,
  { savedRequest, queueBusy, onQueue }: FormOptions = {}
) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear);
  const [capturedYear] = useState(() => {
    if (!savedRequest) return currentYear;
    if (savedRequest.academicYearId === currentYear?.id) return currentYear;
    return { id: savedRequest.academicYearId, name: 'Saved academic year' };
  });
  const yearId = capturedYear?.id;
  const submitAction = useRef<SubmitAction>('preview');
  const [request, setRequest] = useState<RecordsReportInput | null>(null);
  const showExitDates = reportType === 'LeftStudentList';
  const showUdiseDates = reportType === 'UdiseBaseline';
  const showBirthdayDates = reportType === 'BirthdayWishList';
  const showAgeAsOf = requiresReportAgeAsOf(reportType) || showBirthdayDates;
  const showAgeRange = requiresReportAgeAsOf(reportType);
  const [schoolDate] = useState(() =>
    parseBirthdayDate(birthdaySchoolClock(Date.now()).schoolDate)!
  );
  const showStudent = reportType === 'StudentDetailForm';
  const showAdmissionDates = reportType === 'NewStudentAdmissions';
  const enhanced = isEnhancedStudentList(reportType);
  const showAdmissionTrack = reportType === 'AdmissionCategoryList' && !enhanced;
  const listReportFilters = studentListReportFilters[reportType] ?? [];
  const canRead = ['Students.Records.Reports.View', ...studentReportSourceGrants(reportType)].every(
    (grant) => hasGrantedPermission(permissions, grant)
  );
  const canGenerate = canRead && hasGrantedPermission(permissions, 'Students.Records.Reports.Add');
  const options = useStudentReportScopeOptions(reportType, yearId, Boolean(yearId && canRead));
  const data = options.currentData;
  const yearOption = data?.academicYears?.find((item) => item.id === yearId);
  const year = yearOption ?? capturedYear;
  const scopeReady = Boolean(canRead && yearId && data && !options.isFetching && !options.isError);
  const form = useFormik<StudentReportAcademicScope>({
    initialValues: {
      academicYearId: yearId ?? '',
      format: savedRequest?.format ?? studentReportExportFormat(reportType),
      ageAsOf: parseDateOnly(savedRequest?.ageAsOf) ?? (showAgeAsOf ? schoolDate : null),
      exitFrom: parseDateOnly(savedRequest?.exitFrom),
      exitTo: parseDateOnly(savedRequest?.exitTo),
      udiseExportFrom: parseDateOnly(savedRequest?.listFilters?.lastUdiseExportFrom),
      udiseExportTo: parseDateOnly(savedRequest?.listFilters?.lastUdiseExportTo),
      birthdayDates:
        showBirthdayDates && !savedRequest
          ? birthdayPresetDates('next7Days', schoolDate)
          : [parseDateOnly(savedRequest?.birthdayFrom), parseDateOnly(savedRequest?.birthdayTo)],
      studentId: savedRequest?.studentId ?? '',
      admissionDates: [
        parseDateOnly(savedRequest?.admissionFrom),
        parseDateOnly(savedRequest?.admissionTo),
      ],
      admissionTrack: savedRequest?.admissionTrack ?? '',
      boardId: savedRequest?.boardId ?? '',
      mediumId: savedRequest?.mediumId ?? '',
      standardId: savedRequest?.standardId ?? '',
      divisionId: savedRequest?.divisionId ?? '',
      listFilters: initializeStudentListFilters(savedRequest),
    },
    validationSchema: Yup.object({
      academicYearId: Yup.string().required(
        'Select an academic year in the header, then reopen this report.'
      ),
      ...(showAgeAsOf && {
        ageAsOf: Yup.mixed<Dayjs>()
          .required('Select the date to calculate age.')
          .test('valid-age-date', 'Enter a valid date.', (value) => value.isValid()),
      }),
      ...(showAgeRange && {
        listFilters: Yup.object({
          minimumAge: Yup.number().integer('Enter a whole number.').min(0).max(150),
          maximumAge: Yup.number().integer('Enter a whole number.').min(0).max(150)
            .test('age-range', 'Maximum age must be at least the minimum age.', (value, context) =>
              value == null || context.parent.minimumAge == null || value >= context.parent.minimumAge),
        }),
      }),
      ...(showExitDates && {
        exitFrom: optionalCalendarDate,
        exitTo: optionalCalendarDate.test(
          'exit-date-order',
          'Exit to must be on or after Exit from.',
          (value, context) => {
            const from: Dayjs | null = context.parent.exitFrom;
            return !from?.isValid() || !value?.isValid() || !value.isBefore(from, 'day');
          }
        ),
      }),
      ...(showUdiseDates && {
        udiseExportFrom: optionalCalendarDate,
        udiseExportTo: optionalCalendarDate.test('udise-export-date-order', 'Export to must be on or after Export from.', (value, context) => {
          const from: Dayjs | null = context.parent.udiseExportFrom;
          return !from?.isValid() || !value?.isValid() || !value.isBefore(from, 'day');
        }),
      }),
      ...(showBirthdayDates && {
        birthdayDates: Yup.mixed<DateRange>()
          .defined()
          .test('birthday-range', 'Choose a valid start and end date.', ([from, to], context) => {
            const start = toDateOnly(from);
            const end = toDateOnly(to);
            if (!start || !end) return false;
            const { error } = getBirthdayDateRange(start, end);
            return error ? context.createError({ message: error }) : true;
          }),
      }),
      ...(showStudent && { studentId: Yup.string().required('Select a student.') }),
      ...(showAdmissionDates && {
        admissionDates: Yup.mixed<DateRange>()
          .defined()
          .test('admission-range', 'Choose a valid start and end date.', ([from, to], context) => {
            const start = toDateOnly(from);
            const end = toDateOnly(to);
            if (!start || !end) return false;
            return end >= start
              ? true
              : context.createError({ message: 'Choose an end date on or after the start date.' });
          }),
      }),
      ...(showAdmissionTrack && {
        admissionTrack: Yup.string().oneOf(['', ...Object.keys(reportAdmissionTrackLabels)]),
      }),
    }),
    onSubmit: async (values) => {
      if (!scopeReady || !validScope || queueBusy) return;
      const exitFrom = showExitDates ? toDateOnly(values.exitFrom) : '';
      const exitTo = showExitDates ? toDateOnly(values.exitTo) : '';
      const nextRequest: RecordsReportInput = {
        reportType,
        academicYearId: values.academicYearId,
        format: values.format,
        ...(enhanced
          ? { listFilters: showUdiseDates ? {
              ...values.listFilters,
              lastUdiseExportFrom: toDateOnly(values.udiseExportFrom) || undefined,
              lastUdiseExportTo: toDateOnly(values.udiseExportTo) || undefined,
            } : values.listFilters }
          : {
              boardId: values.boardId || undefined,
              mediumId: values.mediumId || undefined,
              standardId: values.standardId || undefined,
              divisionId: values.divisionId || undefined,
            }),
        ...(showAgeAsOf && { ageAsOf: toDateOnly(values.ageAsOf) }),
        ...(showBirthdayDates && {
          birthdayFrom: toDateOnly(values.birthdayDates[0]),
          birthdayTo: toDateOnly(values.birthdayDates[1]),
        }),
        ...(exitFrom && { exitFrom }),
        ...(exitTo && { exitTo }),
        ...(showStudent && { studentId: values.studentId }),
        ...(showAdmissionDates && {
          admissionFrom: toDateOnly(values.admissionDates[0]),
          admissionTo: toDateOnly(values.admissionDates[1]),
        }),
        ...(showAdmissionTrack &&
          values.admissionTrack && { admissionTrack: values.admissionTrack }),
        skipCount: 0,
        maxResultCount: 25,
      };
      if (submitAction.current === 'queue') {
        if (canGenerate) await onQueue?.(reportRegenerationInput(nextRequest));
      } else {
        setRequest(nextRequest);
      }
    },
  });
  const chosenScope = (
    legacy: (typeof listScopeFields)[number][0],
    field: StudentListScopeField
  ) =>
    enhanced
      ? (form.values.listFilters[field] ?? [])
      : form.values[legacy]
        ? [form.values[legacy]]
        : [];
  const chosenBoards = chosenScope('boardId', 'boardIds');
  const chosenMediums = chosenScope('mediumId', 'mediumIds');
  const chosenStandards = chosenScope('standardId', 'standardIds');
  const chosenDivisions = chosenScope('divisionId', 'divisionIds');
  const boards = (data?.boards ?? []).filter((board) => reportType !== 'GujaratCompliance' || (board.boardType ?? board.name) === 'GSEB');
  const boardIds = new Set(
    boards
      .filter((board) => !chosenBoards.length || chosenBoards.includes(board.id))
      .map((board) => board.id)
  );
  const mediums = (data?.mediums ?? []).filter((medium) => boardIds.has(medium.parentId ?? ''));
  const mediumIds = new Set(
    mediums
      .filter((medium) => !chosenMediums.length || chosenMediums.includes(medium.id))
      .map((medium) => medium.id)
  );
  const standards = (data?.standards ?? []).filter((standard) =>
    mediumIds.has(standard.parentId ?? '')
  );
  const standardIds = new Set(
    standards
      .filter((standard) => !chosenStandards.length || chosenStandards.includes(standard.id))
      .map((standard) => standard.id)
  );
  const divisions = (data?.divisions ?? []).filter((division) =>
    standardIds.has(division.parentId ?? '')
  );
  const order = ['boardId', 'mediumId', 'standardId', 'divisionId'] as const;
  const change = (field: (typeof order)[number], value: string) => {
    const index = order.indexOf(field);
    form.setValues({
      ...form.values,
      ...Object.fromEntries(order.slice(index + 1).map((key) => [key, ''])),
      studentId: '',
      [field]: value,
    });
    setRequest(null);
  };
  const changeListFilter = (field: StudentListFilterKey, values: string[]) => {
    const next = { ...form.values.listFilters, [field]: values };
    const displayOptions = [
      boards,
      data?.mediums ?? [],
      data?.standards ?? [],
      data?.divisions ?? [],
    ];
    const scopeIndex = listScopeFields.findIndex(([, key]) => key === field);
    if (scopeIndex >= 0) {
      let parents = new Set<string>();
      listScopeFields.forEach(([, key], index) => {
        const optionsAtLevel = displayOptions[index].filter(
          (item) => index === 0 || parents.has(item.parentId ?? '')
        );
        const current = next[key] ?? [];
        if (index > scopeIndex)
          next[key] = current.filter((id) => optionsAtLevel.some((option) => option.id === id));
        const selected = next[key] ?? [];
        parents = new Set(
          optionsAtLevel
            .filter((option) => !selected.length || selected.includes(option.id))
            .map((option) => option.id)
        );
      });
    }
    form.setValues({
      ...form.values,
      listFilters: next,
      studentId: scopeIndex >= 0 ? '' : form.values.studentId,
    });
    setRequest(null);
  };
  const clearFilters = () => {
    form.setValues({
      ...form.values,
      ...emptyAcademicFilters,
      listFilters: initializeStudentListFilters(),
      exitFrom: null,
      exitTo: null,
      udiseExportFrom: null,
      udiseExportTo: null,
      admissionTrack: '',
      studentId: '',
    });
    setRequest(null);
  };
  const validScope =
    Boolean(yearOption) &&
    chosenBoards.every((id) => boards.some((item) => item.id === id)) &&
    chosenMediums.every((id) => mediums.some((item) => item.id === id)) &&
    chosenStandards.every((id) => standards.some((item) => item.id === id)) &&
    chosenDivisions.every((id) => divisions.some((item) => item.id === id));
  return {
    form,
    year,
    request,
    setRequest,
    canRead,
    canGenerate,
    showAgeAsOf,
    showAgeRange,
    showExitDates,
    showUdiseDates,
    showBirthdayDates,
    schoolDate,
    showStudent,
    showAdmissionDates,
    showAdmissionTrack,
    enhanced,
    reportType,
    listReportFilters,
    changeListFilter,
    options,
    boards,
    mediums,
    standards,
    divisions,
    change,
    clearFilters,
    resetFilters: () => {
      form.resetForm();
      setRequest(null);
    },
    submit: (action: SubmitAction) => {
      submitAction.current = action;
      return form.submitForm();
    },
    isQueueing: Boolean(queueBusy || (form.isSubmitting && submitAction.current === 'queue')),
    scopeReady,
    yearAvailable: Boolean(yearOption),
    validScope,
  };
}
