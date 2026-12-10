'use client';

import type { RootState } from 'src/redux/store';
import type {
  StudentCredentialsRecipient,
  StudentCredentialsWorkspace,
} from 'src/redux/student/onboarding/student-onboarding-types';

import * as Yup from 'yup';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { fDateTime, formatStr } from 'src/utils/format-time';
import { hasGrantedPermission } from 'src/utils/permissions';
import { LoadingButton } from 'src/components/loading-button';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { FormBusyRegion } from 'src/components/form-busy-region';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import { studentPaths, studentPermissions } from 'src/constants/student-menu';
import {
  useRef,
  useMemo,
  Children,
  useState,
  useEffect,
  forwardRef,
  useImperativeHandle,
} from 'react';
import {
  Box,
  Stack,
  Table,
  Button,
  Skeleton,
  Checkbox,
  TableRow,
  TextField,
  TableBody,
  TableCell,
  TableHead,
  IconButton,
  Typography,
  TableContainer,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';
import {
  useLinkStudentOnboardingParentMutation,
  useGetStudentOnboardingCredentialsQuery,
  useSendStudentOnboardingCredentialsMutation,
  useRetryStudentOnboardingParentSetupMutation,
} from 'src/redux/student/onboarding/student-onboarding-api';

import { hasAssignedRollNumber } from './student-setup-view';
import StudentAppAccessDialog from './student-app-access-dialog';
import { getStudentPendingTasks } from './student-setup-summary';
import { FamilyEmailCorrectionActions } from './family-email-correction-actions';
import { requiresCredentialResendConfirmation } from './student-credential-delivery';
import { getStudentParentSiblingActivationState } from './student-parent-sibling-state';
import StudentCredentialProfileEmailDialog from './student-credential-profile-email-dialog';
import {
  getOnboardingMessage,
  requiresParentLoginReview,
  getOnboardingErrorMessage,
} from './student-onboarding-messages';

import type { StudentOnboardingItem } from './student-onboarding-model';
import type { StudentParentSiblingActivationState } from './student-parent-sibling-state';

export type StudentCredentialSendSummary = {
  requested: number;
  submitted: number;
  queued: number;
  failed: number;
  linked?: number;
};

export type StudentOnboardingPortalAccountsHandle = {
  sendSelected: (afterActivation?: boolean) => Promise<StudentCredentialSendSummary>;
  prepareSend?: () => () => Promise<StudentCredentialSendSummary>;
  refresh: () => void;
};

export type StudentOnboardingPortalAccountsSelection = {
  selectedCount: number;
  canSend: boolean;
  parentSelected?: boolean;
};

type Props = {
  student: StudentOnboardingItem;
  canManage: boolean;
  combinedActivation?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onParentStateChange?: (state: StudentParentSiblingActivationState) => void;
  onSelectionStateChange?: (state: StudentOnboardingPortalAccountsSelection) => void;
  parentValidationAttempt?: number;
  compact?: boolean;
  taskDrawer?: boolean;
};
type AccountType = StudentCredentialsRecipient['accountType'];

const relationshipLabels = {
  self: 'Student',
  father: 'Father',
  mother: 'Mother',
  guardian: 'Guardian',
};
const relationshipLabel = (recipient: StudentCredentialsRecipient) =>
  recipient.relationship === 'guardian' && recipient.relationshipLabel?.trim()
    ? `Guardian (${recipient.relationshipLabel.trim()})`
    : relationshipLabels[recipient.relationship];
const emailSchema = Yup.string().trim().email().max(256).required();
const queued = (recipient?: StudentCredentialsRecipient) =>
  ['Pending', 'Processing'].includes(recipient?.delivery?.status ?? '');
const activationRequired = (reason?: string | null) =>
  /must be actively enrolled|activate .*enrollment before|complete enrollment activation before|^activate the student (?:first|before sending credentials)\.$/i.test(
    reason ?? ''
  );
const recipientKey = (recipient: StudentCredentialsRecipient) =>
  `${recipient.accountType}:${recipient.relationship}`;
// The stamp changes after each command. Identity changes, unlike stamps, invalidate reviewed access.
const ownerIdentity = (
  workspace: StudentCredentialsWorkspace | undefined,
  relationship: string
) => {
  const recipient = workspace?.recipients.find(
    (item) => item.accountType === 'guardian' && item.relationship === relationship
  );
  const candidate = workspace?.parentSibling?.candidates.find(
    (item) => item.relationship === relationship
  );
  return JSON.stringify([
    workspace?.caseId,
    relationship,
    recipient?.email,
    recipient?.pendingEmail,
    candidate?.userId,
    candidate?.email,
    workspace?.parentSibling?.linkedRelationship,
    workspace?.parentSibling?.selectedRelationship,
    workspace?.guardianAccessEnabled,
  ]);
};

const StudentOnboardingPortalAccounts = forwardRef<StudentOnboardingPortalAccountsHandle, Props>(
  (
    {
      student,
      canManage,
      combinedActivation = false,
      onBusyChange,
      onParentStateChange,
      onSelectionStateChange,
      parentValidationAttempt = 0,
      compact = false,
      taskDrawer = false,
    }: Props,
    ref
  ) => {
    const showRecipientTable = taskDrawer || compact;
    const setupLayout = combinedActivation && compact && !taskDrawer;
    const permissions = useSelector((state: RootState) => state.auth.permissions);
    const [pollDelivery, setPollDelivery] = useState(false);
    const credentials = useGetStudentOnboardingCredentialsQuery(student.id, {
      pollingInterval: pollDelivery ? 15_000 : 0,
      skipPollingIfUnfocused: true,
      refetchOnMountOrArgChange: true,
    });
    const [sendCredentials, mutation] = useSendStudentOnboardingCredentialsMutation();
    const [retryParentSetup, retryMutation] = useRetryStudentOnboardingParentSetupMutation();
    const [linkParent, linkMutation] = useLinkStudentOnboardingParentMutation();
    const source = credentials.currentData ?? credentials.data;
    const queryWorkspace = source?.caseId === student.id ? source : undefined;
    // Retain the returned workspace immediately; a newer query response takes precedence.
    const [command, setCommand] = useState<{
      source: typeof source;
      value: StudentCredentialsWorkspace;
    } | null>(null);
    const workspace =
      command && command.source === source && command.value.caseId === student.id
        ? command.value
        : queryWorkspace;
    const sibling = workspace?.parentSibling;
    const recipients = workspace?.recipients ?? [];
    const deliveryPending = recipients.some((recipient) => queued(recipient));
    useEffect(() => setPollDelivery(deliveryPending), [deliveryPending]);
    const adults = recipients.filter((recipient) => recipient.accountType === 'guardian');
    const legacyChoiceRequired = Boolean(
      sibling?.enabled &&
      sibling.familyConfirmed &&
      !sibling.isLinked &&
      !sibling.selectedRelationship &&
      sibling.candidates.length > 1
    );
    const suggestedAdult =
      sibling?.linkedRelationship ||
      sibling?.selectedRelationship ||
      adults.find((recipient) => recipient.hasLinkedAccount)?.relationship ||
      (sibling?.guardianAccessSelected ? 'guardian' : '') ||
      (legacyChoiceRequired
        ? ''
        : adults.find(
            (recipient) => recipient.relationship !== 'guardian' && recipient.isMainContact
          )?.relationship ||
          adults.find((recipient) => recipient.relationship !== 'guardian')?.relationship ||
          adults[0]?.relationship ||
          '');
    const [choice, setChoice] = useState({ caseId: student.id, relationship: '' });
    const relationship =
      choice.caseId === student.id &&
      adults.some((adult) => adult.relationship === choice.relationship)
        ? choice.relationship
        : suggestedAdult;
    const adult = adults.find((recipient) => recipient.relationship === relationship);
    const studentRecipient = recipients.find((recipient) => recipient.accountType === 'student');
    const [selected, setSelected] = useState<{
      caseId: string;
      student: boolean;
      guardian: boolean;
    }>({ caseId: student.id, student: false, guardian: false });
    const studentRestricted = studentRecipient?.appAccessOff === true;
    const adultRestricted = adult?.appAccessOff === true;
    const [confirmation, setConfirmation] = useState('');
    const adultIdentity = ownerIdentity(workspace, relationship);
    const confirmed = confirmation === adultIdentity;
    const [resendTarget, setResendTarget] = useState<{
      caseId: string;
      recipient: StudentCredentialsRecipient;
      adultIdentity: string;
    } | null>(null);
    const resendRecipient = recipients.find(
      (recipient) =>
        resendTarget?.caseId === student.id &&
        recipientKey(recipient) === recipientKey(resendTarget.recipient) &&
        recipient.email === resendTarget.recipient.email &&
        !recipient.appAccessOff &&
        requiresCredentialResendConfirmation(recipient.delivery) &&
        !queued(recipient) &&
        (recipient.accountType === 'student' || resendTarget.adultIdentity === adultIdentity)
    );
    useEffect(() => {
      if (resendTarget && (!resendRecipient || !canManage)) setResendTarget(null);
    }, [resendTarget, resendRecipient, canManage]);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [mustRefresh, setMustRefresh] = useState(false);
    const [working, setWorking] = useState(false);
    const submitting = useRef(false);
    const mounted = useRef(true);
    const latest = useRef({
      caseId: student.id,
      source,
      workspace,
      canManage,
      readError: credentials.isError,
    });
    const scope = useRef({ caseId: student.id, canManage, version: 0 });
    if (scope.current.caseId !== student.id || (scope.current.canManage && !canManage))
      scope.current.version += 1;
    scope.current.caseId = student.id;
    scope.current.canManage = canManage;
    latest.current = {
      caseId: student.id,
      source,
      workspace,
      canManage,
      readError: credentials.isError,
    };
    const [emailEditor, setEmailEditor] = useState<StudentCredentialsRecipient | null>(null);
    const [emailBusy, setEmailBusy] = useState(false);
    const [accessEditorCase, setAccessEditorCase] = useState<string | null>(null);
    const [familyCorrectionOpen, setFamilyCorrectionOpen] = useState(false);
    const canCorrectFamily =
      canManage &&
      ![4, 5].includes(student.backendStatus ?? -1) &&
      hasGrantedPermission(permissions, 'Students.Records.Changes.View') &&
      hasGrantedPermission(permissions, 'Students.Records.Changes.Add');
    const canOpenProfile = hasGrantedPermission(
      permissions,
      studentPermissions.records.studentList
    );
    const busy =
      working ||
      mutation.isLoading ||
      retryMutation.isLoading ||
      linkMutation.isLoading ||
      Boolean(emailEditor) ||
      accessEditorCase === student.id ||
      familyCorrectionOpen ||
      emailBusy;
    const unavailable =
      credentials.isFetching || credentials.isError || mustRefresh || !workspace?.concurrencyStamp;
    const canEnableStudentAccess = Boolean(
      canManage &&
      !studentRestricted &&
      workspace?.canEnableStudentAccess &&
      workspace.studentAccessEnabled === false
    );
    useEffect(() => {
      if (!canEnableStudentAccess || accessEditorCase !== student.id) setAccessEditorCase(null);
    }, [canEnableStudentAccess, accessEditorCase, student.id]);
    const parentCandidate = sibling?.candidates.find(
      (candidate) => candidate.relationship === relationship
    );
    const existingParent = Boolean(
      sibling?.enabled &&
      (parentCandidate || sibling.isLinked) &&
      (!sibling.linkedRelationship || sibling.linkedRelationship === relationship)
    );
    const canLink = Boolean(
      existingParent &&
      !sibling?.isLinked &&
      sibling?.canLink &&
      ['Available', 'SelectParent'].includes(sibling.status) &&
      parentCandidate &&
      parentCandidate.email === adult?.email &&
      student.studentEnrollmentId &&
      student.backendStatus !== 5 &&
      workspace?.guardianAccessEnabled !== false &&
      canManage
    );
    const parentState = useMemo(
      () =>
        getStudentParentSiblingActivationState(
          student.id,
          workspace,
          credentials.isFetching || credentials.isError,
          relationship,
          adult?.relationship === 'guardian'
            ? { expectedEmail: adult.email?.trim() || '', confirmRecipientAccess: confirmed }
            : undefined
        ),
      [
        student.id,
        workspace,
        credentials.isFetching,
        credentials.isError,
        relationship,
        adult?.relationship,
        adult?.email,
        confirmed,
      ]
    );
    useEffect(() => {
      onParentStateChange?.(parentState);
    }, [onParentStateChange, parentState]);
    useEffect(() => {
      onBusyChange?.(busy);
    }, [busy, onBusyChange]);
    useEffect(() => {
      mounted.current = true;
      return () => {
        mounted.current = false;
        onBusyChange?.(false);
      };
    }, [onBusyChange]);
    const previousIdentity = useRef({
      adult: adultIdentity,
      student: studentRecipient?.email,
      caseId: student.id,
    });
    useEffect(() => {
      const previous = previousIdentity.current;
      const caseChanged = previous.caseId !== student.id;
      const adultChanged = previous.adult !== adultIdentity;
      const studentChanged = previous.student !== studentRecipient?.email;
      if (caseChanged || adultChanged || studentChanged) {
        setSelected((current) => ({
          caseId: student.id,
          student: caseChanged || studentChanged ? false : current.student,
          guardian: caseChanged || adultChanged ? false : current.guardian,
        }));
        if (adultChanged || caseChanged) setConfirmation('');
        setErrors((current) =>
          Object.fromEntries(
            Object.entries(current).filter(
              ([key]) =>
                !caseChanged &&
                !(studentChanged && key.startsWith('student:')) &&
                !(adultChanged && key.startsWith('guardian:'))
            )
          )
        );
        setEmailEditor(null);
      }
      previousIdentity.current = {
        adult: adultIdentity,
        student: studentRecipient?.email,
        caseId: student.id,
      };
    }, [adultIdentity, studentRecipient?.email, student.id]);
    const eligible = (recipient: StudentCredentialsRecipient | undefined, current = workspace) =>
      Boolean(
        recipient &&
        !recipient.appAccessOff &&
        emailSchema.isValidSync(recipient.email?.trim() || '') &&
        !queued(recipient) &&
        (recipient.canSend || recipient.canSendExistingParentHelp) &&
        (!(
          recipient.accountType === 'guardian' &&
          current?.parentSibling?.enabled &&
          current.parentSibling.isLinked
        ) ||
          recipient.canSendExistingParentHelp === true) &&
        (recipient.accountType === 'student' || current?.guardianAccessEnabled !== false) &&
        // A returned existing-account candidate must be explicitly linked before any send.
        !(
          recipient.accountType === 'guardian' &&
          current?.parentSibling?.enabled &&
          current.parentSibling.candidates.some(
            (candidate) => candidate.relationship === recipient.relationship
          ) &&
          !current.parentSibling.isLinked
        )
      );
    const enrollmentActive = Boolean(student.studentEnrollmentId);
    const parentNeedsReview =
      compact &&
      (requiresParentLoginReview(adult?.blockedReason) ||
        requiresParentLoginReview(sibling?.blockedReason));
    const parentReviewMessage = hasGrantedPermission(
      permissions,
      studentPermissions.records.guardianAccess
    )
      ? 'Check the existing login and its linked students.'
      : 'Ask a school administrator to review this parent login.';
    const canChooseForSend = (recipient?: StudentCredentialsRecipient) =>
      !compact ||
      (emailSchema.isValidSync(recipient?.email?.trim() || '') &&
        (!enrollmentActive || eligible(recipient)));
    const studentSelectionBlocked = studentRestricted || !canChooseForSend(studentRecipient);
    const parentSelectionBlocked = adultRestricted || parentNeedsReview || !canChooseForSend(adult);
    const selectionBlocked = { student: studentSelectionBlocked, guardian: parentSelectionBlocked };
    useEffect(() => {
      // A blocked recipient must be selected again if they become eligible later.
      if (!workspace || credentials.isFetching || credentials.isError) return;
      setSelected((current) =>
        (studentSelectionBlocked && current.student) || (parentSelectionBlocked && current.guardian)
          ? {
              ...current,
              student: current.student && !studentSelectionBlocked,
              guardian: current.guardian && !parentSelectionBlocked,
            }
          : current
      );
    }, [
      workspace,
      credentials.isFetching,
      credentials.isError,
      studentSelectionBlocked,
      parentSelectionBlocked,
    ]);
    // canSend includes deliberate resends after the server cooldown. Successful or
    // queued recipients never belong to the ordinary first-send batch.
    const activeSelected = {
      student:
        selected.caseId === student.id &&
        selected.student &&
        !studentSelectionBlocked &&
        !queued(studentRecipient) &&
        !requiresCredentialResendConfirmation(studentRecipient?.delivery),
      guardian:
        selected.caseId === student.id &&
        selected.guardian &&
        !parentSelectionBlocked &&
        !queued(adult) &&
        !requiresCredentialResendConfirmation(adult?.delivery),
    };
    const chosen = [
      activeSelected.student ? studentRecipient : undefined,
      activeSelected.guardian ? adult : undefined,
    ].filter(Boolean) as StudentCredentialsRecipient[];
    const canSend =
      canManage &&
      !unavailable &&
      !busy &&
      chosen.length > 0 &&
      chosen.length === Number(activeSelected.student) + Number(activeSelected.guardian) &&
      chosen.every(
        (recipient) =>
          eligible(recipient) && (recipient.accountType === 'student' || confirmed || taskDrawer)
      );
    const authorizingParent =
      taskDrawer &&
      activeSelected.guardian &&
      !adult?.hasLinkedAccount &&
      !adult?.canSendExistingParentHelp;
    const selectedCount = Number(activeSelected.student) + Number(activeSelected.guardian);
    const accessReady = chosen.every(
      (recipient) =>
        emailSchema.isValidSync(recipient.email?.trim() || '') &&
        !queued(recipient) &&
        !requiresCredentialResendConfirmation(recipient.delivery) &&
        (recipient.accountType === 'student'
          ? workspace?.studentAccessEnabled !== false
          : workspace?.guardianAccessEnabled !== false) &&
        (recipient.accountType !== 'guardian' || confirmed)
    );
    const selectionCanSend =
      selectedCount > 0 &&
      selectedCount === chosen.length &&
      canManage &&
      !unavailable &&
      !busy &&
      accessReady &&
      (!student.studentEnrollmentId || chosen.every((recipient) => eligible(recipient)));
    const activationBlocked =
      showRecipientTable &&
      canManage &&
      !credentials.isError &&
      [studentRecipient, adult].some(
        (recipient) =>
          recipient && !eligible(recipient) && activationRequired(recipient.blockedReason)
      );
    const getSendDisabledReason = () => {
      if (!canManage) return 'You do not have permission to send login details.';
      if (busy || credentials.isFetching) return 'Wait for App Login to finish updating.';
      if (unavailable) return 'Refresh App Login before sending login details.';
      if (activationBlocked) {
        const nextTask = getStudentPendingTasks(student)[0];
        return nextTask?.view === 'roll-number' && !hasAssignedRollNumber(student)
          ? 'Assign a roll number, then select Save & Activate in Student Setup.'
          : 'Activate the student in Student Setup before sending login details.';
      }
      if (!selectedCount) return 'Select at least one recipient to send login details.';

      const recipient = chosen.find((target) => !eligible(target));
      if (recipient && !emailSchema.isValidSync(recipient.email?.trim() || ''))
        return 'Add a valid email for each selected recipient.';
      return getOnboardingMessage(
        recipient?.blockedReason,
        'Review the selected recipients before sending login details.'
      );
    };
    const sendDisabledReason =
      showRecipientTable && !canSend && !(combinedActivation && compact)
        ? getSendDisabledReason()
        : '';
    useEffect(() => {
      onSelectionStateChange?.({
        selectedCount,
        canSend: selectionCanSend,
        parentSelected: activeSelected.guardian,
      });
    }, [onSelectionStateChange, selectedCount, selectionCanSend, activeSelected.guardian]);
    const currentRequest = (caseId: string) =>
      mounted.current && latest.current.caseId === caseId && latest.current.canManage;
    const accept = (result: StudentCredentialsWorkspace, baseSource: typeof source) => {
      if (!currentRequest(result.caseId)) return;
      setCommand({ source: baseSource, value: result });
    };
    const refetchCurrent = async (caseId: string) => {
      setMustRefresh(true);
      const result = await credentials.refetch();
      if (
        result.isError ||
        result.error ||
        !currentRequest(caseId) ||
        !result.data ||
        result.data.caseId !== caseId ||
        !result.data.concurrencyStamp
      )
        return undefined;
      accept(result.data, latest.current.source);
      setMustRefresh(false);
      return result.data;
    };
    const send = async (
      only?: StudentCredentialsRecipient,
      resend = false,
      options: {
        targets?: StudentCredentialsRecipient[];
        workspace?: StudentCredentialsWorkspace;
        allowRefreshInProgress?: boolean;
        notifySuccess?: boolean;
        authorizedAdult?: string;
      } = {}
    ): Promise<StudentCredentialSendSummary> => {
      const currentWorkspace = options.workspace ?? workspace;
      const targets = only ? [only] : (options.targets ?? chosen);
      const summary: StudentCredentialSendSummary = {
        requested: targets.length,
        submitted: 0,
        queued: 0,
        failed: 0,
      };
      if (
        submitting.current ||
        busy ||
        (unavailable && !options.allowRefreshInProgress) ||
        !canManage ||
        !currentWorkspace
      ) {
        summary.failed = summary.requested;
        return summary;
      }
      const currentTargets = targets.map((target) =>
        currentWorkspace.recipients.find(
          (recipient) =>
            recipientKey(recipient) === recipientKey(target) && recipient.email === target.email
        )
      );
      if (
        !targets.length ||
        currentTargets.some((recipient) => !recipient) ||
        !currentTargets.every(
          (recipient) =>
            recipient &&
            eligible(recipient, currentWorkspace) &&
            requiresCredentialResendConfirmation(recipient.delivery) === resend &&
            (recipient.accountType === 'student' ||
              confirmed ||
              options.authorizedAdult === ownerIdentity(currentWorkspace, relationship))
        )
      )
        return { ...summary, failed: summary.requested };
      const caseId = student.id;
      const operationVersion = scope.current.version;
      const isCurrent = () => currentRequest(caseId) && scope.current.version === operationVersion;
      const reviewedAdult = ownerIdentity(currentWorkspace, relationship);
      let current = currentWorkspace;
      let observedSource = options.workspace ? latest.current.source : source;
      submitting.current = true;
      setWorking(true);
      try {
        // Each recipient is an independent write. The next request must await its returned stamp.
        /* eslint-disable no-restricted-syntax, no-await-in-loop */
        for (const target of targets) {
          if (!isCurrent()) break;
          // A background response must never be overwritten by a captured batch snapshot.
          if (latest.current.source !== observedSource) {
            if (latest.current.readError) {
              setMustRefresh(true);
              break;
            }
            const refreshed = latest.current.workspace;
            if (!refreshed || refreshed.caseId !== caseId) break;
            current = refreshed;
            observedSource = latest.current.source;
          }
          const recipient = current.recipients.find(
            (item) => recipientKey(item) === recipientKey(target)
          );
          if (
            !recipient ||
            recipient.email !== target.email ||
            (recipient.accountType === 'guardian' &&
              ownerIdentity(current, relationship) !== reviewedAdult)
          ) {
            setConfirmation('');
            setSelected({ caseId, student: false, guardian: false });
            setErrors((previous) => ({
              ...previous,
              [recipientKey(target)]:
                'The saved recipient changed. Refresh App Login and review before sending.',
            }));
            break;
          }
          if (
            !eligible(recipient, current) ||
            requiresCredentialResendConfirmation(recipient.delivery) !== resend
          ) {
            setErrors((previous) => ({
              ...previous,
              [recipientKey(target)]: getOnboardingMessage(
                recipient.blockedReason,
                'Login details cannot be sent yet. Review the onboarding requirements.'
              ),
            }));
            break;
          }
          const key = recipientKey(recipient);
          setErrors((previous) => {
            const next = { ...previous };
            delete next[key];
            return next;
          });
          try {
            const result = await sendCredentials({
              id: caseId,
              accountType: recipient.accountType,
              relationship: recipient.relationship,
              expectedEmail: recipient.email!.trim(),
              concurrencyStamp: current.concurrencyStamp,
              confirmRecipientAccess: recipient.accountType === 'guardian',
              ...(recipient.canSendExistingParentHelp ? { sendExistingParentHelp: true } : {}),
            }).unwrap();
            if (!isCurrent()) break;
            if (result.caseId !== caseId || !result.concurrencyStamp) break;
            current = result;
            accept(result, observedSource);
            const updated = result.recipients.find((item) => recipientKey(item) === key);
            if (updated?.delivery?.status === 'Sent') {
              summary.submitted += 1;
              if (options.notifySuccess !== false)
                shikshaMitraToast.success({ message: 'Login email submitted for sending.' });
            } else if (queued(updated)) {
              summary.queued += 1;
              if (options.notifySuccess !== false)
                shikshaMitraToast.info({ message: 'Login email is queued.' });
            } else
              setErrors((previous) => ({
                ...previous,
                [key]: getOnboardingMessage(
                  updated?.delivery?.message || updated?.blockedReason,
                  'Login details could not be requested. Refresh and try again.'
                ),
              }));
            // Successful recipients are removed from the next shared action, including partial failure.
            if (queued(updated) || updated?.delivery?.status === 'Sent')
              setSelected((previous) => ({ ...previous, [recipient.accountType]: false }));
          } catch (error) {
            if (!isCurrent()) break;
            const message = getOnboardingErrorMessage(
              error,
              'Login details could not be requested. Refresh and review status before retrying.'
            );
            setErrors((previous) => ({
              ...previous,
              [key]: 'Request failed. Review the current email status before retrying.',
            }));
            shikshaMitraToast.error({ message });
            // The server may have committed an uncertain write. Read before sending another person;
            // never replay this recipient automatically.
            try {
              const refreshed = await refetchCurrent(caseId);
              if (!refreshed) break;
              current = refreshed;
              observedSource = latest.current.source;
              const recovered = refreshed.recipients.find((item) => recipientKey(item) === key);
              if (recovered?.delivery?.status === 'Sent') {
                summary.submitted += 1;
                if (options.notifySuccess !== false)
                  shikshaMitraToast.success({ message: 'Login email submitted for sending.' });
                setErrors((previous) => {
                  const next = { ...previous };
                  delete next[key];
                  return next;
                });
                setSelected((previous) => ({ ...previous, [recipient.accountType]: false }));
              } else if (queued(recovered)) {
                summary.queued += 1;
                if (options.notifySuccess !== false)
                  shikshaMitraToast.info({ message: 'Login email is queued.' });
                setErrors((previous) => {
                  const next = { ...previous };
                  delete next[key];
                  return next;
                });
                setSelected((previous) => ({ ...previous, [recipient.accountType]: false }));
              }
            } catch {
              break;
            }
          }
        }
        /* eslint-enable no-restricted-syntax, no-await-in-loop */
      } finally {
        submitting.current = false;
        if (mounted.current) setWorking(false);
      }
      summary.failed = Math.max(0, summary.requested - summary.submitted - summary.queued);
      return summary;
    };
    const sendSelected = async (afterActivation = false): Promise<StudentCredentialSendSummary> => {
      const targets = [...chosen];
      if (!targets.length) return { requested: 0, submitted: 0, queued: 0, failed: 0 };
      if (!afterActivation) return send(undefined, false, { targets, notifySuccess: false });

      let refreshed = await refetchCurrent(student.id).catch(() => undefined);
      if (!refreshed)
        return { requested: targets.length, submitted: 0, queued: 0, failed: targets.length };
      const parent = targets.find((target) => target.accountType === 'guardian');
      const candidate = refreshed.parentSibling?.candidates.find(
        (item) => item.relationship === parent?.relationship && item.email === parent.email
      );
      let linked = 0;
      const sameReviewedParent =
        candidate &&
        parentCandidate &&
        candidate.userId === parentCandidate.userId &&
        candidate.email === parentCandidate.email &&
        candidate.relationship === parentCandidate.relationship;
      if (parent && candidate && !sameReviewedParent) {
        setConfirmation('');
        setErrors((previous) => ({
          ...previous,
          [recipientKey(parent)]:
            'The parent login changed. Refresh App Login and confirm the parent again.',
        }));
      }
      if (parent && candidate && sameReviewedParent && confirmed) {
        try {
          if (!refreshed.parentSibling?.isLinked) {
            refreshed = await linkParent({
              id: student.id,
              concurrencyStamp: refreshed.concurrencyStamp,
              confirmExistingParentAccess: true,
              siblingParentSelection: {
                relationship: candidate.relationship,
                expectedEmail: candidate.email,
                expectedUserId: candidate.userId,
              },
            }).unwrap();
            accept(refreshed, latest.current.source);
          }
          if (refreshed.parentSibling?.isLinked) {
            linked = 1;
            setSelected((previous) => ({ ...previous, guardian: false }));
          }
        } catch (error) {
          setErrors((previous) => ({
            ...previous,
            [recipientKey(parent)]: getOnboardingErrorMessage(
              error,
              'Parent linking failed. Refresh and retry.'
            ),
          }));
        }
      }
      // Siblings use the existing Parent login. Activation must not send new credentials or sign-in help.
      const emailTargets = targets.filter(
        (target) => target.accountType !== 'guardian' || !candidate
      );
      const result = emailTargets.length
        ? await send(undefined, false, {
            targets: emailTargets,
            workspace: refreshed,
            allowRefreshInProgress: true,
            notifySuccess: false,
          })
        : { requested: 0, submitted: 0, queued: 0, failed: 0 };
      return candidate
        ? { ...result, requested: targets.length, linked, failed: result.failed + (linked ? 0 : 1) }
        : result;
    };
    const sendSelectedRef = useRef(sendSelected);
    sendSelectedRef.current = sendSelected;
    const refresh = () => {
      if (busy || credentials.isFetching) return;
      refetchCurrent(student.id).catch(() => {
        /* Keep actions locked until current status is available. */
      });
    };
    const refreshRef = useRef(refresh);
    refreshRef.current = refresh;
    useImperativeHandle(
      ref,
      () => ({
        sendSelected: (afterActivation) => sendSelectedRef.current(afterActivation),
        refresh: () => refreshRef.current(),
        prepareSend: () => {
          // Activation can refresh the workspace and clear recipient selections.
          // Preserve this explicitly reviewed selection while the server commits activation.
          const prepared = sendSelectedRef.current;
          return () => prepared(true);
        },
      }),
      []
    );
    const runParentCommand = async (retry = false, authorizedAdult?: string) => {
      if (submitting.current || busy || unavailable || !workspace || !canManage) return;
      if (
        !retry &&
        (!canLink || (!confirmed && authorizedAdult !== adultIdentity) || !parentCandidate)
      )
        return;
      if (retry && !sibling?.canRetrySetup) return;
      submitting.current = true;
      setWorking(true);
      const caseId = student.id;
      const operationVersion = scope.current.version;
      const isCurrent = () => currentRequest(caseId) && scope.current.version === operationVersion;
      try {
        const result = retry
          ? await retryParentSetup({
              id: caseId,
              concurrencyStamp: workspace.concurrencyStamp,
            }).unwrap()
          : await linkParent({
              id: caseId,
              concurrencyStamp: workspace.concurrencyStamp,
              siblingParentSelection: {
                relationship: parentCandidate!.relationship,
                expectedEmail: parentCandidate!.email,
                expectedUserId: parentCandidate!.userId,
              },
              confirmExistingParentAccess: true,
            }).unwrap();
        if (!isCurrent()) return;
        accept(result, source);
        setConfirmation('');
        if (retry) shikshaMitraToast.success({ message: 'Original parent setup requested.' });
        else if (result.parentSibling?.isLinked)
          shikshaMitraToast.success({ message: 'Parent linked.' });
        else
          shikshaMitraToast.warning({ message: 'Parent linking needs review. Refresh and retry.' });
      } catch (error) {
        if (isCurrent()) {
          setConfirmation('');
          shikshaMitraToast.error({
            message: getOnboardingErrorMessage(
              error,
              retry
                ? 'Parent setup could not be retried.'
                : 'Parent could not be linked. Refresh and retry.'
            ),
          });
          try {
            await refetchCurrent(caseId);
          } catch {
            /* A failed refresh keeps actions unavailable until staff refresh. */
          }
        }
      } finally {
        submitting.current = false;
        if (mounted.current) setWorking(false);
      }
    };
    const confirmAccess = (name?: string | null) => (
      <FormControlLabel
        sx={{ m: 0 }}
        control={
          <Checkbox
            size="small"
            checked={confirmed}
            disabled={busy || !canManage}
            onChange={(_, checked) => setConfirmation(checked ? adultIdentity : '')}
          />
        }
        label={`I confirm ${name?.trim() || 'this person'} may access ${student.studentName} in the app.`}
      />
    );
    if (!workspace && !credentials.isError && (credentials.isLoading || credentials.isFetching))
      return (
        <Stack spacing={1} role="status" aria-label="Loading credentials" aria-busy>
          <Skeleton variant="rounded" height={40} />
          <Skeleton variant="rounded" height={40} />
          <Skeleton variant="rounded" width={160} height={30} />
        </Stack>
      );
    if (!workspace && credentials.isError)
      return (
        <StudentFeedback notificationKey="STU-1013" presentation="toast" severity="error">
          Credentials could not be loaded. Try again.
        </StudentFeedback>
      );
    if (!recipients.length)
      return (
        <StudentFeedback
          notificationKey="STU-1014"
          presentation="inline"
          severity="info"
          action={
            !setupLayout && (
              <Button
                size="small"
                disabled={credentials.isFetching}
                startIcon={<Iconify icon="mdi:refresh" width={18} />}
                onClick={refresh}
              >
                Refresh
              </Button>
            )
          }
        >
          No saved account-owner profiles are available. Complete the student&apos;s contact details
          in Student Records, then refresh.
        </StudentFeedback>
      );

    const renderRecipient = (
      recipient: StudentCredentialsRecipient | undefined,
      accountType: AccountType
    ) => {
      const isAdult = accountType === 'guardian';
      const email = recipient?.email?.trim() || '';
      const validEmail = emailSchema.isValidSync(email);
      const needsParentReview = isAdult && parentNeedsReview;
      const existingLoginFound =
        compact &&
        isAdult &&
        existingParent &&
        !sibling?.isLinked &&
        parentCandidate?.email === email;
      const existingLoginLinked =
        compact && isAdult && existingParent && sibling?.isLinked && sibling.status === 'Linked';
      const key = recipient ? recipientKey(recipient) : accountType;
      const delivery = recipient?.delivery;
      const needsResend = requiresCredentialResendConfirmation(delivery);
      const editable = canManage && recipient?.canEditEmail;
      const emailError = !validEmail
        ? editable
          ? email
            ? 'Enter a valid email, such as name@example.com.'
            : taskDrawer
              ? undefined
              : 'Add an email before sending login details.'
          : email
            ? 'The saved email is invalid. Correct it in Student Records, then refresh.'
            : `No email is saved for this ${isAdult ? relationshipLabels[recipient?.relationship || 'guardian'].toLowerCase() : 'student'}. Add their own email in Student Records, then refresh.`
        : undefined;
      const correctionRelationship = recipient?.relationship;
      const familyRelationship =
        correctionRelationship === 'father' ||
        correctionRelationship === 'mother' ||
        correctionRelationship === 'guardian'
          ? correctionRelationship
          : undefined;
      const reason = !canManage
        ? 'Ask authorized staff to send login details.'
        : isAdult && sibling?.enabled && !sibling.canLink && sibling.blockedReason
          ? getOnboardingMessage(sibling.blockedReason, 'Ask authorized staff to link this parent.')
          : isAdult && existingParent && !sibling?.isLinked
            ? sibling?.blockedReason
            : recipient && !eligible(recipient) && !queued(recipient) && validEmail
              ? recipient.blockedReason ||
                (needsResend
                  ? undefined
                  : 'Login details cannot be sent yet. Review the onboarding requirements.')
              : undefined;
      const accepted = queued(recipient) || delivery?.status === 'Sent';
      const activationReason = showRecipientTable && activationRequired(reason);
      const error = accepted ? undefined : errors[key];
      const failed = !accepted && Boolean(error || delivery?.status === 'Failed');
      const retryAllowed =
        failed &&
        eligible(recipient) &&
        canManage &&
        !unavailable &&
        !busy &&
        (!isAdult || confirmed || taskDrawer);
      const showEmailError = Boolean(emailError && activeSelected[accountType]);
      const recordsAccessOff = recipient?.appAccessOff === true;
      const recordsAccessLink =
        recordsAccessOff &&
        recipient.relationship !== 'guardian' &&
        student.studentId &&
        hasGrantedPermission(permissions, studentPermissions.records.studentList) &&
        hasGrantedPermission(permissions, studentPermissions.records.appAccess)
          ? `${studentPaths.records.studentList}?student=${encodeURIComponent(student.studentId)}&view=overview#student-app-access-${recipient.relationship}`
          : null;
      const accessOff =
        recordsAccessOff ||
        (compact &&
          (isAdult
            ? workspace?.guardianAccessEnabled === false
            : workspace?.studentAccessEnabled === false));
      const showConsent =
        !needsParentReview &&
        (!compact ||
          (!setupLayout && (needsResend || confirmed)) ||
          activeSelected.guardian ||
          parentValidationAttempt ||
          (existingParent && !sibling?.isLinked));
      let status: { text: string; color: 'default' | 'warning' | 'info' | 'error' | 'success' };
      if (recordsAccessOff) status = { text: 'Access Off', color: 'default' };
      else if (accessOff) status = { text: 'Off', color: 'default' };
      else if (!validEmail) status = { text: 'Email needed', color: 'warning' };
      else if (queued(recipient)) status = { text: 'Queued', color: 'info' };
      else if (delivery?.status === 'Sent')
        status = { text: 'Login details sent', color: 'success' };
      else if (failed) status = { text: 'Failed', color: 'error' };
      else if (needsParentReview) status = { text: 'Parent login needs review', color: 'warning' };
      else if (existingLoginLinked)
        status = { text: 'Existing parent login linked', color: 'success' };
      else if (existingLoginFound) status = { text: 'Existing parent login found', color: 'info' };
      else if (compact && eligible(recipient) && !(isAdult && existingParent))
        status = { text: 'Ready to send', color: 'success' };
      else status = { text: 'Email saved', color: compact ? 'default' : 'success' };
      const visibleReason = needsParentReview
        ? parentReviewMessage
        : existingLoginLinked && !accessOff
          ? 'The parent can sign in with their current password.'
          : reason &&
              !activationReason &&
              (!compact ||
                activeSelected[accountType] ||
                (enrollmentActive &&
                  selectionBlocked[accountType] &&
                  validEmail &&
                  !accepted &&
                  !recordsAccessOff &&
                  !(existingLoginFound && canLink)))
            ? getOnboardingMessage(reason, 'Review the login requirements before sending.')
            : undefined;
      const editEmail = () => {
        setConfirmation('');
        setEmailEditor(recipient ?? null);
      };
      const emailActionLabel = `${email ? 'Update' : 'Add'} ${isAdult && recipient ? relationshipLabel(recipient) : 'Student'} email`;
      const selectionControl = (
        <Checkbox
          size="small"
          checked={Boolean(activeSelected[accountType])}
          disabled={
            busy ||
            !canManage ||
            !recipient ||
            accepted ||
            needsResend ||
            selectionBlocked[accountType]
          }
          slotProps={{
            input: {
              'aria-label': isAdult ? 'Send to parent / guardian' : 'Send to student',
            },
          }}
          onChange={(_, checked) =>
            setSelected((previous) => ({
              ...previous,
              caseId: student.id,
              [accountType]: checked,
            }))
          }
        />
      );
      const personSelector = isAdult && adults.length > 1 && (
        <Box
          sx={{
            flex: 1,
            minWidth: 0,
          }}
          data-parent-sibling-selection
        >
          <ShakingTextField
            error={Boolean(parentValidationAttempt && parentState.blockedReason && !relationship)}
          >
            <CustomSelect
              size="small"
              fullWidth
              label="Person"
              name="relationship"
              value={relationship}
              disabled={
                busy ||
                Boolean(sibling?.linkedRelationship || sibling?.selectedRelationship) ||
                adults.some((item) => item.hasLinkedAccount) ||
                Boolean(
                  sibling?.enabled &&
                  sibling.candidates.length &&
                  !sibling.canLink &&
                  !sibling.isLinked
                )
              }
              options={adults.map((item) => ({
                value: item.relationship,
                label: `${relationshipLabel(item)}${item.name?.trim() ? ` — ${item.name}` : ''}${item.email?.trim() ? ` · ${item.email}` : ''}`,
              }))}
              onChange={(value) => {
                setChoice({ caseId: student.id, relationship: String(value) });
                setConfirmation('');
                setSelected((previous) => ({ ...previous, guardian: false }));
                setErrors((previous) =>
                  Object.fromEntries(
                    Object.entries(previous).filter(
                      ([errorKey]) => !errorKey.startsWith('guardian:')
                    )
                  )
                );
              }}
              helperText={
                parentValidationAttempt &&
                parentState.blockedReason &&
                !relationship &&
                sibling?.canLink
                  ? 'Choose Father or Mother before activating.'
                  : undefined
              }
            />
          </ShakingTextField>
        </Box>
      );
      const showParentActions =
        canLink ||
        sibling?.status === 'SetupFailed' ||
        parentCandidate?.setupStatus === 'Failed' ||
        sibling?.status === 'SetupPending' ||
        parentCandidate?.setupStatus === 'Pending' ||
        (existingParent && sibling?.canRetrySetup && canManage);
      const resendAction = needsResend && !queued(recipient) && (
        <Button
          type="button"
          size="small"
          variant="outlined"
          color={setupLayout ? 'inherit' : undefined}
          sx={{ alignSelf: 'flex-start' }}
          disabled={
            !canManage ||
            unavailable ||
            busy ||
            !eligible(recipient) ||
            (isAdult && !taskDrawer && !setupLayout && !confirmed)
          }
          onClick={() =>
            setResendTarget({ caseId: student.id, recipient: recipient!, adultIdentity })
          }
        >
          {setupLayout ? 'Resend' : 'Resend login details'}
        </Button>
      );
      const details = (
        <>
          {recordsAccessOff &&
            (recordsAccessLink ? (
              <Button
                component={RouterLink}
                href={recordsAccessLink}
                size="small"
                color="inherit"
                sx={{ alignSelf: 'flex-start' }}
              >
                Manage in Student Records
              </Button>
            ) : (
              <Typography variant="caption" color="text.secondary">
                Ask authorized staff to manage access in Student Records.
              </Typography>
            ))}
          {isAdult && adults.length === 1 && !compact && !taskDrawer && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ pl: { sm: 3.5 }, overflowWrap: 'anywhere' }}
            >
              {recipient?.name?.trim() || 'Name not recorded'} ·{' '}
              {recipient ? relationshipLabel(recipient) : 'Guardian'}
            </Typography>
          )}
          {recipient?.pendingEmail && (
            <Typography
              variant="caption"
              role="status"
              sx={{ pl: { sm: 3.5 }, overflowWrap: 'anywhere' }}
              color="text.secondary"
            >
              {!showRecipientTable && <>Current login: {email || 'No email saved'} · </>}
              {recipient.emailChangeStatus === 'Expired'
                ? 'Verification expired'
                : recipient.emailChangeStatus === 'Stale'
                  ? 'New verification needed'
                  : recipient.emailChangeStatus === 'Pending'
                    ? 'Verification queued'
                    : 'Awaiting verification'}
              : {recipient.pendingEmail}
            </Typography>
          )}
          {isAdult && recipient && (taskDrawer ? showParentActions : showConsent) && (
            <Box sx={{ pl: { sm: 3.5 } }}>
              <Stack
                direction={compact ? { xs: 'column', sm: 'row' } : 'column'}
                alignItems={compact ? { xs: 'flex-start', sm: 'center' } : 'flex-start'}
                justifyContent="space-between"
              >
                {!taskDrawer && confirmAccess(recipient.name)}
                {canLink && (
                  <LoadingButton
                    type="button"
                    size="small"
                    variant="outlined"
                    startIcon={<Iconify icon="mdi:account-link-outline" width={18} />}
                    loading={working && linkMutation.isLoading}
                    disabled={busy || unavailable || (!taskDrawer && !confirmed)}
                    onClick={() => runParentCommand(false, taskDrawer ? adultIdentity : undefined)}
                    sx={{ flexShrink: 0 }}
                  >
                    Confirm &amp; link parent
                  </LoadingButton>
                )}
              </Stack>
              {existingParent && !compact && !taskDrawer && (
                <Typography variant="caption" color="text.secondary" display="block">
                  {sibling?.isLinked
                    ? 'Linked existing parent. Sign-in help uses the existing login; no new password is created.'
                    : 'Confirm access to link the existing parent login. Their password stays unchanged.'}
                </Typography>
              )}
              {!compact &&
                !taskDrawer &&
                existingParent &&
                !sibling?.isLinked &&
                !student.studentEnrollmentId && (
                  <Typography variant="caption" color="text.secondary" display="block">
                    {sibling?.requiresOnboardingConfirmation
                      ? 'Activate the student, then confirm and link this parent here.'
                      : 'Save & Activate will link this student to the reviewed parent login.'}
                  </Typography>
                )}
              {(sibling?.status === 'SetupFailed' || parentCandidate?.setupStatus === 'Failed') && (
                <Typography variant="body2" color="text.secondary">
                  {sibling?.canRetrySetup && canManage
                    ? 'Original parent account setup failed.'
                    : 'Original parent setup failed. Ask authorized staff to review it.'}
                </Typography>
              )}
              {!compact &&
                (sibling?.status === 'SetupPending' ||
                  parentCandidate?.setupStatus === 'Pending') && (
                  <Typography variant="body2" color="text.secondary">
                    Original parent account setup is pending.
                  </Typography>
                )}
              {existingParent && sibling?.canRetrySetup && canManage && (
                <LoadingButton
                  type="button"
                  size="small"
                  variant="outlined"
                  startIcon={<Iconify icon="mdi:refresh" width={18} />}
                  disabled={busy || unavailable}
                  onClick={() => runParentCommand(true)}
                >
                  Retry parent setup
                </LoadingButton>
              )}
            </Box>
          )}
          {(error || visibleReason) && (
            <Typography
              variant="body2"
              color={error ? 'error.main' : 'text.secondary'}
              sx={{ pl: { sm: 3.5 }, overflowWrap: 'anywhere' }}
            >
              {error || visibleReason}
            </Typography>
          )}
          {delivery &&
            !error &&
            !['NotRequested', 'Blocked'].includes(delivery.status) &&
            !(compact && delivery.status === 'Sent') && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ pl: { sm: 3.5 }, overflowWrap: 'anywhere' }}
              >
                {queued(recipient)
                  ? getOnboardingMessage(
                      delivery.message,
                      'Login email is queued. Refresh to check progress.'
                    )
                  : delivery.status === 'Sent'
                    ? `Accepted by the email sender${delivery.sentAt ? ` · ${fDateTime(delivery.sentAt, formatStr.split.dateTime)}` : ''}.`
                    : getOnboardingMessage(
                        delivery.message,
                        'Login email could not be sent. Refresh and try again.'
                      )}
              </Typography>
            )}
          {failed && !needsResend && (
            <Button
              size="small"
              variant="outlined"
              sx={{ alignSelf: 'flex-start' }}
              startIcon={<Iconify icon="mdi:refresh" width={18} />}
              disabled={!retryAllowed}
              onClick={() =>
                send(recipient, false, { authorizedAdult: taskDrawer ? adultIdentity : undefined })
              }
            >
              {isAdult
                ? taskDrawer && !recipient?.hasLinkedAccount
                  ? 'Grant access and retry email'
                  : 'Retry parent email'
                : 'Retry student email'}
            </Button>
          )}
          {!setupLayout && resendAction}
          {isAdult && canCorrectFamily && familyRelationship && student.studentId && (
            <FamilyEmailCorrectionActions
              key={`${student.id}:${familyRelationship}`}
              studentId={student.studentId}
              studentLabel={`${student.studentName} · ${student.applicationNumber}`}
              relationship={familyRelationship}
              canOpenProfile={canOpenProfile}
              canCorrect={!validEmail && !editable && Boolean(recipient?.name?.trim())}
              disabled={busy || unavailable}
              onDialogChange={setFamilyCorrectionOpen}
              onSaved={() => credentials.refetch()}
            />
          )}
        </>
      );
      const recipientLabel = isAdult ? 'Parent / guardian login' : 'Student login';
      const statusBadge = (
        <CustomTooltip
          title={
            needsParentReview
              ? parentReviewMessage
              : reason && !activationReason
                ? getOnboardingMessage(reason, 'Review the login requirements before sending.')
                : delivery?.status === 'Sent'
                  ? `Accepted by the email sender; inbox delivery is not confirmed${delivery.sentAt ? ` · ${fDateTime(delivery.sentAt, formatStr.split.dateTime)}` : ''}`
                  : ''
          }
        >
          <Label
            role="status"
            color={status.color}
            sx={{
              maxWidth: '100%',
              height: 'auto',
              minHeight: 24,
              whiteSpace: 'normal',
              lineHeight: 1.3,
              overflowWrap: 'anywhere',
            }}
          >
            {setupLayout && status.text === 'Login details sent' ? 'Login sent' : status.text}
          </Label>
        </CustomTooltip>
      );
      if (showRecipientTable) {
        const roleLabel = recipient
          ? relationshipLabel(recipient)
          : isAdult
            ? 'Parent / guardian'
            : 'Student';
        const showStatusBadge = status.text !== 'Email saved' && status.text !== 'Email needed';
        const showSetupSelection =
          canManage && recipient && !accepted && !needsResend && !selectionBlocked[accountType];
        const accessConfirmed = isAdult && !accessOff && recipient?.hasLinkedAccount;
        const columnCount = setupLayout ? 4 : 5;
        return (
          <TableBody aria-label={recipientLabel}>
            {personSelector && (
              <TableRow>
                <TableCell colSpan={columnCount}>{personSelector}</TableCell>
              </TableRow>
            )}
            <TableRow aria-label={recipientLabel}>
              {!setupLayout && (
                <TableCell align="center" padding="none">
                  {selectionControl}
                </TableCell>
              )}
              <TableCell component="th" scope="row">
                <Stack direction="row" alignItems="center" spacing={0.5}>
                  {setupLayout && showSetupSelection && selectionControl}
                  <Stack spacing={0.5} alignItems="flex-start" sx={{ minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                      {recipient?.name || (isAdult ? 'Parent / guardian' : student.studentName)}
                    </Typography>
                    {setupLayout ? (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ overflowWrap: 'anywhere' }}
                      >
                        {roleLabel}
                      </Typography>
                    ) : (
                      showStatusBadge && statusBadge
                    )}
                  </Stack>
                </Stack>
              </TableCell>
              {!setupLayout && <TableCell sx={{ overflowWrap: 'anywhere' }}>{roleLabel}</TableCell>}
              <TableCell>
                <Typography
                  variant="body2"
                  color={setupLayout && !email ? 'text.secondary' : undefined}
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  {email || 'No email added'}
                </Typography>
                {emailError && (!compact || activeSelected[accountType] || !editable) && (
                  <FormHelperText error={showEmailError}>{emailError}</FormHelperText>
                )}
              </TableCell>
              {setupLayout && (
                <TableCell>
                  <Stack spacing={0.25} alignItems="flex-start">
                    {showStatusBadge ? statusBadge : !accessConfirmed && '—'}
                    {accessConfirmed && (
                      <Typography variant="caption" color="text.secondary">
                        Access confirmed
                      </Typography>
                    )}
                  </Stack>
                </TableCell>
              )}
              {setupLayout ? (
                <TableCell align="right">
                  <Stack
                    direction="row"
                    spacing={0.75}
                    justifyContent="flex-end"
                    flexWrap="wrap"
                    useFlexGap
                  >
                    {editable && (
                      <Button
                        type="button"
                        size="small"
                        variant="outlined"
                        color="inherit"
                        aria-label={emailActionLabel}
                        disabled={busy || unavailable}
                        onClick={editEmail}
                      >
                        {email ? 'Edit email' : 'Add email'}
                      </Button>
                    )}
                    {resendAction}
                  </Stack>
                </TableCell>
              ) : (
                <TableCell align="center">
                  {editable && (
                    <CustomTooltip title={emailActionLabel}>
                      <span>
                        <IconButton
                          type="button"
                          size="small"
                          aria-label={emailActionLabel}
                          disabled={busy || unavailable}
                          onClick={editEmail}
                          sx={{ width: 44, height: 44 }}
                        >
                          <Iconify icon={email ? GlobalIcons.edit : 'mdi:plus'} width={16} />
                        </IconButton>
                      </span>
                    </CustomTooltip>
                  )}
                </TableCell>
              )}
            </TableRow>
            {Children.toArray(details.props.children).length > 0 && (
              <TableRow>
                <TableCell colSpan={columnCount}>
                  <Stack spacing={1} sx={{ minWidth: 0 }}>
                    {details}
                  </Stack>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        );
      }
      return (
        <Stack role="group" aria-label={recipientLabel} spacing={1} sx={{ minWidth: 0 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
            <FormControlLabel
              sx={{ m: 0, minWidth: 0 }}
              control={selectionControl}
              label={
                <Typography component="span" variant="body2" fontWeight={600}>
                  {isAdult ? 'Parent / guardian' : 'Student'}
                  {!isAdult && recipient?.name ? ` · ${recipient.name}` : ''}
                </Typography>
              }
            />
            {statusBadge}
          </Stack>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            alignItems={{ xs: 'stretch', sm: 'flex-start' }}
            sx={{ pl: { xs: 0, sm: 3.5 }, minWidth: 0 }}
          >
            {personSelector}
            <Box sx={{ flex: isAdult && adults.length > 1 ? 1.5 : 1, minWidth: 0 }}>
              <ShakingTextField error={showEmailError}>
                <TextField
                  fullWidth
                  size="small"
                  label={isAdult ? 'Parent / guardian email' : 'Student email'}
                  value={email}
                  disabled={busy}
                  slotProps={{ input: { readOnly: true } }}
                  error={showEmailError}
                  helperText={emailError}
                />
              </ShakingTextField>
            </Box>
            {editable && (
              <Button
                type="button"
                variant="outlined"
                size="small"
                startIcon={<Iconify icon="mdi:pencil-outline" width={18} />}
                disabled={busy || unavailable}
                sx={{ flexShrink: 0, alignSelf: { xs: 'flex-end', sm: 'flex-start' } }}
                onClick={editEmail}
              >
                {email ? 'Update email' : 'Add email'}
              </Button>
            )}
          </Stack>
          {details}
        </Stack>
      );
    };
    const enableStudentAccess = compact && canEnableStudentAccess && (
      <Button
        size="small"
        color="inherit"
        disabled={busy || unavailable}
        onClick={() => setAccessEditorCase(student.id)}
      >
        Enable student login
      </Button>
    );
    return (
      <Stack spacing={1} sx={{ minWidth: 0 }}>
        {credentials.isError && (
          <StudentFeedback notificationKey="STU-1013" presentation="toast" severity="error">
            Credentials could not be refreshed. Refresh again before sending.
          </StudentFeedback>
        )}
        <Box
          component="form"
          aria-label="Send credentials"
          aria-busy={busy || credentials.isFetching}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!taskDrawer && canSend && !combinedActivation) send();
          }}
        >
          <FormBusyRegion
            busy={working || emailBusy}
            label={emailBusy ? 'Saving email…' : 'Requesting credentials…'}
          >
            <Box
              component="fieldset"
              disabled={busy}
              inert={busy}
              sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
            >
              <Stack spacing={1.5}>
                {!compact && !taskDrawer && (
                  <Typography variant="body2" color="text.secondary">
                    Choose who should receive their own login details.
                  </Typography>
                )}
                {!showRecipientTable && renderRecipient(studentRecipient, 'student')}
                {canEnableStudentAccess && !compact && (
                  <Button
                    size="small"
                    color="inherit"
                    sx={{ alignSelf: 'flex-start' }}
                    disabled={busy || unavailable}
                    startIcon={<Iconify icon={GlobalIcons.admissionStudent} width={18} />}
                    onClick={() => setAccessEditorCase(student.id)}
                  >
                    Enable student login
                  </Button>
                )}
                {showRecipientTable ? (
                  <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
                    <Table
                      size="small"
                      aria-label="Login recipients"
                      sx={{
                        tableLayout: 'fixed',
                        minWidth: setupLayout ? 540 : undefined,
                        '& .MuiTableCell-root': { px: { xs: 0.5, sm: 1.5 } },
                        '& .MuiTableCell-paddingNone': { p: 0 },
                      }}
                    >
                      <TableHead>
                        <TableRow>
                          {!setupLayout && (
                            <TableCell
                              padding="none"
                              aria-label="Select recipient"
                              sx={{ width: 44 }}
                            />
                          )}
                          <TableCell sx={{ width: { xs: '25%', sm: '28%' } }}>Recipient</TableCell>
                          {!setupLayout && (
                            <TableCell sx={{ width: { xs: '20%', sm: '19%' } }}>Role</TableCell>
                          )}
                          <TableCell>Email</TableCell>
                          {setupLayout && <TableCell sx={{ width: '22%' }}>Status</TableCell>}
                          <TableCell
                            align={setupLayout ? 'right' : 'center'}
                            sx={{ width: setupLayout ? { xs: 145, md: 176 } : { xs: 60, sm: 80 } }}
                          >
                            Actions
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      {renderRecipient(studentRecipient, 'student')}
                      {renderRecipient(adult, 'guardian')}
                    </Table>
                  </TableContainer>
                ) : (
                  <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
                    {renderRecipient(adult, 'guardian')}
                  </Box>
                )}
              </Stack>
            </Box>
          </FormBusyRegion>
          {setupLayout ? (
            enableStudentAccess && <Box sx={{ mt: 1 }}>{enableStudentAccess}</Box>
          ) : (
            <Stack
              spacing={1}
              sx={{ borderTop: '1px solid', borderColor: 'divider', mt: 1.5, pt: 1 }}
            >
              {!compact && !taskDrawer && (
                <FormHelperText sx={{ m: 0 }}>
                  Each selected person receives a separate email using their own saved login.
                </FormHelperText>
              )}
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ flexWrap: 'wrap', gap: 1 }}
              >
                <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                  <Button
                    size="small"
                    color="inherit"
                    startIcon={<Iconify icon="mdi:refresh" width={18} />}
                    disabled={busy || credentials.isFetching}
                    onClick={refresh}
                  >
                    Refresh
                  </Button>
                  {enableStudentAccess}
                </Stack>
                {!(combinedActivation && compact) && (
                  <CustomTooltip title={sendDisabledReason} describeChild arrow>
                    <Box
                      component="span"
                      tabIndex={sendDisabledReason ? 0 : undefined}
                      aria-label={
                        sendDisabledReason ? 'Why sending login details is disabled' : undefined
                      }
                      sx={{ display: 'inline-flex', ml: 'auto', maxWidth: '100%' }}
                    >
                      <LoadingButton
                        type={taskDrawer ? 'button' : 'submit'}
                        aria-label={authorizingParent ? undefined : 'Send selected login details'}
                        onClick={
                          taskDrawer
                            ? () => send(undefined, false, { authorizedAdult: adultIdentity })
                            : undefined
                        }
                        size="small"
                        variant="contained"
                        color="inherit"
                        loading={working}
                        disabled={!canSend}
                        startIcon={<Iconify icon="mdi:email-send-outline" width={18} />}
                      >
                        {authorizingParent
                          ? 'Grant app access and send login details'
                          : compact
                            ? 'Send login details'
                            : 'Send selected login details'}
                      </LoadingButton>
                    </Box>
                  </CustomTooltip>
                )}
              </Stack>
            </Stack>
          )}
        </Box>
        <ConfirmDialog
          open={Boolean(resendRecipient && canManage)}
          title="Resend Login Details?"
          icon="info"
          content={
            <>
              Send another login email to <strong>{resendRecipient?.email}</strong>? Their current
              password stays unchanged.
              {taskDrawer &&
                resendRecipient?.accountType === 'guardian' &&
                ' This confirms app access for the saved parent or guardian.'}
              {setupLayout && resendRecipient?.accountType === 'guardian' && (
                <Box sx={{ mt: 1 }}>{confirmAccess(resendRecipient.name)}</Box>
              )}
            </>
          }
          onClose={() => setResendTarget(null)}
          disableCancel={working}
          action={
            <LoadingButton
              type="button"
              variant="contained"
              color="inherit"
              startIcon={<Iconify icon="mdi:email-send-outline" width={18} />}
              loading={working}
              disabled={
                !resendRecipient ||
                busy ||
                unavailable ||
                !canManage ||
                !eligible(resendRecipient) ||
                (resendRecipient.accountType === 'guardian' && !taskDrawer && !confirmed)
              }
              onClick={() => {
                if (!resendRecipient) return;
                setResendTarget(null);
                send(resendRecipient, true, {
                  authorizedAdult: taskDrawer ? resendTarget?.adultIdentity : undefined,
                });
              }}
            >
              Resend login details
            </LoadingButton>
          }
        />
        {emailEditor && workspace && (
          <StudentCredentialProfileEmailDialog
            key={`${student.id}:${recipientKey(emailEditor)}`}
            caseId={student.id}
            caseLabel={student.studentName}
            concurrencyStamp={workspace.concurrencyStamp}
            recipient={emailEditor}
            onBusyChange={setEmailBusy}
            onClose={() => setEmailEditor(null)}
          />
        )}
        {accessEditorCase === student.id && canEnableStudentAccess && workspace && (
          <StudentAppAccessDialog
            key={student.id}
            caseId={student.id}
            caseLabel={student.studentName}
            concurrencyStamp={workspace.concurrencyStamp}
            unavailable={unavailable}
            validateAccess={async () => {
              const current = await refetchCurrent(student.id);
              if (!current?.canEnableStudentAccess || current.studentAccessEnabled !== false)
                throw new Error('Refresh App Login and review Student access before enabling it.');
              return current.concurrencyStamp;
            }}
            onClose={() => setAccessEditorCase(null)}
            onSaved={() => {
              refetchCurrent(student.id).catch(() => {});
            }}
          />
        )}
      </Stack>
    );
  }
);

export default StudentOnboardingPortalAccounts;
