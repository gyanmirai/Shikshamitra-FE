'use client';

import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';
import type { StudentLookupItem } from 'src/redux/student';
import type {
  ConcessionDraftCommand,
  ConcessionRequestContext,
  ConcessionRequestPreview,
} from 'src/redux/finance/ConcessionManagement/types';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { useSession } from 'next-auth/react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CustomSelect from 'src/components/custom-select';
import { formatNumber } from 'src/utils/formate_number';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useLazyGetStudentsByScopeQuery } from 'src/redux/student';
import { financePermissions } from 'src/constants/finance-menu';
import { FormBusyRegion } from 'src/components/form-busy-region';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useGetClassByMediumQuery } from 'src/redux/class/classApi';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import React, { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { isFinanceAdministratorSession } from 'src/utils/finance-admin-auto-approval';
import { concessionBenefitBlockerMessage } from 'src/utils/concession-benefit-blocker';
import FinanceFormSkeleton, {
  FinanceSkeletonRows,
  FinanceFieldSkeleton,
} from 'src/screens/finance/components/FinanceFormSkeleton';
import {
  Box,
  Grid,
  Paper,
  Stack,
  Alert,
  Button,
  Skeleton,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';
import {
  useGetConcessionRequestByIdQuery,
  useCreateConcessionDraftMutation,
  useCreateConcessionRequestMutation,
  useSubmitConcessionRequestMutation,
  useUpdateConcessionRequestMutation,
  usePreviewConcessionRequestMutation,
  useGetConcessionRequestContextQuery,
} from 'src/redux/finance/ConcessionManagement/concessionManagementApi';

import ConcessionDocumentList from './ConcessionDocumentList';
import ConcessionPolicyFields from './ConcessionPolicyFields';
import ValueEntryStep from './ConcessionSteps/ValueEntryStep';
import RequestEnteredInstallments from './ConcessionSteps/RequestEnteredInstallments';
import ConcessionRequestWorkspace from './ConcessionRequestWorkspace';
import FinancePrerequisiteState from '../../components/FinancePrerequisiteState';
import { useRefreshFinancePrerequisites } from '../../hooks/useRefreshFinancePrerequisites';
import {
  concessionErrorMessage,
  validateConcessionInstallments,
} from './concessionValueValidation';
import {
  type FinancePrerequisite,
  isFinancePrerequisiteMissing,
} from '../../components/financePrerequisites';

import type { IConcessionFormProps } from '../type';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ValueEntry = { basedOn: 0 | 1; amount: number | string; netAmount: number };
type StudentOption = StudentLookupItem & { name: string };
const STUDENT_PAGE_SIZE = 10;

const FEE_STRUCTURE_ASSIGNMENT_REQUIRED = 'Finance:Concession:010029';
type FormValues = {
  boardId: string;
  boardName: string;
  mediumId: string;
  mediumName: string;
  standardId: string;
  standardName: string;
  divisionId: string;
  divisionName: string;
  studentId: string;
  studentName: string;
  selectedStudent: any;
  concessionPolicyId: string;
  concessionPolicyVersionId: string;
  concessionTypeId: string;
  concessionTypeDocuments: any[];
  selectedFeeHeads: Record<string, string[]>;
  valueEntries: Record<string, Record<string, ValueEntry>>;
  dueFeeEntries: Record<string, number | string>;
  concessionRequestId: string;
  concurrencyStamp: string;
  remarks: string;
};

// ---------------------------------------------------------------------------
// Module-level helpers (no React deps)
// ---------------------------------------------------------------------------

function buildInitialValues(
  detailData?: any,
  defaults?: {
    boardId?: string;
    mediumId?: string;
    standardId?: string;
    divisionId?: string;
    studentId?: string;
    studentName?: string;
    concessionTypeId?: string;
  }
): FormValues {
  if (detailData) {
    const typeId = detailData.concessionTypeId;
    const selectedFeeHeads: Record<string, string[]> = {};
    const valueEntries: Record<string, Record<string, ValueEntry>> = {};

    selectedFeeHeads[typeId] = [];
    valueEntries[typeId] = {};

    (detailData.feeHeadConcessions || []).forEach((fh: any) => {
      selectedFeeHeads[typeId].push(fh.feeHeadId);
      valueEntries[typeId][fh.feeHeadId] = {
        basedOn: fh.basedOn,
        amount: fh.amount,
        netAmount: fh.netAmount,
      };
    });

    const docs =
      detailData.submittedDocuments?.map((d: any) => ({
        documentId: d.documentId,
        url: d.url,
        status: d.status,
        fileName: d.fileName,
      })) || [];

    return {
      boardId: detailData.boardId || '',
      boardName: detailData.boardName || '',
      mediumId: detailData.educationMediumId || '',
      mediumName: detailData.educationMediumName || '',
      standardId: detailData.standardId || '',
      standardName: detailData.standardName || '',
      divisionId: detailData.divisionId || '',
      divisionName: detailData.divisionName || '',
      studentId: detailData.studentId || '',
      studentName: detailData.studentName || '',
      selectedStudent: null,
      concessionPolicyId: detailData.concessionPolicyId || '',
      concessionPolicyVersionId: detailData.concessionPolicyVersionId || '',
      concessionTypeId: typeId || '',
      concessionTypeDocuments: [{ concessionTypeId: typeId, documents: docs }],
      selectedFeeHeads,
      valueEntries,
      dueFeeEntries: Object.fromEntries(
        (detailData.dueFeeConcessions || []).map((line: any) => [line.dueFeeId, line.amount])
      ),
      concessionRequestId: detailData.concessionRequestId || detailData.id || '',
      concurrencyStamp: detailData.concurrencyStamp || '',
      remarks: detailData.remarks || '',
    };
  }

  return {
    boardId: defaults?.boardId || '',
    boardName: '',
    mediumId: defaults?.mediumId || '',
    mediumName: '',
    standardId: defaults?.standardId || '',
    standardName: '',
    divisionId: defaults?.divisionId || '',
    divisionName: '',
    studentId: defaults?.studentId || '',
    studentName: defaults?.studentName || '',
    selectedStudent: null,
    concessionPolicyId: '',
    concessionPolicyVersionId: '',
    concessionTypeId: defaults?.concessionTypeId || '',
    concessionTypeDocuments: [],
    selectedFeeHeads: {},
    valueEntries: {},
    dueFeeEntries: {},
    concessionRequestId: '',
    concurrencyStamp: '',
    remarks: '',
  };
}

const validationSchema = Yup.object({
  boardId: Yup.string().required('Board is required'),
  mediumId: Yup.string().required('Medium is required'),
  standardId: Yup.string().required('Class is required'),
  divisionId: Yup.string().required('Division is required'),
  studentId: Yup.string().required('Student is required'),
  concessionPolicyId: Yup.string().required('Concession policy is required'),
  concessionPolicyVersionId: Yup.string().required('Concession policy version is required'),
  concessionTypeId: Yup.string().required('Concession type is required'),
});

const buildFeeHeadConcessions = (
  values: Pick<FormValues, 'concessionTypeId' | 'selectedFeeHeads' | 'valueEntries'>
) => {
  const typeId = values.concessionTypeId;
  return (values.selectedFeeHeads[typeId] || []).map((feeHeadId) => {
    const entry = values.valueEntries[typeId]?.[feeHeadId] || { basedOn: 0, amount: 0 };
    return { feeHeadId, basedOn: entry.basedOn, amount: Number(entry.amount) };
  });
};

const buildDueFeeConcessions = (
  values: Pick<FormValues, 'concessionTypeId' | 'selectedFeeHeads' | 'dueFeeEntries'>,
  context?: ConcessionRequestContext
) => {
  const selectedHeads = new Set(values.selectedFeeHeads[values.concessionTypeId] || []);
  return (context?.eligibleDueFees || [])
    .filter(
      (line) => selectedHeads.has(line.feeHeadId) && Number(values.dueFeeEntries[line.dueFeeId]) > 0
    )
    .map((line) => ({
      dueFeeId: line.dueFeeId,
      feeHeadId: line.feeHeadId,
      amount: Number(values.dueFeeEntries[line.dueFeeId]),
    }));
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const ConcessionRequestForm: React.FC<IConcessionFormProps> = ({
  onClose,
  onBusyChange,
  student,
  editData,
  defaultBoardId = '',
  defaultMediumId = '',
  defaultStandardId = '',
  defaultDivisionId = '',
  scopeOptions = null,
}) => {
  const { data: session, status: sessionStatus } = useSession();
  const isAdminCreator = isFinanceAdministratorSession(session);
  const [adminConfirmation, setAdminConfirmation] = useState<{
    snapshot: string;
    studentName: string;
    amount: number;
    autoCreateRefund: boolean;
    concessionType: string;
    policyName: string;
  } | null>(null);
  const confirmedAdminSnapshotRef = useRef<string | null>(null);
  const isEditMode = !!editData?.id;
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const actorId = useSelector((state: RootState) => state.auth.user?.sub);
  const concessionPermissions = financePermissions.fees.concessionActions;
  const adminCanApprove = hasGrantedPermission(permissions, concessionPermissions.approve);
  const canSaveDraft = hasGrantedPermission(
    permissions,
    isEditMode ? concessionPermissions.edit : concessionPermissions.add
  );
  const hasSubmitAccess =
    sessionStatus !== 'loading' &&
    hasGrantedPermission(permissions, concessionPermissions.submit) &&
    (!isAdminCreator || adminCanApprove) &&
    (isEditMode
      ? hasGrantedPermission(permissions, concessionPermissions.edit)
      : hasGrantedPermission(permissions, concessionPermissions.add));
  const canUploadDocuments = hasGrantedPermission(
    permissions,
    concessionPermissions.uploadDocument
  );
  const canViewDocuments = hasGrantedPermission(permissions, concessionPermissions.viewDocument);

  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  // List filters may refresh while the request is being edited.
  const [openingScope] = useState(() => ({
    defaultBoardId,
    defaultMediumId,
    defaultStandardId,
    defaultDivisionId,
  }));

  const [boards, setBoards] = useState<any[]>([]);
  const [mediums, setMediums] = useState<any[]>([]);
  const [allDivisions, setAllDivisions] = useState<any[]>([]);

  // -- API queries / mutations -----------------------------------------------

  const {
    data: concessionData,
    isError: isConcessionLoadError,
    error: concessionLoadError,
    refetch: refetchConcessionData,
    isFetching: isFetchingConcession,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetConcessionRequestByIdQuery,
    params: {
      concessionRequestId: editData?.id,
    },
    options: { skip: !editData?.id },
    popupConfig: { error: false },
  });

  // Keep the reviewed values and stamp together. A background refresh must not
  // replace edits or authorize overwriting a version the user has never seen.
  const [editSnapshot, setEditSnapshot] = useState<{ id: string; detail: any } | null>(null);
  const canSubmit = hasSubmitAccess && (!isEditMode || (
    actorId && editSnapshot?.detail.requesterId?.toLowerCase() === actorId.toLowerCase()
  ));
  useEffect(() => {
    if (!editData?.id) {
      setEditSnapshot(null);
    } else if (
      concessionData?.data &&
      (concessionData.data.concessionRequestId || concessionData.data.id) === editData.id &&
      !isConcessionLoadError &&
      !isFetchingConcession &&
      editSnapshot?.id !== editData.id
    ) {
      setEditSnapshot({ id: editData.id, detail: concessionData.data });
    }
  }, [concessionData, editData?.id, editSnapshot?.id, isConcessionLoadError, isFetchingConcession]);

  const [updateConcessionRequest, { isLoading: updateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateConcessionRequestMutation,
    popupConfig: { error: false },
  });

  const [createConcessionRequest, { isLoading: createLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreateConcessionRequestMutation,
    popupConfig: { error: false },
  });
  const [createConcessionDraft, { isLoading: createDraftLoading }] =
    useCreateConcessionDraftMutation();
  const [submitConcessionRequest, { isLoading: submitLoading }] =
    useSubmitConcessionRequestMutation();
  const [previewConcessionRequest] = usePreviewConcessionRequestMutation();
  const previewSequence = useRef(0);
  const [authoritativePreview, setAuthoritativePreview] = useState<ConcessionRequestPreview | null>(
    null
  );
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<unknown>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const previewIsError = previewError !== null;

  // -- Derived lists ---------------------------------------------------------

  const commandKeys = useRef<Record<string, string>>({});
  const draftSaveInFlight = useRef(false);
  const getCommandKey = useCallback((action: string) => {
    commandKeys.current[action] ||= window.crypto.randomUUID();
    return commandKeys.current[action];
  }, []);
  const clearCommandKey = useCallback((action: string) => {
    delete commandKeys.current[action];
  }, []);

  // -- Formik ----------------------------------------------------------------

  const initialValues = useMemo(
    () =>
      buildInitialValues(editSnapshot?.id === editData?.id ? editSnapshot?.detail : undefined, {
        boardId: openingScope.defaultBoardId,
        mediumId: openingScope.defaultMediumId,
        standardId: openingScope.defaultStandardId,
        divisionId: openingScope.defaultDivisionId,
        studentId: student?.studentId,
        studentName: student?.studentName,
        concessionTypeId: student?.concessionTypeId,
      }),
    [
      editData?.id,
      editSnapshot,
      openingScope,
      student?.studentId,
      student?.studentName,
      student?.concessionTypeId,
    ]
  );

  const formik: FormikProps<FormValues> = useFormik<FormValues>({
    initialValues,
    enableReinitialize: true,
    validationSchema,
    validateOnChange: true,
    validate: (currentValues) => {
      const benefitBlocker = requestContext?.concessionTypes.find(
        (type) => type.concessionTypeId === currentValues.concessionTypeId
      )?.benefitBlocker;
      const dueFeeEntries = validateConcessionInstallments(
        currentValues.selectedFeeHeads[currentValues.concessionTypeId] || [],
        currentValues.dueFeeEntries,
        requestContext,
        selectedPolicy
      );
      return {
        ...(benefitBlocker
          ? { concessionTypeId: concessionBenefitBlockerMessage(benefitBlocker) }
          : {}),
        ...(Object.keys(dueFeeEntries).length ? { dueFeeEntries } : {}),
      };
    },
    onSubmit: async (values) => {
      setSubmitError(null);
      if (hasMissingPrerequisites || !hasResolvedAssignment) return;
      const benefitBlocker = requestContext?.concessionTypes.find(
        (type) => type.concessionTypeId === values.concessionTypeId
      )?.benefitBlocker;
      if (benefitBlocker) {
        setSubmitError(concessionBenefitBlockerMessage(benefitBlocker) || '');
        return;
      }
      try {
        const typeId = values.concessionTypeId;
        const feeHeadConcessions =
          selectedPolicy?.valueSource === 'PolicyFixed' ? buildFeeHeadConcessions(values) : [];
        const dueFeeConcessions =
          selectedPolicy?.valueSource === 'RequestEnteredWithinLimits'
            ? buildDueFeeConcessions(values, requestContext)
            : [];
        const latestPreview = await previewConcessionRequest({
          requestId: values.concessionRequestId || undefined,
          academicYearId: currentYear?.id || '',
          studentId: values.studentId,
          studentFeeStructureId: requestContext?.studentFeeStructureId,
          concessionPolicyId: values.concessionPolicyId,
          concessionPolicyVersionId: values.concessionPolicyVersionId,
          concessionTypeId: typeId,
          feeHeadConcessions,
          dueFeeConcessions,
        }).unwrap();

        const { concurrencyStamp, ...reviewedValues } = values;
        const adminSnapshot = JSON.stringify({
          values: reviewedValues,
          fingerprint: latestPreview.previewFingerprint,
        });
        if (isAdminCreator && confirmedAdminSnapshotRef.current !== adminSnapshot) {
          setAdminConfirmation({
            snapshot: adminSnapshot,
            studentName: values.studentName,
            amount: latestPreview.totalConcessionAmount,
            autoCreateRefund: selectedPolicy?.autoCreateRefund === true,
            concessionType:
              requestContext?.concessionTypes.find(
                (type) => type.concessionTypeId === values.concessionTypeId
              )?.name ?? 'Concession',
            policyName: latestPreview.concessionPolicyName,
          });
          return;
        }

        const isEditing = !!(editData?.id && values.concessionRequestId);
        const docBlock = values.concessionTypeDocuments?.find(
          (d: any) => d.concessionTypeId === typeId
        );
        const documents =
          docBlock?.documents
            ?.filter((d: any) => d.url)
            .map((d: any) => ({ documentId: d.documentId, url: d.url, status: 1 })) || [];

        const baseCommand: ConcessionDraftCommand = {
          academicYearId: currentYear?.id || '',
          studentId: values.studentId,
          studentFeeStructureId: requestContext?.studentFeeStructureId,
          concessionPolicyId: values.concessionPolicyId,
          concessionPolicyVersionId: values.concessionPolicyVersionId,
          concessionTypeId: typeId,
          sourceRequestId: student?.sourceRequestId,
          remarks: values.remarks,
          feeHeadConcessions,
          dueFeeConcessions,
          documents,
        };

        let savedStatus: number;
        if (isEditing) {
          const updateResult = await updateConcessionRequest({
            ...baseCommand,
            concessionRequestId: values.concessionRequestId,
            concurrencyStamp,
            idempotencyKey: getCommandKey('update-draft'),
          }).unwrap();
          // Retain the new stamp if submission fails after this draft save.
          await formik.setFieldValue('concurrencyStamp', updateResult.data.concurrencyStamp, false);
          clearCommandKey('update-draft');
          const submitted = await submitConcessionRequest({
            concessionRequestId: values.concessionRequestId,
            concurrencyStamp: updateResult.data.concurrencyStamp,
            previewFingerprint: latestPreview.previewFingerprint,
            idempotencyKey: getCommandKey('submit-draft'),
          }).unwrap();
          savedStatus = submitted.data.status;
          clearCommandKey('submit-draft');
        } else {
          const created = await createConcessionRequest({
            ...baseCommand,
            previewFingerprint: latestPreview.previewFingerprint,
            idempotencyKey: getCommandKey('create-submit'),
          }).unwrap();
          savedStatus = created.data.status;
          clearCommandKey('create-submit');
        }

        if (isAdminCreator && savedStatus !== 1) {
          shikshaMitraToast.warning({
            message: 'Concession request is Pending. Automatic approval did not occur.',
          });
        } else {
          shikshaMitraToast.success({
            message:
              savedStatus === 1
                ? 'Concession request created and approved.'
                : 'Concession request submitted for approval.',
          });
        }
        setAdminConfirmation(null);
        onClose(null, true);
      } catch (err: any) {
        const message = concessionErrorMessage(
          err,
          'Could not submit the concession request. Review the values and try again.'
        );
        setSubmitError(message);
        shikshaMitraToast.error({ message });
        if (
          [
            'Finance:Concession:010020',
            'Finance:Concession:010010',
            'Finance:Concession:010034',
          ].includes(parseApiProblemDetail(err).errorCode || '')
        ) {
          refetchRequestContext();
        }
      }
    },
  });
  useEffect(() => {
    formik.resetForm();
    setSelectedAssignmentId('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentYear?.id]); // Log formik values on every change for debugging

  const { values, touched, errors, setFieldValue, setFieldTouched } = formik;
  const { currentData: classes, isFetching: classLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetClassByMediumQuery,
    params: values.mediumId,
    options: { skip: !values.mediumId, refetchOnMountOrArgChange: false },
  });
  const scopedClasses = useMemo(
    () =>
      (classes ?? []).filter(
        (cls: any) =>
          !scopeOptions ||
          scopeOptions.some(
            (option) =>
              option.boardId === values.boardId &&
              option.mediumId === values.mediumId &&
              option.standardId === cls.id
          )
      ),
    [classes, scopeOptions, values.boardId, values.mediumId]
  );
  const isSaving =
    formik.isSubmitting || createLoading || createDraftLoading || updateLoading || submitLoading;
  useEffect(() => {
    onBusyChange?.(isSaving);
    return () => onBusyChange?.(false);
  }, [isSaving, onBusyChange]);
  const [loadStudents] = useLazyGetStudentsByScopeQuery();
  const studentSearchScope = JSON.stringify([
    currentYear?.id,
    values.boardId,
    values.mediumId,
    values.standardId,
    values.divisionId,
  ]);
  const fetchStudentOptions = useCallback(
    async (query: string, page: number) => {
      if (
        !currentYear?.id ||
        !values.boardId ||
        !values.mediumId ||
        !values.standardId ||
        !values.divisionId ||
        isEditMode
      )
        return { data: [], hasMore: false };

      const items = await loadStudents({
        academicYearId: currentYear.id,
        boardId: values.boardId,
        educationMediumId: values.mediumId,
        classIds: [values.standardId],
        divisionIds: [values.divisionId],
        search: query.trim(),
        skipCount: (page - 1) * STUDENT_PAGE_SIZE,
        maxResultCount: STUDENT_PAGE_SIZE,
      }).unwrap();
      return {
        data: items.map((item) => ({ ...item, name: item.studentName })),
        hasMore: items.length === STUDENT_PAGE_SIZE,
      };
    },
    [
      currentYear?.id,
      values.boardId,
      values.mediumId,
      values.standardId,
      values.divisionId,
      isEditMode,
      loadStudents,
    ]
  );

  // -- Fee structure ---------------------------------------------------------

  const {
    currentData: requestContext,
    isLoading: feeStructureLoading,
    isFetching: feeStructureFetching,
    isError: feeStructureIsError,
    error: feeStructureError,
    refetch: refetchRequestContext,
  } = useGetConcessionRequestContextQuery(
    {
      studentId: values.studentId,
      requestId: values.concessionRequestId || undefined,
      academicYearId: currentYear?.id || '',
      studentFeeStructureId:
        concessionData?.data?.studentFeeStructureId || selectedAssignmentId || undefined,
      concessionTypeId: values.concessionTypeId || undefined,
      concessionPolicyId: values.concessionPolicyId || undefined,
      concessionPolicyVersionId: values.concessionPolicyVersionId || undefined,
    },
    { skip: !values.studentId || !currentYear?.id, refetchOnMountOrArgChange: true }
  );

  const contextScope = JSON.stringify([
    currentYear?.id,
    values.studentId,
    values.concessionRequestId,
    concessionData?.data?.studentFeeStructureId || selectedAssignmentId,
  ]);
  const [displayContextSnapshot, setDisplayContextSnapshot] = useState<{
    scope: string;
    context: ConcessionRequestContext;
  } | null>(null);
  useEffect(() => {
    if (requestContext) {
      setDisplayContextSnapshot({ scope: contextScope, context: requestContext });
    }
  }, [contextScope, requestContext]);
  // Policy/type changes temporarily clear RTK Query's currentData. Keep the
  // same student's labels and document rules visible, without authorizing a
  // preview or command using the preceding eligibility response.
  const displayContext =
    requestContext ??
    (displayContextSnapshot?.scope === contextScope ? displayContextSnapshot.context : undefined);
  const hasResolvedAssignment = Boolean(
    requestContext?.studentFeeStructureId && !feeStructureFetching && !feeStructureIsError
  );

  const concessionTypesList = useMemo(
    () =>
      (displayContext?.concessionTypes || []).map((type) => ({
        ...type,
        id: type.concessionTypeId,
      })),
    [displayContext?.concessionTypes]
  );

  const concessionPoliciesList = useMemo(
    () => displayContext?.concessionPolicies || [],
    [displayContext?.concessionPolicies]
  );
  const selectedTypeBenefitBlocker = concessionTypesList.find(
    (type) => type.id === values.concessionTypeId
  )?.benefitBlocker;
  const selectedTypeBenefitBlockerMessage = concessionBenefitBlockerMessage(
    selectedTypeBenefitBlocker
  );
  const { setFieldError } = formik;
  useEffect(() => {
    if (values.concessionTypeId) {
      setFieldError('concessionTypeId', selectedTypeBenefitBlockerMessage);
    }
  }, [selectedTypeBenefitBlockerMessage, setFieldError, values.concessionTypeId]);

  const selectedPolicy = useMemo(
    () =>
      concessionPoliciesList.find(
        (policy) =>
          policy.concessionPolicyId === values.concessionPolicyId &&
          policy.concessionPolicyVersionId === values.concessionPolicyVersionId
      ),
    [concessionPoliciesList, values.concessionPolicyId, values.concessionPolicyVersionId]
  );

  useEffect(() => {
    if (
      !values.concessionTypeId ||
      values.concessionPolicyId ||
      concessionPoliciesList.length !== 1
    )
      return;
    const initialPolicy = concessionPoliciesList[0];
    setFieldValue('concessionPolicyId', initialPolicy.concessionPolicyId, false);
    setFieldValue('concessionPolicyVersionId', initialPolicy.concessionPolicyVersionId, false);
  }, [concessionPoliciesList, setFieldValue, values.concessionPolicyId, values.concessionTypeId]);

  const feeHeads: any[] = useMemo(
    () =>
      (displayContext?.feeHeads || []).map((item) => ({
        ...item,
        amount: item.eligibleOutstanding,
      })),
    [displayContext]
  );

  const noFeeStructureError =
    feeStructureIsError &&
    parseApiProblemDetail(feeStructureError).errorCode === FEE_STRUCTURE_ASSIGNMENT_REQUIRED;

  const setupRequirements: FinancePrerequisite[] = [];
  if (values.studentId && !feeStructureLoading && !feeStructureFetching) {
    if (noFeeStructureError) setupRequirements.push({ key: 'fee-assignment' });
    if (!isEditMode && hasResolvedAssignment) {
      const queryState = {
        isLoading: feeStructureLoading,
        isFetching: feeStructureFetching,
        isError: feeStructureIsError,
      };
      if (isFinancePrerequisiteMissing({ ...queryState, options: requestContext?.concessionTypes }))
        setupRequirements.push({ key: 'concession-type' });
      if (
        isFinancePrerequisiteMissing({ ...queryState, options: requestContext?.concessionPolicies })
      )
        setupRequirements.push({ key: 'concession-policy' });
    }
  }
  const hasMissingPrerequisites = setupRequirements.length > 0;
  useRefreshFinancePrerequisites(
    () => refetchRequestContext(),
    Boolean(values.studentId && currentYear?.id)
  );

  const previewRequest = useMemo(
    () => ({
      requestId: values.concessionRequestId || undefined,
      academicYearId: currentYear?.id || '',
      studentId: values.studentId,
      studentFeeStructureId: requestContext?.studentFeeStructureId,
      concessionPolicyId: values.concessionPolicyId,
      concessionPolicyVersionId: values.concessionPolicyVersionId,
      concessionTypeId: values.concessionTypeId,
      feeHeadConcessions:
        selectedPolicy?.valueSource === 'PolicyFixed'
          ? buildFeeHeadConcessions({
              concessionTypeId: values.concessionTypeId,
              selectedFeeHeads: values.selectedFeeHeads,
              valueEntries: values.valueEntries,
            })
          : [],
      dueFeeConcessions:
        selectedPolicy?.valueSource === 'RequestEnteredWithinLimits'
          ? buildDueFeeConcessions(
              {
                concessionTypeId: values.concessionTypeId,
                selectedFeeHeads: values.selectedFeeHeads,
                dueFeeEntries: values.dueFeeEntries,
              },
              requestContext
            )
          : [],
    }),
    // Evidence changes only affect document validation; they do not change the
    // financial preview. Eligibility and financial input changes still rerun it.
    [
      currentYear?.id,
      requestContext,
      selectedPolicy?.valueSource,
      values.concessionRequestId,
      values.studentId,
      values.concessionPolicyId,
      values.concessionPolicyVersionId,
      values.concessionTypeId,
      values.selectedFeeHeads,
      values.valueEntries,
      values.dueFeeEntries,
    ]
  );

  const hasInvalidInstallmentValues =
    Object.keys(
      validateConcessionInstallments(
        values.selectedFeeHeads[values.concessionTypeId] || [],
        values.dueFeeEntries,
        requestContext,
        selectedPolicy
      )
    ).length > 0;
  const previewReady =
    hasResolvedAssignment &&
    !selectedTypeBenefitBlocker &&
    !hasInvalidInstallmentValues &&
    Boolean(
      previewRequest.academicYearId &&
      previewRequest.studentId &&
      previewRequest.concessionPolicyId &&
      previewRequest.concessionPolicyVersionId &&
      previewRequest.concessionTypeId
    ) &&
    (selectedPolicy?.valueSource === 'PolicyFixed'
      ? previewRequest.feeHeadConcessions.length > 0
      : previewRequest.dueFeeConcessions.length > 0);

  useEffect(() => {
    const requestSequence = previewSequence.current + 1;
    previewSequence.current = requestSequence;
    setAuthoritativePreview(null);
    setPreviewError(null);
    if (!previewReady) {
      setPreviewLoading(false);
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setPreviewLoading(true);
      previewConcessionRequest(previewRequest)
        .unwrap()
        .then((response) => {
          if (requestSequence === previewSequence.current) {
            setAuthoritativePreview(response);
          }
        })
        .catch((error: unknown) => {
          if (requestSequence === previewSequence.current) setPreviewError(error);
        })
        .finally(() => {
          if (requestSequence === previewSequence.current) setPreviewLoading(false);
        });
    }, 400);
    return () => {
      window.clearTimeout(timer);
      previewSequence.current += 1;
    };
  }, [previewConcessionRequest, previewReady, previewRequest]);

  // -- Derived state for selected type / preview ----------------------------

  const selectedConcessionType = useMemo(
    () => concessionTypesList.find((ct: any) => ct.id === values.concessionTypeId),
    [concessionTypesList, values.concessionTypeId]
  );
  const selectedTypeRequirements = useMemo(
    () =>
      displayContext?.concessionTypes.find(
        (type) => type.concessionTypeId === values.concessionTypeId
      )?.documents || [],
    [displayContext, values.concessionTypeId]
  );
  const submittedDocumentIds = useMemo(() => {
    const block = values.concessionTypeDocuments?.find(
      (item: any) => item.concessionTypeId === values.concessionTypeId
    );
    return new Set(
      (block?.documents || []).filter((item: any) => item.url).map((item: any) => item.documentId)
    );
  }, [values.concessionTypeDocuments, values.concessionTypeId]);
  const missingRequiredDocuments = selectedTypeRequirements.filter(
    (requirement) => requirement.isRequired && !submittedDocumentIds.has(requirement.documentId)
  );
  const hasMissingRequiredDocuments = missingRequiredDocuments.length > 0;

  const selectedFeeHeadCount = (values.selectedFeeHeads[values.concessionTypeId] || []).length;
  const hasSelectedFeeHeads = selectedFeeHeadCount > 0;
  // -- Handlers --------------------------------------------------------------

  const handleSubmit = useCallback(() => {
    if (!isSaving && !adminConfirmation) formik.handleSubmit();
  }, [adminConfirmation, formik, isSaving]);

  const dismissAdminConfirmation = () => {
    if (!isSaving && confirmedAdminSnapshotRef.current === null) setAdminConfirmation(null);
  };

  const handleSaveDraft = useCallback(async () => {
    if (hasMissingPrerequisites) return;
    if (isSaving || draftSaveInFlight.current) return;
    if (selectedTypeBenefitBlocker) {
      setSubmitError(selectedTypeBenefitBlockerMessage || '');
      return;
    }
    setSubmitError(null);
    draftSaveInFlight.current = true;
    formik.setSubmitting(true);
    try {
      const validationErrors = await formik.validateForm();
      if (Object.keys(validationErrors).length > 0 || !hasResolvedAssignment || !requestContext) {
        formik.setTouched({
          boardId: true,
          mediumId: true,
          standardId: true,
          divisionId: true,
          studentId: true,
          concessionPolicyId: true,
          concessionPolicyVersionId: true,
          concessionTypeId: true,
        });
        shikshaMitraToast.error({
          message: validationErrors.dueFeeEntries
            ? 'Correct the invalid installment concession values before saving the draft.'
            : 'Select the student, concession policy, and concession type before saving.',
        });
        return;
      }

      const typeId = values.concessionTypeId;
      const docBlock = values.concessionTypeDocuments?.find(
        (item: any) => item.concessionTypeId === typeId
      );
      const documents = (docBlock?.documents || [])
        .filter((item: any) => item.url)
        .map((item: any) => ({ documentId: item.documentId, url: item.url, status: 1 as const }));
      const command: ConcessionDraftCommand = {
        academicYearId: currentYear?.id || '',
        studentId: values.studentId,
        studentFeeStructureId: requestContext.studentFeeStructureId,
        concessionPolicyId: values.concessionPolicyId,
        concessionPolicyVersionId: values.concessionPolicyVersionId,
        concessionTypeId: typeId,
        sourceRequestId: student?.sourceRequestId,
        remarks: values.remarks,
        feeHeadConcessions:
          selectedPolicy?.valueSource === 'PolicyFixed' ? buildFeeHeadConcessions(values) : [],
        dueFeeConcessions:
          selectedPolicy?.valueSource === 'RequestEnteredWithinLimits'
            ? buildDueFeeConcessions(values, requestContext)
            : [],
        documents,
      };

      try {
        if (values.concessionRequestId) {
          await updateConcessionRequest({
            ...command,
            concessionRequestId: values.concessionRequestId,
            concurrencyStamp: values.concurrencyStamp,
            idempotencyKey: getCommandKey('update-draft'),
          }).unwrap();
          clearCommandKey('update-draft');
        } else {
          await createConcessionDraft({
            ...command,
            idempotencyKey: getCommandKey('create-draft'),
          }).unwrap();
          clearCommandKey('create-draft');
        }
        shikshaMitraToast.success({ message: 'Concession request saved as a draft.' });
        onClose(null, true);
      } catch (error: any) {
        const message = concessionErrorMessage(error, 'Could not save the concession draft.');
        setSubmitError(message);
        shikshaMitraToast.error({ message });
        if (
          ['Finance:Concession:010010', 'Finance:Concession:010034'].includes(
            parseApiProblemDetail(error).errorCode || ''
          )
        ) {
          refetchRequestContext();
        }
      }
    } finally {
      draftSaveInFlight.current = false;
      formik.setSubmitting(false);
    }
  }, [
    clearCommandKey,
    createConcessionDraft,
    currentYear?.id,
    formik,
    getCommandKey,
    hasResolvedAssignment,
    hasMissingPrerequisites,
    isSaving,
    onClose,
    requestContext,
    refetchRequestContext,
    selectedPolicy?.valueSource,
    selectedTypeBenefitBlocker,
    selectedTypeBenefitBlockerMessage,
    student?.sourceRequestId,
    updateConcessionRequest,
    values,
  ]);

  const handleFeeHeadToggle = useCallback(
    (concessionTypeId: string, feeHeadId: string) => {
      const current = values.selectedFeeHeads[concessionTypeId] || [];
      const updated = current.includes(feeHeadId)
        ? current.filter((id) => id !== feeHeadId)
        : [...current, feeHeadId];
      setFieldValue('selectedFeeHeads', {
        ...values.selectedFeeHeads,
        [concessionTypeId]: updated,
      });
    },
    [values.selectedFeeHeads, setFieldValue]
  );

  const handleSaveDocs = useCallback(
    (concessionId: string, newDocs: any[]) => {
      const payload = [...(values.concessionTypeDocuments || [])];
      const idx = payload.findIndex((d: any) => d.concessionTypeId === concessionId);
      const docs = newDocs.map((d) => ({
        documentId: d.documentId,
        url: d.url,
        status: d.status,
        fileName: d.fileName,
      }));
      if (idx === -1) payload.push({ concessionTypeId: concessionId, documents: docs });
      else payload[idx] = { ...payload[idx], documents: docs };
      setFieldValue('concessionTypeDocuments', payload);
    },
    [values.concessionTypeDocuments, setFieldValue]
  );

  const getSubmittedDocs = useCallback(
    (concessionId: string) => {
      const block = values.concessionTypeDocuments?.find(
        (d: any) => d.concessionTypeId === concessionId
      );
      return (block?.documents || []).map((d: any) => ({
        documentId: d.documentId,
        url: d.url,
        status: d.status,
        fileName: d.fileName,
      }));
    },
    [values.concessionTypeDocuments]
  );
  // -- Side effects ----------------------------------------------------------

  useEffect(() => {
    const yearBoards = (currentYear?.boards || []).filter(
      (board: any) => !scopeOptions || scopeOptions.some((option) => option.boardId === board.id)
    );
    setBoards(yearBoards);
    if (yearBoards.length > 0) {
      if (!values.boardId || !yearBoards.some((board: any) => board.id === values.boardId)) {
        const firstBoard = yearBoards[0];
        setFieldValue('boardId', firstBoard.id);
        const firstMedium =
          firstBoard?.educationMediums?.find(
            (medium: any) =>
              !scopeOptions ||
              scopeOptions.some(
                (option) => option.boardId === firstBoard.id && option.mediumId === medium.id
              )
          )?.id ?? '';
        setFieldValue('mediumId', firstMedium);
      } else if (
        !values.mediumId ||
        (scopeOptions &&
          !scopeOptions.some(
            (option) => option.boardId === values.boardId && option.mediumId === values.mediumId
          ))
      ) {
        const board = yearBoards.find((b: any) => b.id === values.boardId);
        const firstMedium =
          board?.educationMediums?.find(
            (medium: any) =>
              !scopeOptions ||
              scopeOptions.some(
                (option) => option.boardId === board.id && option.mediumId === medium.id
              )
          )?.id ?? '';
        setFieldValue('mediumId', firstMedium);
      }
    }
  }, [currentYear, scopeOptions, values.boardId, values.mediumId, setFieldValue]);

  useEffect(() => {
    const board = boards.find((b: any) => b.id === values.boardId);
    setMediums(
      (board?.educationMediums || []).filter(
        (medium: any) =>
          !scopeOptions ||
          scopeOptions.some(
            (option) => option.boardId === values.boardId && option.mediumId === medium.id
          )
      )
    );
  }, [values.boardId, boards, scopeOptions]);

  useEffect(() => {
    setAllDivisions(
      (scopedClasses.find((cls: any) => cls.id === values.standardId)?.divisions || []).filter(
        (division: any) =>
          !scopeOptions ||
          scopeOptions.some(
            (option) => option.standardId === values.standardId && option.divisionId === division.id
          )
      )
    );
  }, [values.standardId, scopedClasses, scopeOptions]);

  // -- Render ----------------------------------------------------------------

  if (isEditMode && isConcessionLoadError && editSnapshot?.id !== editData?.id) {
    return (
      <Stack spacing={1.5} sx={{ p: { xs: 1.5, sm: 2 } }}>
        <Alert
          severity="error"
          action={
            <Button
              size="small"
              onClick={() => refetchConcessionData()}
              disabled={isFetchingConcession}
            >
              Retry
            </Button>
          }
        >
          {concessionErrorMessage(
            concessionLoadError,
            'Could not load the concession request. Retry to load its latest details.'
          )}
        </Alert>
      </Stack>
    );
  }

  if (isEditMode && editSnapshot?.id !== editData?.id) {
    return (
      <Stack spacing={1.5} sx={{ p: { xs: 1.5, sm: 2 }, height: '100%', overflow: 'auto' }}>
        {/* Student Information skeleton */}
        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2 }}>
          <Stack direction="row" alignItems="center" gap={1} mb={1.5}>
            <Skeleton variant="rounded" width={36} height={36} />
            <Box>
              <Skeleton variant="text" width={140} height={20} />
            </Box>
          </Stack>
          <Grid container spacing={2}>
            {[...Array(4)].map((_, i) => (
              <Grid size={{ xs: 12, sm: 6 }} key={i}>
                <Skeleton variant="rounded" height={40} sx={{ borderRadius: 1 }} />
              </Grid>
            ))}
            <Grid size={{ xs: 12 }}>
              <Skeleton variant="rounded" height={40} sx={{ borderRadius: 1 }} />
            </Grid>
          </Grid>
        </Paper>

        {/* Concession Details skeleton */}
        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2 }}>
          <Stack direction="row" alignItems="center" gap={1} mb={1.5}>
            <Skeleton variant="rounded" width={36} height={36} />
            <Box>
              <Skeleton variant="text" width={140} height={20} />
            </Box>
          </Stack>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Skeleton variant="rounded" height={40} sx={{ borderRadius: 1 }} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Skeleton variant="rounded" height={60} sx={{ borderRadius: 1 }} />
            </Grid>
          </Grid>
        </Paper>

        {/* Fee Head Mapping skeleton */}
        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2 }}>
          <Stack direction="row" alignItems="center" gap={1} mb={1.5}>
            <Skeleton variant="rounded" width={36} height={36} />
            <Box>
              <Skeleton variant="text" width={130} height={20} />
            </Box>
          </Stack>
          <Grid container spacing={1}>
            {[...Array(8)].map((_, i) => (
              <Grid size={{ xs: 6, sm: 4, md: 3 }} key={i}>
                <Skeleton variant="rounded" height={52} sx={{ borderRadius: 1 }} />
              </Grid>
            ))}
          </Grid>
        </Paper>
      </Stack>
    );
  }

  return (
    <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!isSaving && !adminConfirmation) formik.handleSubmit(event);
        }}
        style={{ height: '100%' }}
      >
        <Box display="flex" flexDirection="column" height="100%" minHeight={0}>
          <FormBusyRegion
            fillContent
            flattenFieldset
            busy={isSaving}
            showOverlay={!adminConfirmation}
            label="Saving concession request…"
          >
            <Scrollbar fillContent ariaLabel="Concession request form fields" sx={{ flex: 1 }}>
              <Box
                sx={{
                  p: 1.5,
                  containerType: 'inline-size',
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  '& .MuiCard-root': { boxShadow: 'none' },
                }}
              >
                <Grid
                  container
                  spacing={1.5}
                  sx={
                    hasMissingPrerequisites
                      ? { flex: 1, flexDirection: 'column', flexWrap: 'nowrap' }
                      : undefined
                  }
                >
                  {/* 1. Student Information */}
                  <Grid size={{ xs: 12 }}>
                    <FormSectionCard
                      descriptionTooltip={
                        isEditMode
                          ? 'Student information cannot be changed when updating a concession request.'
                          : 'Select the board, medium, class, division, and student for this request.'
                      }
                      icon="solar:users-group-rounded-bold-duotone"
                      title="Student Information"
                      titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
                      iconContainerSize={28}
                      contentSpacing={1.25}
                      sx={{ p: 1.5 }}
                    >
                      <Grid container spacing={1.5}>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                          <ShakingTextField error={!!(touched.boardId && errors.boardId)}>
                            <CustomSelect
                              size="small"
                              label="Board"
                              name="boardId"
                              required
                              onBlur={() => setFieldTouched('boardId', true)}
                              options={boards}
                              labelKey="name"
                              valueKey="id"
                              value={values.boardId}
                              disabled={isEditMode}
                              formControlProps={{ disabled: isEditMode }}
                              onChange={(val) => {
                                const board = boards.find((b) => b.id === val);
                                setFieldValue('boardId', val);
                                setFieldTouched('boardId', false);
                                setFieldValue('boardName', board?.name || '');
                                setFieldValue('mediumId', '');
                                setFieldValue('mediumName', '');
                                setFieldValue('standardId', '');
                                setFieldValue('standardName', '');
                                setFieldValue('divisionId', '');
                                setFieldValue('divisionName', '');
                                setFieldValue('studentId', '');
                                setFieldValue('studentName', '');
                                setFieldValue('selectedStudent', null);
                              }}
                              error={!!errors.boardId && touched.boardId}
                              helperText={
                                ((touched.boardId && errors.boardId) as string) || undefined
                              }
                            />
                          </ShakingTextField>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                          <ShakingTextField error={!!(touched.mediumId && errors.mediumId)}>
                            <CustomSelect
                              size="small"
                              label="Medium"
                              name="mediumId"
                              required
                              onBlur={() => setFieldTouched('mediumId', true)}
                              disabled={isEditMode || !values.boardId}
                              formControlProps={{ disabled: isEditMode || !values.boardId }}
                              options={mediums}
                              labelKey="name"
                              valueKey="id"
                              value={values.mediumId}
                              onChange={(val) => {
                                const medium = mediums.find((m) => m.id === val);
                                setFieldValue('mediumId', val);
                                setFieldTouched('mediumId', false);
                                setFieldValue('mediumName', medium?.name || '');
                                setFieldValue('standardId', '');
                                setFieldValue('standardName', '');
                                setFieldValue('divisionId', '');
                                setFieldValue('divisionName', '');
                                setFieldValue('studentId', '');
                                setFieldValue('studentName', '');
                                setFieldValue('selectedStudent', null);
                              }}
                              error={!!errors.mediumId && touched.mediumId}
                              helperText={
                                ((touched.mediumId && errors.mediumId) as string) || undefined
                              }
                            />
                          </ShakingTextField>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                          <ShakingTextField error={!!(touched.standardId && errors.standardId)}>
                            <CustomSelect
                              size="small"
                              label="Class"
                              name="standardId"
                              required
                              onBlur={() => setFieldTouched('standardId', true)}
                              disabled={isEditMode || !values.mediumId}
                              formControlProps={{ disabled: isEditMode || !values.mediumId }}
                              options={scopedClasses}
                              isLoading={classLoading}
                              labelKey="name"
                              valueKey="id"
                              value={values.standardId}
                              onChange={(val) => {
                                const standard = scopedClasses.find((c: any) => c.id === val);
                                setFieldValue('standardId', val);
                                setFieldTouched('standardId', false);
                                setFieldValue('standardName', standard?.name || '');
                                setFieldValue('divisionId', '');
                                setFieldValue('divisionName', '');
                                setFieldValue('studentId', '');
                                setFieldValue('studentName', '');
                                setFieldValue('selectedStudent', null);
                              }}
                              error={!!errors.standardId && touched.standardId}
                              helperText={
                                ((touched.standardId && errors.standardId) as string) || undefined
                              }
                            />
                          </ShakingTextField>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                          <ShakingTextField error={!!(touched.divisionId && errors.divisionId)}>
                            <CustomSelect
                              size="small"
                              label="Division"
                              name="divisionId"
                              required
                              onBlur={() => setFieldTouched('divisionId', true)}
                              disabled={isEditMode || !values.standardId}
                              formControlProps={{ disabled: isEditMode || !values.standardId }}
                              options={allDivisions}
                              labelKey="name"
                              valueKey="id"
                              value={values.divisionId}
                              onChange={(val) => {
                                const division = allDivisions.find((d) => d.id === val);
                                setFieldValue('divisionId', val);
                                setFieldTouched('divisionId', false);
                                setFieldValue('divisionName', division?.name || '');
                                setFieldValue('studentId', '');
                                setFieldValue('studentName', '');
                                setFieldValue('selectedStudent', null);
                              }}
                              error={!!errors.divisionId && touched.divisionId}
                              helperText={
                                ((touched.divisionId && errors.divisionId) as string) || undefined
                              }
                            />
                          </ShakingTextField>
                        </Grid>
                        <Grid size={{ xs: 12 }}>
                          <ShakingTextField error={!!(touched.studentId && errors.studentId)}>
                            <PaginatedSearchSelect<StudentOption>
                              key={`${studentSearchScope}:${isEditMode}`}
                              label="Student"
                              name="studentId"
                              required
                              size="small"
                              minChars={1}
                              debounceMs={350}
                              fetchOptions={fetchStudentOptions}
                              placeholder="Search students"
                              noOptionsText="No students found"
                              fullWidth
                              disabled={isEditMode || !values.divisionId}
                              filterOptions={(options) => options}
                              value={
                                values.selectedStudent ||
                                (values.studentId
                                  ? { studentId: values.studentId, name: values.studentName }
                                  : null)
                              }
                              isOptionEqualToValue={(option, value) =>
                                option.studentId === value.studentId
                              }
                              onChange={(_e, value) => {
                                setSelectedAssignmentId('');
                                setFieldValue('studentId', value?.studentId || '');
                                setFieldTouched('studentId', false);
                                setFieldValue('studentName', value?.name || '');
                                setFieldValue('selectedStudent', value || null);
                                setFieldValue('concessionPolicyId', '');
                                setFieldValue('concessionPolicyVersionId', '');
                                setFieldValue('dueFeeEntries', {});
                              }}
                              getOptionLabel={(option) => option.name || ''}
                              getOptionKey={(option) => option.studentId}
                              renderOption={({ key, ...optionProps }, option) => (
                                <li key={key} {...optionProps}>
                                  <Stack sx={{ minWidth: 0 }}>
                                    <Typography variant="body2">{option.name}</Typography>
                                    {(option.grNo != null || option.rollNo != null) && (
                                      <Typography variant="caption" color="text.secondary">
                                        {[
                                          option.grNo != null ? `GR: ${option.grNo}` : null,
                                          option.rollNo != null
                                            ? `Roll no.: ${option.rollNo}`
                                            : null,
                                        ]
                                          .filter(Boolean)
                                          .join(' · ')}
                                      </Typography>
                                    )}
                                  </Stack>
                                </li>
                              )}
                              onBlur={formik.handleBlur}
                              error={!!errors.studentId && touched.studentId}
                              helperText={
                                ((touched.studentId && errors.studentId) as string) || undefined
                              }
                            />
                          </ShakingTextField>
                        </Grid>
                      </Grid>
                    </FormSectionCard>
                  </Grid>
                  {requestContext?.assignmentSelectionRequired && (
                    <Grid size={{ xs: 12 }}>
                      <FormSectionCard
                        descriptionTooltip="Choose the fee assignment whose dues this concession will apply to."
                        icon="solar:bill-list-bold-duotone"
                        title="Fee assignment"
                      >
                        <CustomSelect
                          size="small"
                          label="Fee assignment *"
                          options={requestContext.assignments.map((assignment) => ({
                            ...assignment,
                            displayName: `${assignment.feeStructureName} (${new Date(
                              assignment.chargeStartDate
                            ).toLocaleDateString('en-IN')} – ${new Date(
                              assignment.chargeEndDate
                            ).toLocaleDateString('en-IN')})`,
                          }))}
                          labelKey="displayName"
                          valueKey="studentFeeStructureId"
                          value={selectedAssignmentId}
                          onChange={(value) => {
                            setSelectedAssignmentId(String(value));
                            setFieldValue('concessionPolicyId', '');
                            setFieldValue('concessionPolicyVersionId', '');
                            setFieldValue('concessionTypeId', '');
                            setFieldValue('selectedFeeHeads', {});
                            setFieldValue('valueEntries', {});
                            setFieldValue('dueFeeEntries', {});
                            setFieldValue('concessionTypeDocuments', []);
                          }}
                        />
                      </FormSectionCard>
                    </Grid>
                  )}
                  {/* Fee structure loading skeleton */}
                  {values.studentId && feeStructureLoading && (
                    <Grid size={{ xs: 12 }}>
                      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2 }}>
                        <Stack direction="row" alignItems="center" gap={1} mb={1.5}>
                          <Skeleton variant="rounded" width={36} height={36} />
                          <Box>
                            <Skeleton variant="text" width={160} height={20} />
                          </Box>
                        </Stack>
                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, md: 6 }}>
                            <Skeleton variant="rounded" height={40} sx={{ borderRadius: 1 }} />
                          </Grid>
                          <Grid size={{ xs: 12 }}>
                            <Skeleton variant="rounded" height={60} sx={{ borderRadius: 1 }} />
                          </Grid>
                        </Grid>
                      </Paper>
                    </Grid>
                  )}

                  {/* No Fee Structure assigned alert */}
                  {hasMissingPrerequisites && (
                    <Grid size={{ xs: 12 }} sx={{ flex: 1, display: 'flex' }}>
                      <FinancePrerequisiteState
                        requirements={setupRequirements}
                        onRefresh={() => refetchRequestContext()}
                      />
                    </Grid>
                  )}

                  {previewIsError && previewReady && (
                    <Grid size={{ xs: 12 }}>
                      <Alert severity="error">
                        {concessionErrorMessage(
                          previewError,
                          'The server could not calculate this concession. Review the selected heads and values.'
                        )}
                      </Alert>
                    </Grid>
                  )}

                  {values.studentId && !feeStructureLoading && !hasMissingPrerequisites && (
                    <Grid size={{ xs: 12 }}>
                      <ConcessionRequestWorkspace
                        key={`${values.studentId}:${values.concessionPolicyVersionId}:${
                          values.concessionTypeId
                        }`}
                        policyRetryAction={
                          feeStructureIsError && (
                            <Button
                              type="button"
                              size="small"
                              variant="contained"
                              color="inherit"
                              disabled={isSaving}
                              aria-label="Retry loading policies"
                              startIcon={<Iconify icon={GlobalIcons.refresh} />}
                              onClick={() => refetchRequestContext()}
                              sx={{
                                '&:not(.Mui-disabled)': {
                                  bgcolor: 'common.black',
                                  color: 'common.white',
                                  '&:hover': { bgcolor: 'grey.800' },
                                },
                              }}
                            >
                              Retry
                            </Button>
                          )
                        }
                        policyFields={
                          <Stack spacing={1}>
                            <ConcessionPolicyFields
                              policies={concessionPoliciesList}
                              types={
                                isEditMode &&
                                values.concessionTypeId &&
                                !concessionTypesList.some(
                                  (type) => type.id === values.concessionTypeId
                                )
                                  ? [
                                      ...concessionTypesList,
                                      {
                                        id: values.concessionTypeId,
                                        name: concessionData?.data?.concessionTypeName || '',
                                      },
                                    ]
                                  : concessionTypesList
                              }
                              policyVersionId={values.concessionPolicyVersionId}
                              typeId={values.concessionTypeId}
                              onPolicyChange={(policy) => {
                                setFieldValue(
                                  'concessionPolicyId',
                                  policy?.concessionPolicyId || ''
                                );
                                setFieldValue(
                                  'concessionPolicyVersionId',
                                  policy?.concessionPolicyVersionId || ''
                                );
                                setFieldValue('selectedFeeHeads', {});
                                setFieldValue('valueEntries', {});
                                setFieldValue('dueFeeEntries', {});
                              }}
                              onTypeChange={(id) => {
                                setFieldValue('concessionTypeId', id);
                                setFieldValue('concessionTypeDocuments', []);
                                setFieldValue('selectedFeeHeads', {});
                                setFieldValue('valueEntries', {});
                                setFieldValue('dueFeeEntries', {});
                              }}
                              onPolicyBlur={() => setFieldTouched('concessionPolicyId', true)}
                              onTypeBlur={() => setFieldTouched('concessionTypeId', true)}
                              policyDisabled={isSaving || feeStructureFetching || !displayContext}
                              typeDisabled={isSaving || isEditMode || feeStructureFetching}
                              policyError={Boolean(
                                (touched.concessionPolicyId || formik.submitCount > 0) &&
                                errors.concessionPolicyId
                              )}
                              typeError={Boolean(
                                selectedTypeBenefitBlocker ||
                                ((touched.concessionTypeId || formik.submitCount > 0) &&
                                  errors.concessionTypeId)
                              )}
                              policyHelperText={
                                feeStructureIsError
                                  ? 'Could not load concession policies. Retry or check the student fee assignment.'
                                  : !displayContext
                                    ? 'Select the student fee assignment to continue.'
                                    : concessionPoliciesList.length === 0
                                      ? 'No active concession policy for this academic year.'
                                      : touched.concessionPolicyId || formik.submitCount > 0
                                        ? errors.concessionPolicyId
                                        : undefined
                              }
                              typeHelperText={
                                selectedTypeBenefitBlockerMessage ||
                                (touched.concessionTypeId || formik.submitCount > 0
                                  ? errors.concessionTypeId
                                  : undefined)
                              }
                            />
                          </Stack>
                        }
                        feeHeads={
                          feeHeads.length > 0
                            ? feeHeads
                            : isEditMode
                              ? (concessionData?.data?.feeHeadConcessions || []).map(
                                  (head: any) => ({
                                    feeHeadId: head.feeHeadId,
                                    feeHeadName: head.feeHeadName,
                                    amount: head.annualBaseAmount ?? head.amount ?? 0,
                                  })
                                )
                              : []
                        }
                        installments={requestContext?.eligibleDueFees || []}
                        selectedIds={values.selectedFeeHeads[values.concessionTypeId] || []}
                        onToggle={(id) => handleFeeHeadToggle(values.concessionTypeId, id)}
                        policy={selectedPolicy}
                        preview={authoritativePreview}
                        loading={previewLoading}
                        missingDocumentNames={missingRequiredDocuments.map(
                          (document) => document.documentName
                        )}
                        feeSelectionMessage={
                          !values.concessionPolicyId ? (
                            <Typography color="text.secondary" variant="body2">
                              Select a concession policy to load eligible fees.
                            </Typography>
                          ) : !values.concessionTypeId ? (
                            <Typography color="text.secondary" variant="body2">
                              Select a concession type to map fee heads.
                            </Typography>
                          ) : feeStructureFetching && !isSaving ? (
                            <FinanceFormSkeleton label="Loading eligible installments">
                              <FinanceSkeletonRows columns={3} />
                            </FinanceFormSkeleton>
                          ) : feeHeads.length === 0 &&
                            !(isEditMode && concessionData?.data?.feeHeadConcessions?.length) ? (
                            <Alert severity="error">
                              {requestContext?.blockers?.[0] ||
                                'No outstanding fee heads are eligible for this policy and fee assignment.'}
                            </Alert>
                          ) : undefined
                        }
                        valueFields={
                          values.concessionTypeId &&
                          hasSelectedFeeHeads &&
                          selectedPolicy?.valueSource === 'PolicyFixed' ? (
                            <Box>
                              <ValueEntryStep
                                compact
                                showPolicyFixedDetails={false}
                                formik={{
                                  ...formik,
                                  values: {
                                    ...formik.values,
                                    concessionTypeIds: [formik.values.concessionTypeId],
                                  },
                                }}
                                concessionTypes={concessionTypesList}
                                requestContext={requestContext}
                                policy={selectedPolicy}
                                preview={authoritativePreview ?? undefined}
                              />
                            </Box>
                          ) : undefined
                        }
                        renderFeeValueFields={
                          selectedPolicy?.valueSource === 'RequestEnteredWithinLimits'
                            ? (feeHeadId) => (
                                <RequestEnteredInstallments
                                  formik={formik}
                                  requestContext={requestContext}
                                  policy={selectedPolicy}
                                  feeHeadId={feeHeadId}
                                />
                              )
                            : undefined
                        }
                        documents={
                          values.concessionTypeId ? (
                            <ConcessionDocumentList
                              concessionId={values.concessionTypeId}
                              concessionName={selectedConcessionType?.name || ''}
                              submittedDocuments={getSubmittedDocs(values.concessionTypeId)}
                              onSave={(newDocs) => handleSaveDocs(values.concessionTypeId, newDocs)}
                              requirements={selectedTypeRequirements}
                              canUpload={canUploadDocuments}
                              canView={canViewDocuments}
                            />
                          ) : undefined
                        }
                      />
                    </Grid>
                  )}
                </Grid>
              </Box>
            </Scrollbar>
          </FormBusyRegion>

          {/* ── Sticky Action Bar ── */}
          <Box
            sx={{
              flexShrink: 0,
              bgcolor: 'background.paper',
              borderTop: '1px solid',
              borderColor: 'divider',
              backdropFilter: 'blur(12px)',
              px: { xs: 2, md: 3 },
              py: 1.5,
            }}
          >
            {isAdminCreator && !adminCanApprove && (
              <Alert severity="error" sx={{ mb: 1 }}>
                Approve permission is required to submit an automatically approved concession.
              </Alert>
            )}
            {submitError && !adminConfirmation && (
              <Alert severity="error" sx={{ mb: 1 }}>
                {submitError}
              </Alert>
            )}
            <Box
              display="flex"
              alignItems="center"
              justifyContent="flex-end"
              flexWrap="wrap"
              gap={1}
            >
              <Stack
                direction="row"
                spacing={1.5}
                useFlexGap
                flexWrap="wrap"
                justifyContent="flex-end"
              >
                {canSaveDraft && (
                  <LoadingButton
                    type="button"
                    variant="outlined"
                    size="small"
                    loading={!adminConfirmation && (createDraftLoading || updateLoading)}
                    disabled={
                      hasMissingPrerequisites ||
                      !hasResolvedAssignment ||
                      Boolean(selectedTypeBenefitBlocker) ||
                      formik.isSubmitting ||
                      createLoading ||
                      submitLoading ||
                      createDraftLoading ||
                      updateLoading
                    }
                    startIcon={<Iconify icon="solar:diskette-bold" />}
                    onClick={handleSaveDraft}
                  >
                    Save draft
                  </LoadingButton>
                )}
                {canSubmit && (
                  <LoadingButton
                    type="button"
                    variant="contained"
                    size="small"
                    disabled={
                      createLoading ||
                      createDraftLoading ||
                      formik.isSubmitting ||
                      submitLoading ||
                      updateLoading ||
                      previewLoading ||
                      !previewReady ||
                      !authoritativePreview ||
                      previewIsError ||
                      hasInvalidInstallmentValues ||
                      hasMissingRequiredDocuments ||
                      hasMissingPrerequisites ||
                      !hasResolvedAssignment
                    }
                    startIcon={<Iconify icon={GlobalIcons.submit} />}
                    loading={
                      !adminConfirmation &&
                      (formik.isSubmitting ||
                        createLoading ||
                        submitLoading ||
                        updateLoading ||
                        previewLoading)
                    }
                    onClick={handleSubmit}
                  >
                    {isAdminCreator ? 'Submit and approve' : 'Submit for approval'}
                  </LoadingButton>
                )}
              </Stack>
            </Box>
          </Box>
        </Box>
        <CustomDialog
          open={adminConfirmation !== null}
          title={
            <Stack component="span" direction="row" alignItems="center" spacing={1}>
              <Iconify icon="mdi:alert-outline" color="warning.main" sx={{ flexShrink: 0 }} />
              <Box component="span">Submit and Approve Concession?</Box>
            </Stack>
          }
          maxWidth="sm"
          paperProps={{
            sx: { '& > #dialog-form': { height: 'auto !important', flex: '0 1 auto' } },
          }}
          hasForm={false}
          guardUnsavedChanges={false}
          disableClose={isSaving}
          handleClose={dismissAdminConfirmation}
        >
          <DialogScrollContent scrollBarProps={{ sx: { flexGrow: 0 } }}>
            <Stack spacing={2.5}>
              <Box
                component="dl"
                sx={{
                  m: 0,
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '140px minmax(0, 1fr)' },
                  columnGap: 2,
                  rowGap: { xs: 0.5, sm: 1.5 },
                }}
              >
                {[
                  ['Student', adminConfirmation?.studentName || 'Selected student'],
                  ['Academic year', currentYear?.name || '—'],
                  ['Concession type', adminConfirmation?.concessionType || '—'],
                  ['Policy', adminConfirmation?.policyName || '—'],
                  ['Concession amount', formatNumber(adminConfirmation?.amount ?? 0, 'INR')],
                ].map(([label, value]) => (
                  <React.Fragment key={label}>
                    <Typography component="dt" variant="body2" color="text.secondary">
                      {label}
                    </Typography>
                    <Typography
                      component="dd"
                      variant="body2"
                      sx={{
                        m: 0,
                        mb: { xs: 1, sm: 0 },
                        fontWeight: label === 'Concession amount' ? 700 : 500,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {value}
                    </Typography>
                  </React.Fragment>
                ))}
              </Box>
              <Stack spacing={1}>
                <Typography variant="body2">
                  Confirming will automatically approve this request and update the student’s dues
                  immediately.
                </Typography>
                {adminConfirmation?.autoCreateRefund && (
                  <Typography variant="body2" color="text.secondary">
                    Any refund generated by this approval will be approved automatically. Staff
                    record the payout in Refunds.
                  </Typography>
                )}
              </Stack>
              {submitError && <Alert severity="error">{submitError}</Alert>}
            </Stack>
          </DialogScrollContent>
          <DialogActions
            sx={{ p: 2, borderTop: 1, borderColor: 'divider', flexWrap: 'wrap', rowGap: 1 }}
          >
            <Button
              type="button"
              size="small"
              variant="outlined"
              color="inherit"
              autoFocus
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              disabled={isSaving}
              onClick={dismissAdminConfirmation}
            >
              Keep editing
            </Button>
            <LoadingButton
              size="small"
              startIcon={<Iconify icon={GlobalIcons.submit} />}
              type="button"
              variant="contained"
              loading={isSaving}
              loadingPosition="start"
              onClick={async () => {
                if (!adminConfirmation || isSaving || confirmedAdminSnapshotRef.current !== null)
                  return;
                confirmedAdminSnapshotRef.current = adminConfirmation.snapshot;
                try {
                  await formik.submitForm();
                } finally {
                  confirmedAdminSnapshotRef.current = null;
                }
              }}
            >
              Submit and approve
            </LoadingButton>
          </DialogActions>
        </CustomDialog>
      </form>
    </BackPopUpChecked>
  );
};

export default ConcessionRequestForm;
