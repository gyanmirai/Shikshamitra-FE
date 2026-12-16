'use client';

import type {
  StructureLine,
  StructureRecord,
  StructurePreview,
  StructureCandidate,
} from 'src/redux/finance/feeStructureWorkspace';

import { getIn } from 'formik';
import { createPortal } from 'react-dom';
import { LoadingButton } from '@mui/lab';
import { uuidv4 } from 'src/utils/uuidv4';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import { financeSettingNameSchema } from 'src/utils/finance-name';
import { useRef, useMemo, useState, useEffect, useLayoutEffect } from 'react';
import { FinanceLifecycleImpact } from '../../components/FinanceLifecycleImpact';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { getStorage, setStorage } from 'src/hooks/use-local-storage';
import { Box, Stack, Alert, Button, Typography, useMediaQuery } from '@mui/material';
import { useResponsive } from 'src/hooks/use-responsive';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { FeeStructureLockStatusType } from 'src/enums/finance-fee-structure-status';
import { FeeStructureFormSkeleton } from 'src/screens/finance/components/FinanceFormSkeletons';
import FinancePrerequisiteState from 'src/screens/finance/components/FinancePrerequisiteState';
import { useDeleteClassWiseFeeStructureMutation } from 'src/redux/finance/financeFeeStructure';
import FinanceFormSkeleton, {
  FinanceSkeletonRows,
} from 'src/screens/finance/components/FinanceFormSkeleton';
import RefundPolicyDrawer from 'src/screens/finance/policies/components/RefundPolicyDrawer';
import ProrationPolicyDrawer from 'src/screens/finance/policies/components/ProrationPolicyDrawer';
import CollectionPolicyDrawer from 'src/screens/finance/policies/components/CollectionPolicyDrawer';
import {
  useReviseStructureMutation,
  usePreviewStructureMutation,
  usePublishStructureMutation,
  useSaveStructureDraftMutation,
} from 'src/redux/finance/feeStructureWorkspace';

import { AttachedPolicyImpactDialog } from './PolicyImpactDialog';
import { policyImpactRows, refundPolicyMatchesHeads } from '../policyImpactModel';
import FeeStructureHeadsStep from './FeeStructureHeadsStep';
import FeeStructureReviewStep from './FeeStructureReviewStep';
import StructureScheduleDialog from './StructureScheduleDialog';
import FeeStructurePoliciesStep from './FeeStructurePoliciesStep';
import useFeeStructureLookups from '../hooks/useFeeStructureLookups';
import useFeeStructureWorkspaceForm from '../hooks/useFeeStructureWorkspaceForm';
import { getFinanceSettingErrorMessage } from '../../components/finance-setting-error';
import { structurePublicationPrerequisites } from '../../components/financeSetupPrerequisites';
import {
  amountError,
  defaultPolicy,
  structureError,
  paymentTermError,
  structureCandidate,
  structurePolicyError,
  buildStructureChanges,
  duplicateStructureNameError,
  feeStructureNameMaxLength,
  feeStructureNameLengthError,
  unchangedRevisionFeeHeadsError,
} from '../feeStructureModel';

import type { IClassWiseFeeStructureCard } from '../type';
import type { StructurePolicyFamily } from '../feeStructureModel';

interface Props {
  initialData: IClassWiseFeeStructureCard;
  persistedStructures?: { id: string; name: string; revisionRootId?: string }[];
  index: number;
  viewOnly?: boolean;
  isActive?: boolean;
  onSaved?: (saved: IClassWiseFeeStructureCard) => void;
  onPublished?: (name: string) => void;
  onRevisionReady?: (revision: StructureRecord) => void;
  onDeleted?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
  onLoadingChange?: (loading: boolean) => void;
  onNameChange?: (name: string) => void;
  actionsContainer?: HTMLElement | null;
  actionsInList?: boolean;
  classDefaultAction?: React.ReactNode;
}
const workflowSteps = ['Fee heads & terms', 'Policies', 'Review & publish'];
const viewSteps = ['Fee heads & terms', 'Policies', 'Review'];
const workflowKeys = ['heads', 'policies', 'review'];
const requiresRefundPolicy = (record?: StructureRecord) =>
  !record?.previousRevisionId || !!(record.refundPolicyId || record.refundPolicyVersionId);
const policyDrawers = {
  collection: CollectionPolicyDrawer,
  refund: RefundPolicyDrawer,
  proration: ProrationPolicyDrawer,
};
const families: {
  key: StructurePolicyFamily;
  label: string;
  description: string;
  empty: string;
}[] = [
  {
    key: 'collection',
    label: 'Collection Policy',
    description:
      'Late fees and waivers apply to matching heads. Collection controls stay at structure level.',
    empty: 'Not attached',
  },
  {
    key: 'refund',
    label: 'Refund Policy',
    description:
      'Defines eligibility for matching heads. Attaching a policy does not approve a refund.',
    empty: 'Not attached',
  },
  {
    key: 'proration',
    label: 'Proration Policy',
    description: 'Choose a Proration Policy for this fee structure.',
    empty: 'Select a Proration Policy',
  },
];

