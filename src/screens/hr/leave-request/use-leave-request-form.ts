import type { Dayjs } from 'dayjs';
import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';
import type { LeaveShiftHalf } from 'src/redux/hr/leaveApi';
import type { FileData } from 'src/components/custom-upload';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { useMemo, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useGetYearQuery } from 'src/redux/year/yearApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useLazyGetEmployeeQuery } from 'src/redux/hr/employeeApi';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import { useGetPolicyAssignmentPreviewQuery } from 'src/redux/hr/hr-policy-api';
import {
  useGetMyLeaveBalanceQuery,
  useGetSelfLeaveBalanceQuery,
  useCreateLeaveRequestMutation,
  useGetLeaveHalfDayPreviewQuery,
  useCreateMyLeaveRequestMutation,
  useGetLeaveHalfDayCapabilityQuery,
} from 'src/redux/hr/leaveApi';

import {
  SELF_OPTION,
  countLeaveUnits,
  LEAVE_PAST_DATE,
  isAdminFromProfile,
  LEAVE_NOTICE_PERIOD,
  parseApiProblemDetail,
  LEAVE_POLICY_INACTIVE,
  LEAVE_POLICY_NOT_FOUND,
  LEAVE_MAX_DAYS_EXCEEDED,
  isDateWithinAcademicYear,
  type HalfDayLeaveSession,
  HALF_DAY_SESSION_OPTIONS,
  isSelectedPaidTypeVisible,
  LEAVE_INSUFFICIENT_BALANCE,
  getLeavePolicyMinNoticeDays,
  getLeaveNoticePeriodMessage,
  isLeaveNoticePeriodSatisfied,
  getLeaveRequestBalanceWarning,
  shouldEnforceLeaveNoticePeriod,
  LEAVE_TARGET_EMPLOYEE_REQUIRED,
  LEAVE_NO_BUSINESS_DAYS_IN_RANGE,
  buildCreateLeaveRequestFormData,
  LEAVE_DATES_OUTSIDE_ACADEMIC_YEAR,
  isEmployeeSelectionValidForCreate,
  resolveAcademicYearIdForLeaveDate,
  resolveLeavePolicyPreviewEmployeeId,
  type LeaveRequestFormValuesForPayload,
  getVisiblePaidTypeOptionsForEffectivePolicy,
  isLeavePolicyPreviewEmployeeResolutionBlocked,
} from './leave-request.utils';

export type AddLeaveRequestProps = {
  mode?: 'hr' | 'self';
  handleClose?: (e: React.MouseEvent<HTMLButtonElement> | null, isSubmit: boolean) => void;
};

interface FormValues extends LeaveRequestFormValuesForPayload {
  halfDaySession: HalfDayLeaveSession | null;
  shiftHalf: LeaveShiftHalf | null;
  docs: File | FileData | undefined;
}

function assignLeaveError(
  error: unknown,
  notice: string,
  setFieldError: (field: string, message: string) => void
) {
  const { errorCode, detail } = parseApiProblemDetail(error);
  switch (errorCode) {
    case LEAVE_TARGET_EMPLOYEE_REQUIRED:
      setFieldError('employee', 'Please select a staff member to create leave.');
      break;
    case LEAVE_PAST_DATE:
    case LEAVE_NOTICE_PERIOD:
    case LEAVE_DATES_OUTSIDE_ACADEMIC_YEAR:
      setFieldError('startDate', detail || notice);
      break;
    case LEAVE_POLICY_NOT_FOUND:
    case LEAVE_POLICY_INACTIVE:
    case LEAVE_INSUFFICIENT_BALANCE:
      setFieldError('paidType', detail || 'Please select a valid paid type.');
      break;
    case LEAVE_MAX_DAYS_EXCEEDED:
    case LEAVE_NO_BUSINESS_DAYS_IN_RANGE:
      setFieldError('endDate', detail || 'Please check the selected leave dates.');
      break;
    default:
      break;
  }
}

