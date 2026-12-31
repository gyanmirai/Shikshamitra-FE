import type { RootState } from 'src/redux/store';
import type { StudentLookupItem } from 'src/redux/student';
import type { FinanceDialogStudent } from 'src/screens/finance/components/FinanceDialogStudentDetails';

import { useFormik } from 'formik';
import { motion } from 'framer-motion';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { useSession } from 'next-auth/react';
import { GlobalIcons } from 'src/utils/icons';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import React, { useMemo, useEffect } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import { formatNumber } from 'src/utils/formate_number';
import { shikshaMitraToast } from 'src/components/toast';
import { FeeMonth } from 'src/enums/fee-collection-type';
import { hasGrantedPermission } from 'src/utils/permissions';
import { financePermissions } from 'src/constants/finance-menu';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { FormSectionCard } from 'src/components/form-section-card';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { FeeRefundStatusType } from 'src/enums/feeRefund-status-type';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { isFinanceAdministratorSession } from 'src/utils/finance-admin-auto-approval';
import FinanceDialogStudentDetails from 'src/screens/finance/components/FinanceDialogStudentDetails';
import {
  Box,
  Chip,
  Alert,
  Stack,
  Button,
  Skeleton,
  Typography,
  DialogActions,
} from '@mui/material';
import {
  useGetFeeRefundByIdQuery,
  type FeeRefundRequestDto,
  type FeeRefundPreviewDto,
  type RefundEligibilityDto,
  useCreateFeeRefundMutation,
  useSubmitFeeRefundMutation,
  useUpdateFeeRefundMutation,
  usePreviewFeeRefundMutation,
  useGetRefundEligibilityQuery,
  useLazyGetRefundEligibilityQuery,
} from 'src/redux/finance/RefundManagement/feeRefundManage';

import RefundFormSkeleton from './RefundFormSkeleton';
import FeeRefundDetailsForm from './FeeRefundDetailForm';
import CashRefundRouting, { type CashRefundRoutingValues } from '../Components/CashRefundRouting';
import RefundGeneralInfoCard from './RefundGeneralInfoCard';
import { getRefundPrerequisite } from './refundPrerequisites';
import FinancePrerequisiteState from '../../components/FinancePrerequisiteState';
import { normalizeRefundMethod, isAllowedRefundMethod } from './refundPayoutMethods';
import { useRefreshFinancePrerequisites } from '../../hooks/useRefreshFinancePrerequisites';
import {
  isValidRefundAmount,
  refundAllocationLabel,
  buildRefundInitialValues,
  buildFeeRefundApiPayload,
  buildRefundValidationSchema,
} from './initialValuesAndValidation';

import type { IFeeHeadRefundItem } from './initialValuesAndValidation';

interface FeeRefundFormProps {
  scopeOptions?: import('src/redux/finance/financeWorkContextApi').FinanceScopeOption[] | null;
  onCancel?: (e: any, isSubmit: boolean) => void;
  onSaved?: (status: FeeRefundStatusType) => void;
  onBusyChange?: (busy: boolean) => void;
  loading?: boolean;
  defaultBoardId?: string;
  defaultMediumId?: string;
  defaultStandardId?: string;
  defaultDivisionId?: string;
  isEdit?: boolean;
  editRefundId?: string;
  replacementRefundId?: string;
}