export default function FeeStructureWorkspaceCard({
  initialData,
  persistedStructures = [],
  index,
  viewOnly = false,
  isActive = true,
  onSaved,
  onPublished,
  onRevisionReady,
  onDeleted,
  onDirtyChange,
  onBusyChange,
  onLoadingChange,
  onNameChange,
  actionsContainer,
  actionsInList = false,
  classDefaultAction,
}: Props) {
  const contentRef = useRef<HTMLDivElement>(null);
  const focusErrorPending = useRef(false);
  const [record, setRecord] = useState<StructureRecord | undefined>(initialData.record);
  const [amountInputs, setAmountInputs] = useState<Record<string, string>>({});
  const { formik, validationSchema } = useFeeStructureWorkspaceForm(
    record,
    amountInputs,
    viewOnly
  );
  const candidate = formik.values;
  const nameCallback = useRef(onNameChange);
  nameCallback.current = onNameChange;
  useEffect(() => {
    nameCallback.current?.(candidate.name);
  }, [candidate.name]);
  const setCandidate = formik.setValues;
  const [baseline, setBaseline] = useState(() =>
    JSON.stringify(structureCandidate(initialData.record))
  );
  const [tab, setTab] = useState('heads');
  const restoredProgress = useRef(false);
  const progressKey = `fee-structure-progress:${initialData.feeStructureMetaDataId}:${initialData.classId}:${record?.id}`;
  useEffect(() => {
    if (restoredProgress.current) return;
    restoredProgress.current = true;
    if (!initialData.record) return;
    if (
      !viewOnly &&
      initialData.record.status !== FeeStructureLockStatusType.Locked &&
      !initialData.record.feeHeads?.some((line) => !line.isOptional)
    )
      return;
    const savedStep = getStorage(progressKey);
    if (workflowKeys.includes(savedStep))
      setTab(
        savedStep === 'review' &&
          families.some(
            ({ key }) =>
              (key !== 'refund' || requiresRefundPolicy(initialData.record)) &&
              structurePolicyError(initialData.record!, key)
          ) &&
          initialData.record.status !== FeeStructureLockStatusType.Locked
          ? 'policies'
          : savedStep
      );
  }, [initialData.record, progressKey, viewOnly]);
  const activeStep = workflowKeys.indexOf(tab);
  const steps = viewOnly ? viewSteps : workflowSteps;
  const wideWorkspace = useResponsive('up', 'lg');
  const tallWorkspace = useMediaQuery('(min-height: 700px)');
  const [preview, setPreview] = useState<StructurePreview>();
  const [impactFamily, setImpactFamily] = useState<StructurePolicyFamily>();
  const [creatingPolicy, setCreatingPolicy] = useState<StructurePolicyFamily>();
  const PolicyDrawer = creatingPolicy && policyDrawers[creatingPolicy];
  const [error, setError] = useState('');
  const [serverNameError, setServerNameError] = useState('');
  const [confirmation, setConfirmation] = useState<
    'publish' | 'delete' | 'discard' | 'revision' | null
  >(null);
  const [scheduleHead, setScheduleHead] = useState<string>();
  const [editingSchedule, setEditingSchedule] = useState(false);
  const addHeadDialog = useBoolean();
  const generation = useRef(0);
  const [requestId] = useState(uuidv4);
  const locked = record?.status === FeeStructureLockStatusType.Locked;
  const draftAssignmentCount = record?.draftAssignmentCount ?? 0;
  const deleteBlocked = confirmation === 'delete' && draftAssignmentCount > 0;
  const WorkspaceDecisionDialog = confirmation === 'delete' ? FinanceImpactDialog : ConfirmDialog;
  const draftRevision = !locked && !!record?.previousRevisionId;
  const hasFeeHeads = candidate.feeHeads.length > 0;
  const candidateJson = useMemo(() => JSON.stringify(candidate), [candidate]);
  const dirty =
    candidateJson !== baseline ||
    candidate.feeHeads.some(
      (line) =>
        !line.isVariable &&
        amountInputs[line.feeHeadId] !== undefined &&
        !!amountError(amountInputs[line.feeHeadId])
    );
  useEffect(() => {
    // Store navigation only; financial values and unsaved drafts stay in memory.
    if (record && !dirty) setStorage(progressKey, tab);
  }, [record, dirty, progressKey, tab]);
  const scope = {
    feeStructureMetadataId: initialData.feeStructureMetaDataId,
    standardId: initialData.classId,
  };
  const scheduleLine = candidate.feeHeads.find((line) => line.feeHeadId === scheduleHead);
  const {
    settings,
    context,
    heads,
    terms,
    catalogs,
    scheduleTerm,
    termDetail,
    refreshPrerequisites,
  } = useFeeStructureLookups(scope, !record || tab === 'policies', scheduleLine, locked, isActive, {
    collection: candidate.collectionPolicyId,
    refund: candidate.refundPolicyId,
    refundVersion: candidate.refundPolicyVersionId,
  });
  const publicationPrerequisites = structurePublicationPrerequisites({
    locked: !!locked || viewOnly,
    heads,
    terms,
    collection: catalogs.collection,
    settings,
    candidate,
  });
  const publicationRequirements = publicationPrerequisites.map((key) => ({ key }));
  const fillHeadsHeight =
    tab === 'heads' &&
    wideWorkspace &&
    tallWorkspace &&
    !heads.isError &&
    !terms.error &&
    !publicationPrerequisites.some((key) => key !== 'collection-policy');
  const { isLoading, isError, refetch } = context;
  const canCreateRevision =
    !viewOnly && locked && settings?.permissions.add && settings?.permissions.edit;
  useLayoutEffect(() => {
    if (isActive) onLoadingChange?.(isLoading);
  }, [isActive, isLoading, onLoadingChange]);
  const collectionItems = catalogs.collection.items;
  const refundItems = catalogs.refund.items;
  const impacts = useMemo(
    () =>
      families.map((family) => {
        const selected = settings?.policies.find(
          (policy) =>
            policy.family === family.key &&
            policy.id === candidate[`${family.key}PolicyId`] &&
            policy.versionId === candidate[`${family.key}PolicyVersionId`]
        );
        const raw = {
          collection: collectionItems,
          refund: refundItems,
          proration: undefined,
        }[family.key]?.find(
          (policy) =>
            policy.id === candidate[`${family.key}PolicyId`] &&
            policy.currentVersionId === candidate[`${family.key}PolicyVersionId`]
        );
        const evidence = locked ? record?.publicationReview : preview;
        const refundScope =
          family.key === 'refund' && selected?.feeHeadScope ? selected : undefined;
        const impactPolicy = refundScope
          ? {
              id: refundScope.id,
              currentVersionId: refundScope.versionId,
              feeHeadScope: refundScope.feeHeadScope ?? undefined,
              applicableFeeHeadIds: refundScope.applicableFeeHeadIds ?? undefined,
            }
          : raw;
        return {
          ...family,
          incompatible:
            !locked &&
            family.key === 'refund' &&
            refundPolicyMatchesHeads(refundScope ?? raw, candidate.feeHeads) === false,
          policyLabel:
            (locked
              ? record?.publicationReview?.policyLabels?.[family.key] ||
                record?.policyLabels?.[family.key]
              : undefined) ||
            (selected
              ? `${selected.name} · v${selected.versionNumber}${selected.isDefault ? ' · Default' : ''}`
              : record?.policyLabels?.[family.key] || 'Selected policy version'),
          rows: settings
            ? policyImpactRows(family.key, candidate, settings, impactPolicy, evidence, locked)
            : undefined,
        };
      }),
    [candidate, settings, preview, locked, record, collectionItems, refundItems]
  );
  const selectedImpact = impacts.find((item) => item.key === impactFamily);
  const touched: Record<string, boolean> = Object.fromEntries([
    ['name', !!formik.touched.name],
    ...candidate.feeHeads.flatMap((line, position) => [
      [line.feeHeadId, !!getIn(formik.touched, `feeHeads.${position}.amount`)],
      [
        `term:${line.feeHeadId}`,
        !!getIn(formik.touched, `feeHeads.${position}.paymentTermVersionId`),
      ],
    ]),
  ]);
  const [submitted, setSubmitted] = useState(false);
  const [advanceAttempted, setAdvanceAttempted] = useState(false);
  const showHeadsErrors = submitted || Object.keys(formik.errors).length > 0;
  const [policiesSubmitted, setPoliciesSubmitted] = useState(false);
  const defaultsHandled = useRef(new Set<StructurePolicyFamily>());
  const patchRequest = useRef<{ fingerprint: string; id: string } | undefined>(undefined);
  const revisionRequest = useRef<{ fingerprint: string; id: string } | undefined>(undefined);
  const canEdit = !viewOnly && !locked && !!settings?.permissions[record ? 'edit' : 'add'];
  const missingFeeHeads = canEdit && !hasFeeHeads;
  const missingRequiredFeeHead =
    canEdit && hasFeeHeads && !candidate.feeHeads.some((line) => !line.isOptional);
  const feeHeadsError =
    showHeadsErrors && missingFeeHeads
      ? 'Add at least one fee head.'
      : advanceAttempted && missingRequiredFeeHead
        ? 'Add a required fee head or turn off Optional fee for an existing one.'
        : '';
  const normalizedName = candidate.name.trim().toUpperCase();
  const hasDuplicateRevisionName =
    canEdit &&
    draftRevision &&
    persistedStructures.some(
      ({ id, name, revisionRootId }) =>
        id !== record?.id &&
        id !== record?.previousRevisionId &&
        (!revisionRootId || revisionRootId !== record?.revisionRootId) &&
        name.trim().toUpperCase() === normalizedName
    );
  const nameError = !candidate.name.trim()
    ? 'Enter a name for this Fee Structure.'
    : candidate.name.trim() !== record?.name &&
        candidate.name.trim().length > feeStructureNameMaxLength
      ? feeStructureNameLengthError
      : !financeSettingNameSchema('Fee Structure Name').isValidSync(candidate.name)
        ? 'Fee Structure Name can only contain letters, numbers, spaces and hyphens'
        : hasDuplicateRevisionName
          ? duplicateStructureNameError
          : serverNameError;
  const touch = (field: string) => {
    const term = field.startsWith('term:');
    const position = candidate.feeHeads.findIndex(
      (line) => line.feeHeadId === (term ? field.slice(5) : field)
    );
    formik.setFieldTouched(
      field === 'name'
        ? 'name'
        : `feeHeads.${position}.${term ? 'paymentTermVersionId' : 'amount'}`,
      true,
      false
    );
  };
  useEffect(() => {
    if (record || !settings) return;
    const defaults = families.flatMap(({ key }) => {
      if (!catalogs[key].ready || defaultsHandled.current.has(key) || !settings.permissions[key])
        return [];
      const policy = defaultPolicy(settings, key);
      if (!policy) return [];
      defaultsHandled.current.add(key);
      return [policy];
    });
    if (defaults.length)
      setCandidate((old) =>
        defaults.reduce(
          (next, policy) =>
            next[`${policy.family}PolicyId`]
              ? next
              : {
                  ...next,
                  [`${policy.family}PolicyId`]: policy.id,
                  [`${policy.family}PolicyVersionId`]: policy.versionId,
                },
          old
        )
      );
  }, [record, settings, catalogs, setCandidate]);
  const [saveDraft, { isLoading: saving }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSaveStructureDraftMutation,
    popupConfig: { error: false },
  });
  const [getPreview, { isLoading: previewing }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePreviewStructureMutation,
    popupConfig: { error: false },
  });
  const [publish, { isLoading: publishing }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePublishStructureMutation,
    popupConfig: { error: false },
  });
  const [revise, { isLoading: revising }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useReviseStructureMutation,
    popupConfig: { error: false },
  });
  const [remove, { isLoading: deleting }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteClassWiseFeeStructureMutation,
    popupConfig: { error: false },
  });
  const busy = saving || publishing || revising || deleting;
  const navigationBusy = busy || previewing;
  const headsValid =
    !missingFeeHeads &&
    !nameError &&
    !candidate.feeHeads.some(
      (line) =>
        (!line.isVariable && amountError(amountInputs[line.feeHeadId] ?? line.amount)) ||
        paymentTermError(line)
    );
  const busyCallback = useRef(onBusyChange);
  busyCallback.current = onBusyChange;
  useEffect(() => {
    busyCallback.current?.(navigationBusy);
  }, [navigationBusy]);
  useEffect(() => () => busyCallback.current?.(false), []);
  useEffect(() => {
    contentRef.current?.closest<HTMLElement>('.simplebar-content-wrapper')?.scrollTo({ top: 0 });
    contentRef.current?.focus({ preventScroll: true });
  }, [tab]);
  useEffect(() => {
    if (!focusErrorPending.current) return;
    focusErrorPending.current = false;
    contentRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]')
      ?.focus();
  }, [tab, submitted, error, feeHeadsError]);
  const refundMismatch = impacts.some((impact) => impact.incompatible);
  const refundRequired = requiresRefundPolicy(record);
  const refundCanStayEmpty =
    !refundRequired && !candidate.refundPolicyId && !candidate.refundPolicyVersionId;
  const policiesValid =
    !refundMismatch &&
    families.every(
      ({ key }) =>
        (key === 'refund' && refundCanStayEmpty) || !structurePolicyError(candidate, key)
    );
  const requiredPolicyNames = refundRequired
    ? 'Collection, Refund and Proration Policies'
    : 'Collection and Proration Policies';
  const publishBlockReason = publicationPrerequisites.length
    ? 'Complete the required fee setup before publishing.'
    : missingFeeHeads || missingRequiredFeeHead || (draftRevision && nameError)
      ? 'Complete Fee heads & terms before publishing.'
      : !locked && !policiesValid
        ? `Select ${requiredPolicyNames} before publishing.`
        : dirty
          ? 'Save draft before publishing.'
          : preview?.errors.length
            ? `Resolve ${preview.errors.length} issue${preview.errors.length === 1 ? '' : 's'} before publishing.`
            : !preview?.isReady
              ? 'Run the readiness check before publishing.'
              : '';
  const writable = canEdit && !navigationBusy;
  const dirtyCallback = useRef(onDirtyChange);
  dirtyCallback.current = onDirtyChange;
  useEffect(() => {
    dirtyCallback.current?.(dirty);
  }, [dirty]);
  useEffect(() => () => dirtyCallback.current?.(false), []);
  useEffect(() => {
    if (initialData.record && !dirty && !busy) {
      generation.current += 1;
      setPreview(
        initialData.record.status === FeeStructureLockStatusType.Locked
          ? initialData.record.publicationReview
          : undefined
      );
      const next = structureCandidate(initialData.record);
      setAmountInputs({});
      setRecord(initialData.record);
      setCandidate(next);
      setBaseline(JSON.stringify(next));
    }
    // Parent refetch must not overwrite an editor with unsaved changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialData.record?.concurrencyStamp]);
  useEffect(() => {
    generation.current += 1;
    setPreview(undefined);
  }, [settings]);

  const change = (next: StructureCandidate) => {
    if (next.name !== candidate.name) setServerNameError('');
    generation.current += 1;
    setCandidate(next);
    setPreview(undefined);
    setError('');
  };
  const changeLine = (id: string, values: Partial<StructureLine>) =>
    change({
      ...candidate,
      feeHeads: candidate.feeHeads.map((line) =>
        line.feeHeadId === id ? { ...line, ...values } : line
      ),
    });
  const showSaveError = (cause: unknown) => {
    const message = structureError(cause);
    if (message === duplicateStructureNameError) {
      setConfirmation(null);
      setServerNameError(message);
      focusErrorPending.current = true;
      touch('name');
      setTab('heads');
    }
    if (message === unchangedRevisionFeeHeadsError) {
      setConfirmation(null);
      setTab('heads');
      setError('');
      shikshaMitraToast.error({ message });
      return;
    }
    setError(message);
  };
  const accept = (saved: StructureRecord) => {
    generation.current += 1;
    const next = structureCandidate(saved);
    setRecord(saved);
    setCandidate(next);
    setBaseline(JSON.stringify(next));
    setSubmitted(false);
    setPoliciesSubmitted(false);
    setServerNameError('');
    formik.setTouched({});
    setAmountInputs({});
    patchRequest.current = undefined;
    setPreview(
      saved.status === FeeStructureLockStatusType.Locked ? saved.publicationReview : undefined
    );
    onSaved?.({
      ...initialData,
      _id: saved.id,
      name: saved.name,
      record: saved,
      status: saved.status,
    });
  };
  const review = async () => {
    if (navigationBusy) return;
    if (locked && record?.publicationReview) {
      setPreview(record.publicationReview);
      return;
    }
    if (
      !viewOnly &&
      (publicationPrerequisites.length || !validateFields(true) || !validatePolicies())
    )
      return;
    setError('');
    generation.current += 1;
    const requestGeneration = generation.current;
    try {
      const result = (await getPreview({
        ...scope,
        structureId: record?.id,
        standardFeeStructures: candidate,
      }).unwrap()) as StructurePreview;
      if (requestGeneration === generation.current) setPreview(result);
    } catch (cause) {
      if (requestGeneration === generation.current) setError(structureError(cause));
    }
  };
  const validateFields = (advancing = false) => {
    setSubmitted(true);
    const requiresHead = advancing && missingRequiredFeeHead;
    if (requiresHead) setAdvanceAttempted(true);
    if (!headsValid || requiresHead) {
      focusErrorPending.current = true;
      setTab('heads');
      setError(
        missingFeeHeads || requiresHead ? '' : 'Check the highlighted fields before saving or reviewing.'
      );
      return false;
    }
    return true;
  };
  const validatePolicies = () => {
    if (locked || viewOnly || policiesValid) return true;
    setPoliciesSubmitted(true);
    focusErrorPending.current = true;
    setTab('policies');
    setError(
      refundMismatch
        ? 'Choose a refund policy that applies to at least one fee head in this structure.'
        : `Select ${requiredPolicyNames} before continuing.`
    );
    return false;
  };
  const save = async (advancing = false): Promise<boolean> => {
    if (!canEdit || navigationBusy || !validateFields(advancing)) return false;
    setError('');
    try {
      const changes = record ? buildStructureChanges(JSON.parse(baseline), candidate) : undefined;
      const unchanged = !!record && !Object.keys(changes ?? {}).length;
      if (unchanged && !draftRevision) {
        if (!advancing) shikshaMitraToast.success({ message: 'Draft is already up to date.' });
        return true;
      }
      const fingerprint = JSON.stringify({ changes, stamp: candidate.concurrencyStamp });
      if (patchRequest.current?.fingerprint !== fingerprint)
        patchRequest.current = { fingerprint, id: uuidv4() };
      const saved = await saveDraft({
        ...scope,
        requestId: record ? patchRequest.current.id : requestId,
        changes,
        structureId: record?.id,
        standardFeeStructures: candidate,
      }).unwrap();
      if (!unchanged) {
        accept(saved);
        shikshaMitraToast.success({ message: 'Draft saved. Review readiness before publishing.' });
      } else if (!advancing) {
        shikshaMitraToast.success({ message: 'Draft is already up to date.' });
      }
      return true;
    } catch (cause) {
      showSaveError(cause);
      return false;
    }
  };
  const navigate = async (step: number) => {
    if (navigationBusy || step === activeStep) return;
    if (
      !viewOnly &&
      step > activeStep &&
      (missingFeeHeads || missingRequiredFeeHead || (draftRevision && nameError))
    ) {
      validateFields(true);
      return;
    }
    if (step === 2 && !validatePolicies()) return;
    if (step > activeStep && draftRevision && canEdit) {
      // A revision may need a newer policy before it can be saved.
      const valid = step === 1 ? validateFields(true) : await save(true);
      if (!valid) return;
    }
    setTab(workflowKeys[step]);
  };
  const saveAndNext = async () => {
    if (draftRevision && tab === 'heads') {
      await navigate(1);
      return;
    }
    if (tab === 'policies' && !validatePolicies()) return;
    if (!(await save(true))) return;
    // Saving replaces the candidate with canonical server data. Review must
    // run from the next render, rather than against the old candidate here.
    setTab(workflowKeys[Math.min(activeStep + 1, 2)]);
  };
  const confirm = async () => {
    if (viewOnly || navigationBusy) return;
    const action = confirmation;
    setError('');
    if (action === 'discard') {
      setServerNameError('');
      setSubmitted(false);
      setAdvanceAttempted(false);
      setPoliciesSubmitted(false);
      formik.setTouched({});
      setAmountInputs({});
      const next = structureCandidate(record);
      change(next);
      setBaseline(JSON.stringify(next));
      setConfirmation(null);
      return;
    }
    try {
      if (action === 'delete') {
        if (locked || deleteBlocked || !settings?.permissions.delete) return;
        if (record) await remove({ structureId: record.id, classId: initialData.classId }).unwrap();
        onDeleted?.();
        setConfirmation(null);
        return;
      }
      if (!record) return;
      const args = {
        structureId: record.id,
        standardId: initialData.classId,
        concurrencyStamp: record.concurrencyStamp ?? '',
      };
      if (action === 'publish') {
        if (busy || locked || !settings?.permissions.publish || publishBlockReason) {
          if (publishBlockReason) setError(publishBlockReason);
          return;
        }
        const published = await publish(args).unwrap();
        accept(published);
        shikshaMitraToast.success({
          message: 'Fee Structure published. Its configuration is now protected.',
        });
        onPublished?.(published.name);
      }
      if (action === 'revision') {
        if (!canCreateRevision) return;
        const fingerprint = JSON.stringify(args);
        if (revisionRequest.current?.fingerprint !== fingerprint)
          revisionRequest.current = { fingerprint, id: uuidv4() };
        const revision = await revise({ ...args, requestId: revisionRequest.current.id }).unwrap();
        onRevisionReady?.(revision);
        shikshaMitraToast.success({
          message:
            revision.status === FeeStructureLockStatusType.Locked
              ? 'This revision is already published.'
              : 'Draft revision ready for editing.',
        });
        revisionRequest.current = undefined;
      }
      setConfirmation(null);
    } catch (cause) {
      if (action === 'delete') {
        setError(
          getFinanceSettingErrorMessage(
            cause,
            'Could not delete the fee structure draft. Refresh the list to check it before retrying.'
          )
        );
      } else {
        showSaveError(cause);
      }
    }
  };
  const reviewRef = useRef(review);
  reviewRef.current = review;
  useEffect(() => {
    if (tab === 'review') reviewRef.current();
  }, [tab]);
  const savedCandidate = useMemo<StructureCandidate>(() => JSON.parse(baseline), [baseline]);
  const candidateHeadsJson = useMemo(
    () => JSON.stringify(candidate.feeHeads),
    [candidate.feeHeads]
  );
  const savedHeadsJson = useMemo(
    () => JSON.stringify(savedCandidate.feeHeads),
    [savedCandidate.feeHeads]
  );
  const headsSaved =
    !!record &&
    headsValid &&
    hasFeeHeads &&
    !missingRequiredFeeHead &&
    candidate.name === savedCandidate.name &&
    candidateHeadsJson === savedHeadsJson;
  const policiesSaved =
    !!record &&
    (locked || policiesValid) &&
    families.every(
      ({ key }) =>
        candidate[`${key}PolicyId`] === savedCandidate[`${key}PolicyId`] &&
        candidate[`${key}PolicyVersionId`] === savedCandidate[`${key}PolicyVersionId`]
    );
  const completedSteps = [headsSaved ? 0 : -1, policiesSaved ? 1 : -1, locked ? 2 : -1].filter(
    (step) => step >= 0
  );
  const canPublish = !viewOnly && !locked && !!record && !!settings?.permissions.publish;
  const structureActions = (
    <Stack direction="row" spacing={0.5} alignItems="center">
      <AdaptiveThreeDotsActions
        directActionLimit={1}
        actions={
          !viewOnly && !locked && settings?.permissions.delete
            ? [
                {
                  id: 'delete',
                  label: 'Delete Draft',
                  icon: GlobalIcons.delete,
                  color: 'error.main',
                  disabled: navigationBusy,
                  onClick: () => setConfirmation('delete'),
                },
              ]
            : []
        }
      />
      {!actionsInList && (
        <Label color={locked ? 'success' : 'warning'}>{locked ? 'Published' : 'Draft'}</Label>
      )}
    </Stack>
  );

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: 1,
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
        bgcolor: 'background.paper',
      }}
    >
      <Box
        sx={{
          px: { xs: 1.5, sm: 2 },
          py: 1.5,
          flexShrink: 0,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            flexWrap="wrap"
            alignItems="center"
            sx={{ flex: 1, minWidth: 0 }}
          >
            <Typography
              variant="subtitle1"
              sx={{
                minWidth: 0,
                overflowWrap: 'anywhere',
                display: '-webkit-box',
                WebkitBoxOrient: 'vertical',
                WebkitLineClamp: 2,
                overflow: 'hidden',
              }}
            >
              {candidate.name || 'New fee structure'}
            </Typography>
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              useFlexGap
              flexWrap="wrap"
              sx={{ ml: 'auto' }}
            >
              {classDefaultAction}
              {canCreateRevision && (
                <LoadingButton
                  size="small"
                  variant="contained"
                  color="inherit"
                  loading={revising}
                  disabled={navigationBusy}
                  startIcon={<Iconify icon="mdi:file-document-edit-outline" />}
                  onClick={() => setConfirmation('revision')}
                >
                  Create Revision
                </LoadingButton>
              )}
              <AdaptiveThreeDotsActions
                directActionLimit={3}
                moreLabel="More structure actions"
                sx={{
                  '& .MuiIconButton-root': { border: 1, borderColor: 'divider', borderRadius: 1 },
                }}
                actions={[
                  ...(!viewOnly && !locked && dirty
                    ? [
                        {
                          id: 'discard',
                          label: 'Discard Changes',
                          icon: 'mdi:undo',
                          disabled: navigationBusy,
                          onClick: () => setConfirmation('discard'),
                        },
                      ]
                    : []),
                ]}
              />
              {actionsContainer
                ? createPortal(structureActions, actionsContainer)
                : !actionsInList && structureActions}
            </Stack>
          </Stack>
        </Stack>
      </Box>
      {isLoading && (
        <Stack spacing={1} sx={{ p: 2.5 }}>
          <FeeStructureFormSkeleton />
        </Stack>
      )}
      {isError && (
        <Alert
          severity="error"
          sx={{ m: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => refetch()}>
              Retry
            </Button>
          }
        >
          Class context could not be loaded.
        </Alert>
      )}
      {error && confirmation !== 'delete' && confirmation !== 'revision' && (
        <Alert severity="error" sx={{ mx: 2.5, mb: 2, whiteSpace: 'pre-line' }}>
          {error}
        </Alert>
      )}
      {settings && isActive && (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              minWidth: 0,
              pt: 1,
              '& .simplebar-content:has(> [data-fill-fee-heads])': { height: '100%' },
              '& .MuiStepper-root .MuiStepButton-root': {
                borderRadius: 1.5,
                '&:not(.Mui-disabled):not([aria-current="step"]):hover': {
                  bgcolor: 'action.hover',
                },
                '& .MuiStepLabel-root, & .MuiStepLabel-root:hover': {
                  bgcolor: 'transparent',
                },
              },
              '& .MuiStepButton-root:not([aria-current="step"]) .MuiStepLabel-label:not(.Mui-error)': {
                color: 'text.secondary',
                '&.Mui-completed': { color: 'text.primary' },
              },
              '& .MuiStepButton-root[aria-current="step"]': {
                bgcolor: 'action.selected',
                '& .MuiStepLabel-label:not(.Mui-error)': {
                  color: 'text.primary',
                  fontWeight: 700,
                },
              },
              '& .MuiStepper-vertical': {
                width: 240,
                minWidth: 240,
                height: 'auto',
                alignSelf: 'stretch',
                flexShrink: 0,
                '& .MuiStepConnector-root': { ml: 2.75, flex: '0 0 auto' },
                '& .MuiStepConnector-line': { minHeight: 32 },
              },
              // The shared vertical mode uses a horizontal header below lg. Keep
              // that compact header vertical here without changing other consumers.
              '& .MuiStepper-horizontal': {
                flexDirection: 'column',
                alignItems: 'stretch',
                '& .MuiStep-root': { flex: 'none', width: 1 },
                '& .MuiStepButton-root': { justifyContent: 'flex-start' },
                '& .MuiStepLabel-root': { flexDirection: 'row', width: 1 },
                '& .MuiStepLabel-iconContainer': { pr: 1 },
                '& .MuiStepLabel-labelContainer': { width: 'auto', textAlign: 'left' },
                '& .MuiStepLabel-label': {
                  typography: 'subtitle2',
                  textAlign: 'left',
                  mt: '0 !important',
                },
                '& .MuiStepConnector-root': {
                  position: 'relative',
                  top: 'auto',
                  left: 'auto',
                  right: 'auto',
                  ml: 2.75,
                },
                '& .MuiStepConnector-line': {
                  borderTopWidth: 0,
                  borderLeftWidth: 2,
                  borderLeftStyle: 'solid',
                  minHeight: 16,
                },
              },
              '& form > .MuiBox-root:last-child': {
                borderTop: 1,
                borderColor: 'divider',
                p: { xs: 1.5, sm: 2 },
              },
            }}
          >
            <CustomStepperWithFormik
              viewMode="vertical"
              activeStep={activeStep}
              steps={steps}
              initialValues={formik.initialValues}
              formikInstance={formik}
              validationSchema={validationSchema}
              completedSteps={completedSteps}
              errors={[
                (showHeadsErrors && !headsValid) || !!feeHeadsError,
                Boolean(policiesSubmitted && !locked && !policiesValid),
                Boolean(preview?.errors.length),
              ]}
              onStepClick={navigate}
              isStepClickable={() => !navigationBusy}
              validateFinalStep={false}
              handleBack={() => navigate(activeStep - 1)}
              handleNext={async () => {
                if (navigationBusy) return;
                if (activeStep === 2) {
                  if (canPublish) setConfirmation('publish');
                } else if (writable) await saveAndNext();
                else navigate(activeStep + 1);
              }}
              onSave={async () => {
                await save();
              }}
              onSaveValidationError={() => {
                focusErrorPending.current = true;
                setSubmitted(true);
                setTab('heads');
                setError(missingFeeHeads ? '' : 'Check the highlighted fields before saving or reviewing.');
              }}
              showSaveButton={writable}
              saveButtonLabel="Draft"
              nextButtonLabel={
                writable
                  ? tab === 'policies'
                    ? 'Review & Continue'
                    : draftRevision
                      ? 'Continue'
                      : 'Save & Continue'
                  : 'Next'
              }
              finalButtonLabel="Publish"
              disableSubmit={!canPublish || !!publishBlockReason}
              saveButtonProps={{
                loading: saving,
                disabled:
                  navigationBusy || (!record && families.some(({ key }) => catalogs[key]?.loading)),
              }}
              backButtonProps={{ disabled: navigationBusy }}
              saveAndNextButtonProps={{
                startIcon: activeStep === 2 ? <Iconify icon={GlobalIcons.publish} /> : null,
                loading: saving,
                title: activeStep === 2 ? publishBlockReason || undefined : undefined,
                disabled:
                  navigationBusy ||
                  (!viewOnly && !locked && activeStep === 1 && !policiesValid) ||
                  (writable && !record && families.some(({ key }) => catalogs[key]?.loading)),
                sx: {
                  ...(activeStep === 2 && !canPublish && { display: 'none' }),
                },
              }}
              renderItem={() => (
                <Box
                  ref={contentRef}
                  role="region"
                  tabIndex={-1}
                  data-fill-fee-heads={fillHeadsHeight ? '' : undefined}
                  aria-label={steps[activeStep]}
                  sx={{
                    minWidth: 0,
                    p: { xs: 1.5, sm: 2 },
                    outline: 'none',
                    ...(fillHeadsHeight && {
                      display: 'flex',
                      flexDirection: 'column',
                      flex: 1,
                      minHeight: 0,
                    }),
                  }}
                >
                  {tab === 'heads' && (
                    <FeeStructureHeadsStep
                      scope={scope}
                      prerequisites={publicationRequirements.filter(
                        (item) => item.key !== 'collection-policy'
                      )}
                      onRefreshPrerequisites={refreshPrerequisites}
                      adding={addHeadDialog.value}
                      onAdd={addHeadDialog.onTrue}
                      onCloseAdd={addHeadDialog.onFalse}
                      formik={formik}
                      settings={settings}
                      tableId={`structure-heads-${record?.id ?? `${initialData.classId}-${index}`}`}
                      viewOnly={viewOnly}
                      writable={writable}
                      busy={navigationBusy}
                      locked={!!locked}
                      fillHeight={fillHeadsHeight}
                      submitted={showHeadsErrors}
                      nameError={nameError}
                      showNameError={hasDuplicateRevisionName}
                      feeHeadsError={feeHeadsError}
                      amountInputs={amountInputs}
                      touched={touched}
                      headsLoading={heads.isFetching}
                      headsError={heads.isError}
                      termsLoading={terms.loading}
                      termsError={terms.error}
                      onRetryHeads={() => heads.refetch()}
                      onRetryTerms={terms.retry}
                      onTouch={touch}
                      onChange={change}
                      onSaveLine={(line, previousId) => {
                        setAmountInputs((previous) => {
                          const next = { ...previous };
                          delete next[line.feeHeadId];
                          if (previousId) delete next[previousId];
                          return next;
                        });
                        change({
                          ...candidate,
                          feeHeads: previousId
                            ? candidate.feeHeads.map((entry) =>
                                entry.feeHeadId === previousId ? line : entry
                              )
                            : [...candidate.feeHeads, line],
                          concessionApplicableFeeHeadIds:
                            candidate.concessionApplicableFeeHeadIds.filter(
                              (id) => id !== previousId || previousId === line.feeHeadId
                            ),
                        });
                      }}
                      onRemove={(id) => {
                        setAmountInputs((previous) => {
                          const next = { ...previous };
                          delete next[id];
                          return next;
                        });
                        change({
                          ...candidate,
                          feeHeads: candidate.feeHeads.filter((line) => line.feeHeadId !== id),
                          concessionApplicableFeeHeadIds:
                            candidate.concessionApplicableFeeHeadIds.filter(
                              (headId) => headId !== id
                            ),
                        });
                      }}
                      onSchedule={(id) => {
                        setEditingSchedule(false);
                        setScheduleHead(id);
                      }}
                    />
                  )}
                  {tab === 'policies' && (
                    <FeeStructurePoliciesStep
                      candidate={candidate}
                      settings={settings}
                      impacts={impacts}
                      catalogs={catalogs}
                      writable={writable}
                      viewOnly={viewOnly}
                      locked={!!locked}
                      refundRequired={refundRequired}
                      busy={navigationBusy}
                      onChange={(key, version) => {
                        const policy = settings.policies.find(
                          (item) => item.family === key && item.versionId === version
                        );
                        if (!policy?.id || !policy.versionId) return;
                        defaultsHandled.current.add(key);
                        change({
                          ...candidate,
                          [`${key}PolicyId`]: policy.id,
                          [`${key}PolicyVersionId`]: policy.versionId,
                        });
                      }}
                      onView={setImpactFamily}
                      onCreate={setCreatingPolicy}
                    />
                  )}
                  {tab === 'review' && publicationRequirements.length ? (
                    <FinancePrerequisiteState
                      requirements={publicationRequirements}
                      onRefresh={refreshPrerequisites}
                    />
                  ) : (
                    tab === 'review' && (
                      <FeeStructureReviewStep
                        candidate={candidate}
                        record={record}
                        preview={preview}
                        impacts={impacts}
                        writable={writable}
                        locked={!!locked}
                        busy={navigationBusy}
                        previewing={previewing}
                        tableId={`structure-review-${record?.id ?? `${initialData.classId}-${index}`}`}
                        onReview={review}
                        onNavigate={navigate}
                      />
                    )
                  )}
                </Box>
              )}
            />
          </Box>
        </Box>
      )}
      {PolicyDrawer && settings && (
        <PolicyDrawer
          open
          nested
          academicYearId={settings.academicYearId}
          onClose={() => setCreatingPolicy(undefined)}
        />
      )}
      {selectedImpact && settings && (
        <AttachedPolicyImpactDialog
          family={selectedImpact.key}
          title={selectedImpact.label}
          policyLabel={selectedImpact.policyLabel}
          candidate={candidate}
          settings={settings}
          rows={selectedImpact.rows}
          loading={catalogs[selectedImpact.key].loading || heads.isFetching}
          error={catalogs[selectedImpact.key].error || heads.isError}
          canRead={!!settings.permissions[`${selectedImpact.key}Read`]}
          saved={!!locked && !!record?.publicationReview}
          onClose={() => setImpactFamily(undefined)}
        />
      )}
      <WorkspaceDecisionDialog
        open={!!confirmation}
        cancelText={deleteBlocked ? 'Close' : 'Cancel'}
        onClose={() => {
          if (navigationBusy) return;
          if (confirmation === 'delete') setError('');
          setConfirmation(null);
        }}
        disableCancel={navigationBusy}
        disableEscapeKeyDown={navigationBusy}
        disableBackdropClick
        icon={
          confirmation === 'publish' ? (
            'success'
          ) : confirmation === 'revision' ? (
            <Iconify icon="mdi:file-document-edit-outline" sx={{ color: 'text.secondary' }} />
          ) : confirmation === 'delete' ? (
            deleteBlocked ? 'warning' : 'error'
          ) : null
        }
        title={
          confirmation === 'publish'
            ? 'Publish Fee Structure'
            : confirmation === 'revision'
              ? 'Create Draft Revision'
              : confirmation === 'delete'
                ? 'Delete Fee Structure Draft?'
                : 'Discard unsaved changes'
        }
        content={
          <Stack spacing={1}>
            <Typography variant="body2">
              {confirmation === 'publish'
                ? 'The reviewed policy versions, Fee Heads and Payment Terms will be protected. Future changes require a new revision. Publication creates no student demands.'
                : confirmation === 'revision'
                  ? 'Copy this published configuration into a draft revision. Existing structures and financial records remain unchanged.'
                  : confirmation === 'delete'
                    ? `Deleting ${record?.name ?? 'this draft'} permanently removes its saved fee head mappings and policy selections.`
                    : 'Restore the last saved configuration?'}
            </Typography>
            {deleteBlocked && (
              <FinanceLifecycleImpact
                usages={[{ label: 'Student fee assignments', count: draftAssignmentCount }]}
                blocker="Reassign editable student fee assignments before deleting this draft. Retain saved financial history."
              />
            )}
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        }
        action={
          deleteBlocked ? null : <LoadingButton
            type="button"
            size="small"
            variant="contained"
            loading={busy}
            disabled={navigationBusy}
            color={confirmation === 'delete' || confirmation === 'discard' ? 'error' : 'inherit'}
            startIcon={
              <Iconify
                icon={
                  confirmation === 'delete'
                    ? GlobalIcons.delete
                    : confirmation === 'publish'
                      ? GlobalIcons.publish
                      : confirmation === 'revision'
                        ? 'mdi:file-document-edit-outline'
                        : GlobalIcons.submit
                }
              />
            }
            onClick={confirm}
          >
            {confirmation === 'publish'
              ? 'Publish'
              : confirmation === 'revision'
                ? 'Create Revision'
                : confirmation === 'delete'
                  ? 'Delete Draft'
                  : 'Discard Changes'}
          </LoadingButton>
        }
      />
      {scheduleLine && !scheduleTerm && (
        <Box sx={{ m: 2 }}>
          {termDetail.isFetching && !busy ? (
            <FinanceFormSkeleton label="Loading the selected payment term version">
              <FinanceSkeletonRows columns={5} />
            </FinanceFormSkeleton>
          ) : (
            'This term version could not be loaded. Close and reopen the schedule to retry. Its saved configuration has not changed.'
          )}
          <Button
            size="small"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={() => setScheduleHead(undefined)}
          >
            Close
          </Button>
        </Box>
      )}
      {scheduleLine && scheduleTerm && (
        <StructureScheduleDialog
          key={`${scheduleLine.feeHeadId}-${scheduleTerm.versionId}`}
          line={scheduleLine}
          term={scheduleTerm}
          readOnly={!writable || !editingSchedule}
          onEdit={writable ? () => setEditingSchedule(true) : undefined}
          onClose={() => setScheduleHead(undefined)}
          onSave={(rows, customized) => {
            changeLine(scheduleLine.feeHeadId, {
              scheduleMode: customized ? 'Customized' : 'Inherited',
              installmentOverrides: rows,
            });
            setScheduleHead(undefined);
          }}
        />
      )}
    </Box>
  );
}