export function useLeaveRequestForm({ handleClose, mode = 'hr' }: AddLeaveRequestProps) {
  const isSelfMode = mode === 'self';
  const [getEmployees] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useLazyGetEmployeeQuery,
  });

  const [addLeave, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: isSelfMode
      ? useCreateMyLeaveRequestMutation
      : useCreateLeaveRequestMutation,
  });

  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const authEmployeeId = useSelector((state: RootState) => state.auth?.employee?.id);
  const { data: yearsData, isLoading: yearsLoading, isError: yearsFailed } = useGetYearQuery(undefined, {
    refetchOnMountOrArgChange: false,
    refetchOnFocus: false,
    refetchOnReconnect: false,
  });
  const { data: session } = useSession();
  const isAdminUser = isAdminFromProfile(
    session && 'profile' in session ? session.profile : undefined
  );
  const shouldUseAdminSelectionRules = isAdminUser && !isSelfMode;

  const form: FormikProps<FormValues> = useFormik<FormValues>({
    enableReinitialize: true,
    initialValues: {
      employee: shouldUseAdminSelectionRules ? null : SELF_OPTION,
      paidType: '',
      reason: '',
      startDate: null,
      endDate: null,
      halfDay: false,
      halfDaySession: null,
      shiftHalf: null,
      docs: undefined,
    },
    validationSchema: Yup.object().shape({
      employee: Yup.object().nullable().required('Staff is required'),
      startDate: Yup.mixed()
        .required('Start Date is required')
        .test(
          'is-valid-dayjs',
          'Start Date must be a valid date',
          (value) => value && dayjs(value as Dayjs).isValid()
        )
        .test('minimum-notice-period', (value, context) => {
          const { employee, paidType } = context.parent as FormValues;
          if (!shouldEnforceLeaveNoticePeriod(mode, isAdminUser, employee)) return true;
          // Never validate a new date or staff selection against the preceding policy.
          const candidate = dayjs(value as Dayjs);
          if (
            candidate.format('YYYY-MM-DD') !== effectivePreviewDate ||
            resolveLeavePolicyPreviewEmployeeId(employee, authEmployeeId, mode) !==
              effectivePreviewEmployeeId ||
            isEffectivePolicyFetching ||
            effectivePolicyError
          )
            return true;
          const noticeDays = getLeavePolicyMinNoticeDays(
            effectivePolicyPreview?.leavePolicy,
            paidType
          );
          return (
            isLeaveNoticePeriodSatisfied(candidate, noticeDays) ||
            context.createError({ message: getLeaveNoticePeriodMessage(noticeDays) })
          );
        }),
      endDate: Yup.mixed()
        .required('End Date is required')
        .test(
          'is-valid-dayjs',
          'End Date must be a valid date',
          (value) => value && dayjs(value as Dayjs).isValid()
        )
        .test(
          'is-after-start-date',
          'End Date cannot be before Start Date',
          (value, { parent }) =>
            !value ||
            !parent.startDate ||
            dayjs(value as Dayjs).valueOf() >= dayjs(parent.startDate).valueOf()
        )
        .test(
          'half-day-single-date',
          'Half-day leave must be for one date',
          (value, { parent }) =>
            !parent.halfDay ||
            !value ||
            !parent.startDate ||
            dayjs(value as Dayjs).isSame(dayjs(parent.startDate), 'day')
        ),
      halfDay: Yup.boolean(),
      halfDaySession: Yup.number()
        .nullable()
        .when('halfDay', {
          is: true,
          then: (schema) =>
            schema
              .oneOf(
                HALF_DAY_SESSION_OPTIONS.map(({ id }) => id),
                'Select a half-day session.'
              )
              .test('legacy-half-required', 'Select a half-day session.', (value) => shiftRelativeEnabled || value != null),
        }),
      shiftHalf: Yup.string().nullable().oneOf(['first', 'second', null]).test(
        'shift-half-required',
        'Select a half of the shift.',
        (value, context) => !context.parent.halfDay || !shiftRelativeEnabled || value != null
      ),
      paidType: Yup.string().required('Paid type is required'),
      reason: Yup.string()
        .trim()
        .min(5, 'Enter at least 5 characters for the leave reason.')
        .max(500, 'Reason must not exceed 500 characters')
        .required('Enter a reason for leave.'),
    }),
    onSubmit: async (formValues, { setFieldError: report, resetForm: reset }) => {
      if (!isEmployeeSelectionValidForCreate(formValues.employee, shouldUseAdminSelectionRules)) {
        report('employee', 'Please select a staff member to create leave.');
        return;
      }

      const isWithinCurrentAcademicYear = isDateWithinAcademicYear(
        formValues.startDate,
        currentYear
      );
      const availableAcademicYears = yearsData?.items || [];

      if (!isWithinCurrentAcademicYear && yearsFailed) {
        report('startDate', 'Could not load academic years. Check your connection and try again.');
        return;
      }
      if (!isWithinCurrentAcademicYear && yearsLoading) {
        report('startDate', 'Academic years are still loading. Please try again in a moment.');
        return;
      }

      const resolvedAcademicYearId = resolveAcademicYearIdForLeaveDate(
        formValues.startDate,
        availableAcademicYears,
        isWithinCurrentAcademicYear ? currentYear?.id : undefined
      );

      if (!resolvedAcademicYearId) {
        report('startDate', 'Unable to resolve academic year for selected start date.');
        return;
      }
      if (policyBlocker) {
        report('paidType', policyBlocker);
        return;
      }
      if (!isSelectedPaidTypeVisible(formValues.paidType, visiblePaidTypeOptions)) {
        report('paidType', 'Selected paid type is not available for the effective leave policy.');
        return;
      }
      if (formValues.halfDay && (halfDayCapability.isFetching || halfDayCapability.isError)) {
        report('shiftHalf', 'Leave settings are unavailable. Refresh the settings and try again.');
        return;
      }
      if (formValues.halfDay && shiftRelativeEnabled && (!halfDayPreview || shiftPreviewQuery.isFetching || shiftPreviewQuery.isError)) {
        report('shiftHalf', 'Review the shift hours before submitting.');
        return;
      }
      const result = await addLeave({
        academicYearId: resolvedAcademicYearId,
        body: buildCreateLeaveRequestFormData(
          formValues,
          formValues.halfDay && shiftRelativeEnabled ? halfDayPreview : undefined,
          formValues.halfDay && shiftRelativeEnabled && !isSelfMode ? effectivePreviewEmployeeId : undefined
        ),
      });
      if (result?.error) {
        const { errorCode } = parseApiProblemDetail(result.error);
        if (errorCode === 'HR:Leave:HalfDayPreviewStale') {
          await shiftPreviewQuery.refetch();
          report('shiftHalf', 'The shift hours changed. Review the refreshed hours and submit again.');
          return;
        }
        if (errorCode === 'HR:Leave:HalfDayClientRefreshRequired' || errorCode === 'HR:Leave:HalfDayWritesDisabled') {
          await halfDayCapability.refetch();
        }
        assignLeaveError(result.error, leaveNoticePeriodMessage, report);
        return;
      }
      handleClose?.(null, true);
      reset();
    },
  });
  const {
    values,
    setFieldValue,
    setFieldError,
    validateField,
    resetForm,
    errors,
    submitCount,
    isSubmitting,
    isValidating,
  } = form;
  useEffect(() => {
    resetForm();
  }, [resetForm]);
  const catalogAcademicYearId = useMemo(() => {
    if (!currentYear?.id) {
      return currentYear?.id as string | undefined;
    }

    if (!values.startDate) {
      return currentYear.id;
    }

    const resolvedAcademicYearId = resolveAcademicYearIdForLeaveDate(
      values.startDate,
      yearsData?.items || [],
      currentYear.id
    );

    return resolvedAcademicYearId || currentYear.id;
  }, [currentYear, values.startDate, yearsData?.items]);

  const effectivePreviewEmployeeId = resolveLeavePolicyPreviewEmployeeId(
    values.employee,
    authEmployeeId,
    mode
  );
  const isEffectivePreviewEmployeeResolutionBlocked = isLeavePolicyPreviewEmployeeResolutionBlocked(
    values.employee,
    authEmployeeId,
    mode
  );
  const effectivePreviewDate =
    values.startDate?.isValid?.() && values.startDate
      ? values.startDate.format('YYYY-MM-DD')
      : dayjs().format('YYYY-MM-DD');
  const capabilityTarget = { selfService: isSelfMode, employeeId: effectivePreviewEmployeeId };
  const halfDayCapability = useGetLeaveHalfDayCapabilityQuery(capabilityTarget, {
    skip: !values.halfDay || (!isSelfMode && !effectivePreviewEmployeeId),
    refetchOnMountOrArgChange: true,
  });
  const shiftRelativeEnabled = halfDayCapability.currentData?.shiftRelativeHalfDayWritesEnabled === true;
  const shiftPreviewQuery = useGetLeaveHalfDayPreviewQuery(
    {
      ...capabilityTarget,
      academicYearId: catalogAcademicYearId ?? '',
      date: effectivePreviewDate,
      shiftHalf: values.shiftHalf ?? 'first',
    },
    {
      skip: !values.halfDay || !shiftRelativeEnabled || !values.shiftHalf ||
        !values.startDate?.isValid() || !catalogAcademicYearId,
      refetchOnMountOrArgChange: true,
    }
  );
  const halfDayPreview = shiftPreviewQuery.currentData;
  const skipPolicy = !catalogAcademicYearId || (!isSelfMode && !effectivePreviewEmployeeId);
  const {
    currentData: effectivePolicyPreview,
    isFetching: isEffectivePolicyFetching,
    error: effectivePolicyError,
    refetch: refetchEffectivePolicy,
  } = useGetPolicyAssignmentPreviewQuery(
    {
      selfService: isSelfMode,
      academicYearId: catalogAcademicYearId,
      date: effectivePreviewDate,
      employeeId: effectivePreviewEmployeeId,
    },
    {
      skip: skipPolicy,
    }
  );

  const minNoticeDays = getLeavePolicyMinNoticeDays(
    effectivePolicyPreview?.leavePolicy,
    values.paidType
  );
  const leaveNoticePeriodMessage = getLeaveNoticePeriodMessage(minNoticeDays);

  useEffect(() => {
    if (values.startDate && !isEffectivePolicyFetching) {
      validateField('startDate');
    }
  }, [
    effectivePreviewDate,
    effectivePreviewEmployeeId,
    effectivePolicyError,
    isEffectivePolicyFetching,
    minNoticeDays,
    validateField,
    values.startDate,
  ]);

  const hasResolvedEffectivePreviewEmployee =
    Boolean(effectivePreviewEmployeeId) || isEffectivePreviewEmployeeResolutionBlocked;
  const visiblePaidTypeOptions = useMemo(
    () =>
      getVisiblePaidTypeOptionsForEffectivePolicy(
        effectivePolicyPreview?.leavePolicy || null,
        hasResolvedEffectivePreviewEmployee,
        isEffectivePolicyFetching,
        Boolean(effectivePolicyError)
      ),
    [
      effectivePolicyError,
      effectivePolicyPreview?.leavePolicy,
      hasResolvedEffectivePreviewEmployee,
      isEffectivePolicyFetching,
    ]
  );
  const previewReady =
    hasResolvedEffectivePreviewEmployee &&
    !isEffectivePreviewEmployeeResolutionBlocked &&
    !isEffectivePolicyFetching &&
    !effectivePolicyError;
  const hasBlockingEffectivePolicyState = previewReady && !effectivePolicyPreview?.leavePolicy;
  const hasNoAllowedPaidTypes =
    previewReady && Boolean(effectivePolicyPreview?.leavePolicy) && !visiblePaidTypeOptions.length;
  const policyBlocker = isEffectivePreviewEmployeeResolutionBlocked
    ? 'Resolving staff profile for leave policy preview. Please wait.'
    : hasBlockingEffectivePolicyState
      ? 'No effective leave policy is assigned to this staff member for the selected date.'
      : isEffectivePolicyFetching
        ? 'Resolving effective leave policy. Please wait.'
        : effectivePolicyError
          ? 'Resolve the effective leave policy before submitting.'
          : hasNoAllowedPaidTypes
            ? 'No active paid or unpaid buckets are available from the effective leave policy.'
            : null;
  const shouldUseSelfBalance = isSelfMode || values.employee?.id === SELF_OPTION.id;
  const selfBalance = useGetSelfLeaveBalanceQuery(
    { academicYearId: catalogAcademicYearId },
    { skip: skipPolicy || !shouldUseSelfBalance }
  );
  const staffBalance = useGetMyLeaveBalanceQuery(
    { academicYearId: catalogAcademicYearId, employeeId: effectivePreviewEmployeeId },
    { skip: skipPolicy || shouldUseSelfBalance }
  );
  const balance = shouldUseSelfBalance ? selfBalance : staffBalance;
  const requestedUnits = countLeaveUnits(values.startDate, values.endDate, values.halfDay);
  const leaveBalanceWarning = skipPolicy || balance.isFetching || balance.isError || balance.error
    ? null
    : getLeaveRequestBalanceWarning(balance.currentData, values.paidType, requestedUnits);
  const unavailable = !isSelectedPaidTypeVisible(values.paidType, visiblePaidTypeOptions);
  useEffect(() => {
    if (
      !isEffectivePreviewEmployeeResolutionBlocked &&
      !isEffectivePolicyFetching &&
      !effectivePolicyError &&
      unavailable
    ) {
      setFieldError(
        'paidType',
        'Selected paid type is no longer available. Please choose another paid type.'
      );
    }
  }, [
    isEffectivePreviewEmployeeResolutionBlocked,
    isEffectivePolicyFetching,
    effectivePolicyError,
    unavailable,
    values.paidType,
    setFieldError,
  ]);
  useEffect(() => {
    if (!values.halfDay || !values.startDate) {
      return;
    }

    if (!values.endDate || !values.endDate.isSame(values.startDate, 'day')) {
      setFieldValue('endDate', values.startDate, false);
    }
  }, [setFieldValue, values.endDate, values.halfDay, values.startDate]);
  useFormikErrorFocus({ errors, submitCount, isSubmitting, isValidating });
  const enforceLeaveNoticePeriod = shouldEnforceLeaveNoticePeriod(
    mode,
    isAdminUser,
    values.employee
  );
  const hasLeaveNoticePeriodError =
    enforceLeaveNoticePeriod &&
    !isEffectivePolicyFetching &&
    !effectivePolicyError &&
    !isLeaveNoticePeriodSatisfied(values.startDate, minNoticeDays);
  return {
    form,
    isSelfMode,
    getEmployees,
    shouldUseAdminSelectionRules,
    hasResolvedEffectivePreviewEmployee,
    isEffectivePreviewEmployeeResolutionBlocked,
    effectivePolicyPreview,
    hasBlockingEffectivePolicyState,
    effectivePolicyError,
    hasNoAllowedPaidTypes,
    refetchEffectivePolicy,
    visiblePaidTypeOptions,
    isEffectivePolicyFetching,
    policyBlocker,
    unavailable,
    hasLeaveNoticePeriodError,
    leaveNoticePeriodMessage,
    requestedUnits,
    leaveBalanceWarning,
    halfDayCapability,
    shiftRelativeEnabled,
    shiftPreviewQuery,
    halfDayPreview,
    isLeaveRequestSubmitting: isSubmitting || isLoading,
  };
}