const FeeRefundFormComponent = ({
  onCancel,
  onSaved,
  onBusyChange,
  loading = false,
  defaultBoardId = '',
  defaultMediumId = '',
  defaultStandardId = '',
  defaultDivisionId = '',
  scopeOptions = null,
  isEdit = false,
  editRefundId,
  replacementRefundId,
}: FeeRefundFormProps): React.ReactElement => {
  const { data: session, status: sessionStatus } = useSession();
  const isAdminCreator = isFinanceAdministratorSession(session);
  const refundPermissions = useSelector((state: RootState) => state.auth.permissions);
  const adminCanApprove = hasGrantedPermission(
    refundPermissions,
    financePermissions.fees.refundActions.approve
  );
  const adminCanProcess = hasGrantedPermission(
    refundPermissions,
    financePermissions.fees.refundActions.process
  );
  const [adminConfirmation, setAdminConfirmation] = React.useState<{
    fingerprint: string;
    student: FinanceDialogStudent;
    amount: number;
    method: string;
    receiptNumber: string;
  } | null>(null);
  const selectedStudent = React.useRef<StudentLookupItem | null>(null);
  const confirmedAdminFingerprint = React.useRef<string | null>(null);
  const [submissionPrerequisite, setSubmissionPrerequisite] = React.useState<{
    studentId: string;
    academicYearId: string;
    key: NonNullable<ReturnType<typeof getRefundPrerequisite>>;
  } | null>(null);
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  // List filters may refresh while the request is being edited.
  const [openingScope] = React.useState(() => ({
    defaultBoardId,
    defaultMediumId,
    defaultStandardId,
    defaultDivisionId,
  }));
  const theme = useTheme();
  const sourceRefundId = replacementRefundId || editRefundId;
  const hasSourceRefund = isEdit || Boolean(replacementRefundId);
  const requestKey = React.useRef(crypto.randomUUID());
  const [loadingEditData, setLoadingEditData] = React.useState(hasSourceRefund);
  const [hydratedEditKey, setHydratedEditKey] = React.useState('');
  const [editEligibilityError, setEditEligibilityError] = React.useState(false);
  const [editLoadAttempt, setEditLoadAttempt] = React.useState(0);
  const [reviewedPreview, setReviewedPreview] = React.useState<{
    fingerprint: string;
    result: FeeRefundPreviewDto;
  } | null>(null);
  const submitIntent = React.useRef<'draft' | 'submit'>('submit');
  const [createFeeRefund, { isLoading: isSubmitting }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreateFeeRefundMutation,
    popupConfig: { error: false },
  });
  const [updateFeeRefund, { isLoading: isUpdating }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateFeeRefundMutation,
    popupConfig: { error: false },
  });
  const [previewFeeRefund, { isLoading: isPreviewing }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePreviewFeeRefundMutation,
    popupConfig: { error: false },
  });
  const [submitFeeRefund, { isLoading: isSubmittingDraft }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSubmitFeeRefundMutation,
    popupConfig: { error: false },
  });
  const {
    currentData: editRefundDetail,
    isLoading: editLoading,
    isFetching: editFetching,
    isError: editError,
    refetch: refetchEdit,
  } = useGetFeeRefundByIdQuery(sourceRefundId ?? '', {
    skip: !hasSourceRefund || !sourceRefundId,
    refetchOnMountOrArgChange: true,
  });

  const parentAllocationEdit = isEdit && editRefundDetail?.requestOrigin === 'Parent';
  const canAutoApproveSubmission =
    !parentAllocationEdit && isAdminCreator && (!isEdit || editRefundDetail?.status === FeeRefundStatusType.Draft);
  const canCompleteCashOnSubmission = canAutoApproveSubmission && !isEdit;
  const [cashRouting, setCashRouting] = React.useState<CashRefundRoutingValues | null>(null);

  const [getRefundEligibility] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useLazyGetRefundEligibilityQuery,
  });

  const [prefilledRefundType, setPrefilledRefundType] = React.useState<'full' | 'partial'>('full');
  const [prefilledFeeHeadRefunds, setPrefilledFeeHeadRefunds] = React.useState<
    IFeeHeadRefundItem[]
  >([]);

  useEffect(() => {
    let cancelled = false;
    const loadEditMonths = async () => {
      if (!hasSourceRefund || !sourceRefundId) {
        setPrefilledFeeHeadRefunds([]);
        setLoadingEditData(false);
        return;
      }

      if (!currentYear?.id || !editRefundDetail?.studentId) {
        setPrefilledFeeHeadRefunds([]);
        setLoadingEditData(true);
        return;
      }

      setLoadingEditData(true);
      setEditEligibilityError(false);
      const detail = editRefundDetail as FeeRefundRequestDto;
      const lineAmountByAllocationId = new Map<string, number>(
        (detail.lines || []).map((line) => [
          line.sourceAllocationId || line.dueFeeId || line.chargeId || '',
          Number(line.amount) || 0,
        ])
      );

      try {
        const eligibility = (await getRefundEligibility({
          studentId: detail.studentId,
          academicYearId: currentYear.id,
        }).unwrap()) as RefundEligibilityDto;

        const mappedFeeHeads: IFeeHeadRefundItem[] = (eligibility?.feeHeads || [])
          .map((feeHead) => {
            const months = (feeHead.months || [])
              .filter((m) => lineAmountByAllocationId.has(m.sourceAllocationId))
              .map((m) => ({
                dueFeeId: m.dueFeeId ?? '',
                chargeId: m.chargeId ?? undefined,
                lateFeeDueFeeId: m.lateFeeDueFeeId ?? undefined,
                sourceAllocationId: m.sourceAllocationId,
                sourceReceiptId: m.sourceReceiptId,
                receiptNumber: m.receiptNumber,
                month: m.chargeName
                  ? `${m.chargeName} · ${m.receiptNumber}${feeHead.months.filter((other) => other.month === m.month && other.year === m.year && other.receiptNumber === m.receiptNumber).length > 1 ? ` · allocation ${m.sourceAllocationId.slice(0, 8)}` : ''}`
                  : refundAllocationLabel(
                      FeeMonth[m.month] ?? `Month ${m.month}`,
                      m.year,
                      m.receiptNumber,
                      m.sourceAllocationId,
                      feeHead.months.filter(
                        (other) =>
                          other.month === m.month &&
                          other.year === m.year &&
                          other.receiptNumber === m.receiptNumber
                      ).length > 1
                    ),
                amount: lineAmountByAllocationId.get(m.sourceAllocationId) ?? 0,
              }));

            return {
              feeHeadId:
                feeHead.feeHeadId ??
                (feeHead.months.some((m) => m.lateFeeDueFeeId) ? 'paid-late-fees' : 'paid-charges'),
              months,
            };
          })
          .filter((feeHead) => feeHead.months.length > 0);

        if (cancelled) return;
        const fullAmountsMatch = mappedFeeHeads.every((head) =>
          head.months.every((month) => {
            const source = eligibility.feeHeads
              .flatMap((item) => item.months)
              .find((item) => item.sourceAllocationId === month.sourceAllocationId);
            const amount = Math.max(0, source?.refundable ?? 0);
            return Number(month.amount) === amount;
          })
        );
        setPrefilledRefundType(fullAmountsMatch ? 'full' : 'partial');
        setPrefilledFeeHeadRefunds(mappedFeeHeads);
      } catch (_err) {
        if (cancelled) return;
        if (replacementRefundId && detail.concessionRequestId) {
          const byHead = new Map<string, IFeeHeadRefundItem>();
          detail.lines.forEach((line) => {
            if (!line.sourceAllocationId || !line.sourceReceiptId) return;
            const item = byHead.get(
              line.feeHeadId ?? (line.lateFeeDueFeeId ? 'paid-late-fees' : 'paid-charges')
            ) ?? {
              feeHeadId:
                line.feeHeadId ?? (line.lateFeeDueFeeId ? 'paid-late-fees' : 'paid-charges'),
              months: [],
            };
            item.months.push({
              dueFeeId: line.dueFeeId ?? '',
              chargeId: line.chargeId ?? undefined,
              lateFeeDueFeeId: line.lateFeeDueFeeId ?? undefined,
              sourceAllocationId: line.sourceAllocationId,
              sourceReceiptId: line.sourceReceiptId,
              month: line.installmentLabel || line.feeHeadName || 'Paid fee',
              amount: line.approvedAmount,
            });
            byHead.set(
              line.feeHeadId ?? (line.lateFeeDueFeeId ? 'paid-late-fees' : 'paid-charges'),
              item
            );
          });
          setPrefilledFeeHeadRefunds(Array.from(byHead.values()));
        } else {
          setEditEligibilityError(true);
        }
      } finally {
        if (!cancelled) {
          setHydratedEditKey(`${sourceRefundId}:${currentYear.id}`);
          setLoadingEditData(false);
        }
      }
    };

    loadEditMonths();
    return () => {
      cancelled = true;
    };
  }, [
    editLoadAttempt,
    hasSourceRefund,
    sourceRefundId,
    replacementRefundId,
    currentYear?.id,
    editRefundDetail,
    getRefundEligibility,
  ]);

  const formInitialValues = useMemo(
    () =>
      buildRefundInitialValues({
        refundType: hasSourceRefund ? prefilledRefundType : 'full',
        boardId: hasSourceRefund
          ? ((editRefundDetail as FeeRefundRequestDto | undefined)?.boardId ??
            openingScope.defaultBoardId)
          : openingScope.defaultBoardId,
        mediumId: hasSourceRefund
          ? ((editRefundDetail as FeeRefundRequestDto | undefined)?.educationMediumId ??
            openingScope.defaultMediumId)
          : openingScope.defaultMediumId,
        standardId: hasSourceRefund
          ? ((editRefundDetail as FeeRefundRequestDto | undefined)?.standardId ??
            openingScope.defaultStandardId)
          : openingScope.defaultStandardId,
        divisionId: hasSourceRefund
          ? ((editRefundDetail as FeeRefundRequestDto | undefined)?.divisionId ??
            openingScope.defaultDivisionId)
          : openingScope.defaultDivisionId,
        studentId: hasSourceRefund
          ? ((editRefundDetail as FeeRefundRequestDto | undefined)?.studentId ?? '')
          : '',
        studentName: hasSourceRefund
          ? ((editRefundDetail as FeeRefundRequestDto | undefined)?.studentName ?? '')
          : '',
        refundMethod: isEdit
          ? normalizeRefundMethod(
              (editRefundDetail as FeeRefundRequestDto | undefined)?.refundMethod ?? ''
            )
          : '',
        notes: hasSourceRefund
          ? ((editRefundDetail as FeeRefundRequestDto | undefined)?.reason ?? '')
          : '',
        paymentDetails: isEdit
          ? ((editRefundDetail as FeeRefundRequestDto | undefined)?.paymentDetails ?? {})
          : {},
        feeHeadRefunds: hasSourceRefund ? prefilledFeeHeadRefunds : [],
      }),
    [
      openingScope,
      isEdit,
      hasSourceRefund,
      editRefundDetail,
      prefilledFeeHeadRefunds,
      prefilledRefundType,
    ]
  );

  const formik = useFormik({
    initialValues: formInitialValues,
    validationSchema: buildRefundValidationSchema(
      currentYear,
      isEdit
        ? {
            method: normalizeRefundMethod(editRefundDetail?.refundMethod ?? ''),
            paymentDetails: editRefundDetail?.paymentDetails ?? undefined,
          }
        : undefined,
      parentAllocationEdit
    ),
    enableReinitialize: true,
    validateOnBlur: true,
    validateOnChange: true,
    onSubmit: async (values, helpers) => {
      if (activeSubmissionPrerequisite) return;
      if (isEdit && !editRefundDetail?.availableActions?.includes('edit')) {
        shikshaMitraToast.error({
          message: 'This refund can no longer be edited. Close and refresh the refund list.',
        });
        return;
      }
      if (!hasSourceRefund && !refundCanSubmit) {
        shikshaMitraToast.error({
          message: 'Choose a student with refundable paid fees before submitting.',
        });
        return;
      }
      if (sessionStatus === 'loading') {
        shikshaMitraToast.error({ message: 'Wait for your role to finish loading.' });
        return;
      }
      if (!currentYear?.id) {
        shikshaMitraToast.error({ message: 'Academic year not set. Please reload and try again.' });
        return;
      }
      const chosen = selectedStudent.current;
      const saved = editRefundDetail?.studentId === values.studentId ? editRefundDetail : undefined;
      const studentDetails: FinanceDialogStudent =
        chosen && chosen.studentId === values.studentId
          ? {
              studentName: values.studentName,
              grNumber: (chosen.grNumber?.trim() || chosen.grNo) ?? undefined,
              rollNumber: chosen.rollNo,
              standardName: chosen.standardName,
              divisionName: chosen.divisionName,
            }
          : {
              studentName: values.studentName,
              grNumber: saved?.studentGrNumber ?? saved?.studentGrNo ?? undefined,
              rollNumber: saved?.studentRollNo ?? undefined,
              standardName: saved?.standardName || saved?.className || undefined,
              divisionName: saved?.divisionName ?? undefined,
            };
      const allowedMethods =
        isEdit || (replacementRefundId && editRefundDetail?.concessionRequestId)
          ? editRefundDetail?.allowedPayoutMethods
          : refundEligibility.currentData?.allowedPayoutMethods;
      if (!parentAllocationEdit && !isAllowedRefundMethod(values.refundMethod, allowedMethods)) {
        helpers.setFieldError(
          'refundMethod',
          'Choose a payment method allowed by the linked refund policy.'
        );
        return;
      }
      if (canCompleteCashOnSubmission && values.refundMethod === 'Cash' && !adminCanProcess) {
        shikshaMitraToast.error({
          message: 'Payment processing access is required to complete this cash refund.',
        });
        return;
      }
      if (canCompleteCashOnSubmission && values.refundMethod === 'Cash' && !cashRouting) return;
      try {
        const payload = {
          ...buildFeeRefundApiPayload(
            values,
            currentYear.id,
            hasSourceRefund ? editRefundDetail?.originalReceiptId : undefined
          ),
          ...(canCompleteCashOnSubmission && values.refundMethod === 'Cash' ? cashRouting : {}),
        };
        if (payload.lines.length === 0) {
          shikshaMitraToast.error({ message: 'Enter a refund amount for at least one month.' });
          return;
        }
        if (!parentAllocationEdit && !(replacementRefundId && editRefundDetail?.concessionRequestId)) {
          const fingerprint = JSON.stringify(payload);
          const latest = await previewFeeRefund({
            ...payload,
            idempotencyKey: requestKey.current,
          }).unwrap();
          if (!latest.isAllowed || latest.maximumAllowedAmount <= 0) {
            setReviewedPreview({ fingerprint, result: latest });
            shikshaMitraToast.error({
              message: 'This refund is not eligible under the assigned policy.',
            });
            return;
          }
          setReviewedPreview({ fingerprint, result: latest });
          if (canAutoApproveSubmission && confirmedAdminFingerprint.current !== fingerprint) {
            if (!adminCanApprove) {
              shikshaMitraToast.error({
                message:
                  'Approve permission is required to create an automatically approved refund.',
              });
              return;
            }
            setAdminConfirmation({
              fingerprint,
              student: studentDetails,
              amount: latest.maximumAllowedAmount,
              method: values.refundMethod,
              receiptNumber: [
                ...new Set(
                  values.feeHeadRefunds
                    .flatMap((feeHead) => feeHead.months)
                    .filter((month) => Number(month.amount) > 0)
                    .map((month) => month.receiptNumber)
                    .filter(Boolean)
                ),
              ].join(', '),
            });
            return;
          }
        } else if (canAutoApproveSubmission) {
          const fingerprint = JSON.stringify(payload);
          if (confirmedAdminFingerprint.current !== fingerprint) {
            if (!adminCanApprove) {
              shikshaMitraToast.error({
                message:
                  'Approve permission is required to create an automatically approved refund.',
              });
              return;
            }
            setAdminConfirmation({
              fingerprint,
              student: studentDetails,
              amount: payload.lines.reduce((sum, line) => sum + line.amount, 0),
              method: values.refundMethod,
              receiptNumber:
                editRefundDetail?.sourceReceipts
                  ?.map((receipt) => receipt.receiptNumber)
                  .join(', ') ||
                editRefundDetail?.originalReceiptNumber ||
                '',
            });
            return;
          }
        }
        if (isEdit && editRefundId) {
          const updated = await updateFeeRefund({
            id: editRefundId,
            body: {
              ...payload,
              ...(parentAllocationEdit ? { refundMethod: undefined, reason: undefined, paymentDetails: undefined } : {}),
              concurrencyStamp: editRefundDetail?.concurrencyStamp,
            },
          }).unwrap();
          if (updated.status === FeeRefundStatusType.Draft && submitIntent.current === 'submit') {
            const submitted = await submitFeeRefund(editRefundId).unwrap();
            onSaved?.(submitted.status);
            if (
              isAdminCreator &&
              submitted.status !== 2 &&
              submitted.status !== FeeRefundStatusType.Processed
            ) {
              shikshaMitraToast.warning({
                message: 'Refund request is Pending. Automatic approval did not occur.',
              });
            } else {
              shikshaMitraToast.success({
                message:
                  submitted.status === FeeRefundStatusType.Processed
                    ? 'Cash refund completed successfully.'
                    : submitted.status === 2
                      ? 'Refund request approved. Record the payout separately.'
                      : 'Refund request submitted successfully.',
              });
            }
          } else {
            onSaved?.(updated.status);
            shikshaMitraToast.success({
              message:
                updated.status === FeeRefundStatusType.Pending
                  ? 'Refund request updated. It remains Pending for approval.'
                  : 'Refund draft updated successfully.',
            });
          }
        } else {
          const created = await createFeeRefund({
            ...payload,
            idempotencyKey: requestKey.current,
            replacesRefundRequestId: replacementRefundId,
          }).unwrap();
          onSaved?.(created.status);
          if (
            isAdminCreator &&
            created.status !== 2 &&
            created.status !== FeeRefundStatusType.Processed
          ) {
            shikshaMitraToast.warning({
              message: 'Refund request is Pending. Automatic approval did not occur.',
            });
          } else {
            shikshaMitraToast.success({
              message:
                created.status === FeeRefundStatusType.Processed
                  ? 'Cash refund completed successfully.'
                  : created.status === 2
                    ? 'Refund request approved. Record the payout separately.'
                    : 'Refund request submitted successfully.',
            });
          }
        }

        confirmedAdminFingerprint.current = null;
        helpers.resetForm();
        requestKey.current = crypto.randomUUID();
        onCancel?.(null, true);
      } catch (err: any) {
        confirmedAdminFingerprint.current = null;
        const prerequisite = getRefundPrerequisite({ error: err });
        if (prerequisite)
          setSubmissionPrerequisite({
            studentId: values.studentId,
            academicYearId: currentYear.id,
            key: prerequisite,
          });
        const parsed = parseApiProblemDetail(err);
        const message =
          err?.status === 500 && parsed.detail === 'The request failed.'
            ? 'The refund request could not be checked. Please try again or contact support.'
            : parsed.detail;
        shikshaMitraToast.error({ message });
      }
    },
  });

  const refundEligibility = useGetRefundEligibilityQuery(
    { studentId: formik.values.studentId, academicYearId: currentYear?.id ?? '' },
    {
      refetchOnMountOrArgChange: 60,
      skip:
        isEdit ||
        Boolean(replacementRefundId && editRefundDetail?.concessionRequestId) ||
        !formik.values.studentId ||
        !currentYear?.id,
    }
  );
  const refundCanSubmit = Boolean(
    refundEligibility.currentData &&
    !refundEligibility.isFetching &&
    !refundEligibility.isError &&
    refundEligibility.currentData.totalRefundable > 0 &&
    refundEligibility.currentData.feeHeads.some((head) =>
      head.months.some((month) => month.refundable > 0)
    )
  );
  const eligibilityPrerequisite =
    !hasSourceRefund && formik.values.studentId
      ? getRefundPrerequisite(refundEligibility)
      : undefined;
  const activeSubmissionPrerequisite =
    submissionPrerequisite?.studentId === formik.values.studentId &&
    submissionPrerequisite.academicYearId === currentYear?.id
      ? submissionPrerequisite.key
      : undefined;
  const prerequisite = activeSubmissionPrerequisite ?? eligibilityPrerequisite;
  const refreshPrerequisites = () => {
    setSubmissionPrerequisite(null);
    if (!refundEligibility.isUninitialized) refundEligibility.refetch();
  };
  useRefreshFinancePrerequisites(
    refreshPrerequisites,
    Boolean(formik.values.studentId && currentYear?.id)
  );
  useEffect(() => {
    formik.resetForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentYear?.id]);
  const currentFingerprint = currentYear?.id
    ? JSON.stringify({
        ...buildFeeRefundApiPayload(
          formik.values,
          currentYear.id,
          hasSourceRefund ? editRefundDetail?.originalReceiptId : undefined
        ),
        ...(canCompleteCashOnSubmission && formik.values.refundMethod === 'Cash'
          ? cashRouting
          : {}),
      })
    : '';
  const currentPreview =
    reviewedPreview?.fingerprint === currentFingerprint ? reviewedPreview.result : null;
  const adminCashAccessMessage =
    canCompleteCashOnSubmission && formik.values.refundMethod === 'Cash'
      ? !adminCanApprove
        ? 'Approval access is required to submit and complete this cash refund.'
        : !adminCanProcess
          ? 'Ask your administrator for payment processing access to complete this cash refund.'
          : undefined
      : undefined;
  // ── Derived totals for sticky footer ────────────────────────────────────────
  const { totalSelectedMonths, totalRefundRequested, incompleteRefundMonths } = useMemo(() => {
    const refunds = formik.values.feeHeadRefunds as IFeeHeadRefundItem[];
    let months = 0;
    let total = 0;
    let incomplete = 0;
    refunds.forEach((fh) => {
      fh.months.forEach((m) => {
        months += 1;
        if (isValidRefundAmount(m.amount)) total += Number(m.amount);
        else incomplete += 1;
      });
    });
    return {
      totalSelectedMonths: months,
      totalRefundRequested: total,
      incompleteRefundMonths: incomplete,
    };
  }, [formik.values.feeHeadRefunds]);

  const editLoadError = hasSourceRefund && (editError || editEligibilityError);
  const showSkeleton =
    hasSourceRefund &&
    !editLoadError &&
    (editLoading ||
      editFetching ||
      loadingEditData ||
      !editRefundDetail ||
      hydratedEditKey !== `${sourceRefundId}:${currentYear?.id}`);
  const busy =
    loading ||
    isSubmitting ||
    isUpdating ||
    isPreviewing ||
    isSubmittingDraft ||
    formik.isSubmitting;

  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);

  return (
    <Box
      component={motion.form}
      onSubmit={formik.handleSubmit}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      display="flex"
      flexDirection="column"
      height="100%"
    >
      {/* ── Scrollable content ── */}
      <Scrollbar fillContent sx={{ flex: 1, minHeight: 0 }}>
        <Box sx={{ p: { xs: 1, md: 2 }, pb: 1, flex: 1, display: 'flex', flexDirection: 'column' }}>
          <FormBusyRegion fillContent busy={busy} label="Checking and submitting refund…">
            <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
              {editLoadError ? (
                <Alert
                  severity="error"
                  action={
                    <Button
                      color="inherit"
                      size="small"
                      onClick={() => {
                        if (editError) refetchEdit();
                        else setEditLoadAttempt((attempt) => attempt + 1);
                      }}
                    >
                      Retry
                    </Button>
                  }
                >
                  Unable to load the refund request. Try again.
                </Alert>
              ) : showSkeleton ? (
                <RefundFormSkeleton />
              ) : (
                <Stack spacing={2} sx={{ flex: 1 }}>
                  {/* ── Student Information Card ── */}
                  <FormSectionCard
                    descriptionTooltip="Select the student's board, medium, class and division for the current academic year, then choose the student. Refund eligibility comes from paid fees and the linked refund policy."
                    title="Student Information"
                    icon="solar:users-group-rounded-bold-duotone"
                  >
                    <RefundGeneralInfoCard
                      formik={formik}
                      onStudentChange={(value) => {
                        selectedStudent.current = value;
                      }}
                      disabled={hasSourceRefund}
                      scopeOptions={scopeOptions}
                    />
                  </FormSectionCard>

                  {isEdit &&
                    editRefundDetail &&
                    !editRefundDetail.availableActions?.includes('edit') && (
                      <Alert severity="warning">
                        This refund can no longer be edited. Close and refresh the refund list.
                      </Alert>
                    )}
                  {/* ── Fee Refund Details ── */}
                  {prerequisite ? (
                    <FinancePrerequisiteState
                      requirements={[{ key: prerequisite }]}
                      onRefresh={refreshPrerequisites}
                    />
                  ) : (
                    <FeeRefundDetailsForm
                      formik={formik}
                      deferPaymentDetails={parentAllocationEdit}
                      allowedPayoutMethods={
                        isEdit || (replacementRefundId && editRefundDetail?.concessionRequestId)
                          ? editRefundDetail?.allowedPayoutMethods
                          : undefined
                      }
                    />
                  )}
                  {!prerequisite &&
                    canCompleteCashOnSubmission &&
                    adminCanApprove &&
                    adminCanProcess &&
                    formik.values.refundMethod === 'Cash' &&
                    formik.values.studentId &&
                    currentYear?.id && (
                      <CashRefundRouting
                        key={`${currentYear.id}:${formik.values.studentId}`}
                        academicYearId={currentYear.id}
                        defaultExpenseCategoryId={
                          replacementRefundId
                            ? editRefundDetail?.defaultExpenseCategoryId
                            : refundEligibility.currentData?.defaultExpenseCategoryId
                        }
                        busy={busy}
                        onChange={setCashRouting}
                      />
                    )}
                </Stack>
              )}
            </BackPopUpChecked>
          </FormBusyRegion>
        </Box>
      </Scrollbar>

      {/* ── Sticky Finance Action Bar ── */}
      <Box
        sx={{
          flexShrink: 0,
          borderTop: `1px solid ${theme.palette.divider}`,
          backdropFilter: 'blur(12px)',
          px: { xs: 1, md: 2 },
          py: 1.5,
        }}
      >
        {adminCashAccessMessage && (
          <Alert severity="warning" sx={{ mb: 1.5 }}>
            {adminCashAccessMessage}
          </Alert>
        )}
        {currentPreview && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            <strong>Calculated refund:</strong> {currentPreview.refundPolicyName} · Requested{' '}
            {formatNumber(currentPreview.requestedAmount, 'INR')} · Deduction{' '}
            {formatNumber(currentPreview.deductionAmount, 'INR')} · Cap adjustment{' '}
            {formatNumber(currentPreview.capAdjustment, 'INR')} · Final{' '}
            {formatNumber(currentPreview.maximumAllowedAmount, 'INR')}.
          </Typography>
        )}
        <Box
          display="flex"
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          gap={1}
        >
          {/* Left: selection summary */}
          <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
            {showSkeleton ? (
              <Skeleton variant="rounded" width={240} height={28} />
            ) : editLoadError ? null : totalSelectedMonths > 0 ? (
              <>
                <Chip
                  size="small"
                  label={`${totalSelectedMonths} month${totalSelectedMonths !== 1 ? 's' : ''} selected`}
                  color="default"
                  variant="soft"
                  icon={<Iconify icon="solar:calendar-bold" width={14} />}
                />
                {incompleteRefundMonths > 0 && (
                  <Typography variant="caption" color="error.main" role="status">
                    {incompleteRefundMonths} selected installment
                    {incompleteRefundMonths !== 1 ? 's need' : ' needs'} a refund amount.
                  </Typography>
                )}
                {totalRefundRequested > 0 && (
                  <Box display="flex" alignItems="center" gap={1}>
                    <Typography variant="caption" color="text.secondary">
                      Refund amount:
                    </Typography>
                    <Typography variant="subtitle2" fontWeight={600} color="text.primary">
                      {formatNumber(totalRefundRequested, 'INR')}
                    </Typography>
                  </Box>
                )}
              </>
            ) : (
              <Typography variant="caption" color="text.disabled" sx={{ fontStyle: 'italic' }}>
                No months selected yet
              </Typography>
            )}
          </Box>

          {/* Right: actions */}
          <Box display="flex" alignItems="center" gap={1}>
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              disabled={busy}
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              onClick={(e) => onCancel?.(e, false)}
            >
              Cancel
            </Button>
            <LoadingButton
              type="submit"
              variant="contained"
              size="small"
              disabled={
                busy ||
                showSkeleton ||
                editLoadError ||
                (isEdit && !editRefundDetail?.availableActions?.includes('edit')) ||
                sessionStatus === 'loading' ||
                Boolean(adminCashAccessMessage) ||
                (canCompleteCashOnSubmission &&
                  formik.values.refundMethod === 'Cash' &&
                  !cashRouting) ||
                !formik.isValid ||
                totalSelectedMonths === 0 ||
                incompleteRefundMonths > 0 ||
                (!hasSourceRefund && !refundCanSubmit) ||
                Boolean(prerequisite)
              }
              loading={
                loading ||
                isSubmitting ||
                isUpdating ||
                isPreviewing ||
                isSubmittingDraft ||
                editLoading ||
                editFetching
              }
              startIcon={<Iconify icon={isEdit ? GlobalIcons.edit : GlobalIcons.submit} />}
            >
              Submit
            </LoadingButton>
          </Box>
        </Box>
      </Box>
      <CustomDialog
        open={adminConfirmation !== null}
        title="Submit and Approve Refund?"
        maxWidth="xs"
        hasForm={false}
        guardUnsavedChanges={false}
        disableClose={busy}
        handleClose={() => setAdminConfirmation(null)}
      >
        <DialogScrollContent>
          <Stack spacing={2} sx={{ textAlign: 'left' }}>
            {adminConfirmation && <FinanceDialogStudentDetails student={adminConfirmation.student} />}
            <Box
              component="dl"
              sx={{
                m: 0,
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 7rem) minmax(0, 1fr)',
                columnGap: 2,
                rowGap: 1,
                '& dt': { color: 'text.secondary' },
                '& dd': { m: 0, minWidth: 0, overflowWrap: 'anywhere' },
              }}
            >
              <Typography component="dt" variant="body2">
                Academic year
              </Typography>
              <Typography component="dd" variant="body2">
                {currentYear?.name || '—'}
              </Typography>
              <Typography component="dt" variant="body2">
                Refund amount
              </Typography>
              <Typography component="dd" variant="body2">
                {formatNumber(adminConfirmation?.amount ?? 0, 'INR')}
              </Typography>
              <Typography component="dt" variant="body2">
                Refund method
              </Typography>
              <Typography component="dd" variant="body2">
                {adminConfirmation?.method}
              </Typography>
              {adminConfirmation?.receiptNumber && (
                <>
                  <Typography component="dt" variant="body2">
                    Receipt
                  </Typography>
                  <Typography component="dd" variant="body2">
                    {adminConfirmation.receiptNumber}
                  </Typography>
                </>
              )}
            </Box>
            {(!canCompleteCashOnSubmission || adminConfirmation?.method !== 'Cash') && (
              <Typography variant="body2" color="text.secondary">
                This request will be approved automatically when you confirm. The payout is recorded
                separately.
              </Typography>
            )}
          </Stack>
        </DialogScrollContent>
        <DialogActions>
          <Button
            type="button"
            variant="outlined"
            color="inherit"
            size="small"
            disabled={busy}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={() => setAdminConfirmation(null)}
          >
            Keep editing
          </Button>
          <LoadingButton
            startIcon={<Iconify icon="mdi:check-circle-outline" />}
            type="button"
            variant="contained"
            size="small"
            disabled={
              busy ||
              !formik.isValid ||
              incompleteRefundMonths > 0 ||
              (canCompleteCashOnSubmission && adminConfirmation?.method === 'Cash' && !cashRouting)
            }
            loading={isSubmitting || isUpdating || isSubmittingDraft || isPreviewing}
            onClick={() => {
              confirmedAdminFingerprint.current = adminConfirmation?.fingerprint ?? null;
              setAdminConfirmation(null);
              formik.submitForm();
            }}
          >
            {canCompleteCashOnSubmission && adminConfirmation?.method === 'Cash'
              ? 'Submit and pay cash'
              : 'Submit and approve'}
          </LoadingButton>
        </DialogActions>
      </CustomDialog>
    </Box>
  );
};

export default FeeRefundFormComponent;
