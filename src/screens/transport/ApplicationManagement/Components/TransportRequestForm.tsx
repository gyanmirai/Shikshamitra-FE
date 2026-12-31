'use client';

import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { shikshaMitraToast } from 'src/components/toast';
import { TransportStatus } from 'src/enums/trasnport-status';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { FormSectionCard } from 'src/components/form-section-card';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';
import { Box, Grid, Alert, Stack, Button, Skeleton, TextField, Typography } from '@mui/material';
import {
  useStatusRouteStopDataMutation,
  useGetTransportRequestRouteOptionsQuery,
} from 'src/redux/transport/vehicle-management/routeStopApi';
import {
  useAddTransportMemberMutation,
  useUpdateTransportApplicationMutation,
} from 'src/redux/transport/vehicle-management/member-manage-api';

import { RequestMemberSelection } from './RequestMemberSelection';
import TransportApplicationForm from './TransportApplicationForm';
import { TransportDrawer } from '../../components/transport-form-drawer';
import { seatSelectionPayload } from '../../seating-arrangement/seating-model';
import ApprovalSeatPicker from '../../seating-arrangement/approval-seat-picker';
import { formatFare, RequestFare, getFarePeriod, type RequestRoute } from './request-fare';
import {
  requestDate,
  requestSchema,
  getRequestStops,
  hasRequestStops,
  buildRequestBody,
  requestStatusColor,
  requestStatusLabel,
  requestErrorMessage,
  initialRequestValues,
  validateApprovalFields,
} from '../request-workflow';

import type { ITransportApplicationPayload } from '../type';
import type { SeatSelectionDraft } from '../../seating-arrangement/seating-model';

type Decision = 'approve' | 'hold' | 'reject';
type SaveAction = Decision | 'pending';

type Props = {
  academicYearId: string;
  request?: ITransportApplicationPayload;
  initialMember?: ITransportApplicationPayload;
  changeStop?: boolean;
  changeService?: boolean;
  canAddStop: boolean;
  canAttachStop: boolean;
  canAssignSeats?: boolean;
  onClose: () => void;
  onSuccess?: () => void;
};

const maxDecisionReasonLength = 500;
const decisionLabels = {
  approve: 'Approve request',
  hold: 'Put on hold',
  reject: 'Reject request',
};

const getChangeStopMember = (
  request: ITransportApplicationPayload
): ITransportApplicationPayload => ({
  ...request,
  applicationType: 1,
  requestedStopId: undefined,
  requestedStopName: undefined,
  requestedPickupStopId: null,
  requestedDropStopId: null,
  preferredRouteId: null,
  assignedRouteId: undefined,
  assignedStopId: undefined,
  requestedStartDate: null,
  requestedGooglePlaceId: null,
  requestedLatitude: null,
  requestedLongitude: null,
  landmark: '',
  areaLocality: '',
  addressLine1: undefined,
  description: undefined,
  status: TransportStatus.Pending,
});

export default function TransportRequestForm({
  academicYearId,
  request,
  initialMember,
  changeStop = false,
  changeService = false,
  canAddStop,
  canAttachStop,
  canAssignSeats = false,
  onClose,
  onSuccess,
}: Props) {
  const academicYear = useSelector((state: RootState) => state.globalState.currentYear);
  const academicStart = requestDate(academicYear?.startDate);
  const academicEnd = requestDate(academicYear?.endDate);
  const outsideAcademicYear = (date: string) =>
    Boolean((academicStart && date < academicStart) || (academicEnd && date > academicEnd));
  const changingAssignment = changeStop || changeService;
  const existingRequest = Boolean(request?.id && !changingAssignment);
  const [savedRequestId, setSavedRequestId] = useState(existingRequest ? request?.id : undefined);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [assignSeatNow, setAssignSeatNow] = useState(false);
  const [seatSelections, setSeatSelections] = useState<SeatSelectionDraft[]>([]);
  const [busy, setBusy] = useState<SaveAction | null>(null);
  const saveInProgress = useRef(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const reasonInput = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  const [addRequest] = useAddTransportMemberMutation();
  const [updateRequest] = useUpdateTransportApplicationMutation();
  const [updateStatus] = useStatusRouteStopDataMutation();
  const formik = useFormik({
    initialValues: initialRequestValues(
      changingAssignment && request ? getChangeStopMember(request) : (request ?? initialMember)
    ),
    validationSchema: requestSchema,
    validate: ({ startDate }) =>
      startDate && startDate !== 'Invalid date' && outsideAcademicYear(startDate)
        ? { startDate: 'Use a date within the selected academic year' }
        : {},
    validateOnChange: false,
    onSubmit: () => {},
  });
  const navigation = useUnsavedNavigation(formik.dirty, {
    guardContextChanges: true,
    blockNavigation: Boolean(busy),
    onNavigationApproved: onClose,
  });

  const { values } = formik;
  const effectiveDate =
    values.startDate &&
    values.startDate !== 'Invalid date' &&
    !outsideAcademicYear(values.startDate)
      ? values.startDate
      : undefined;
  const stops = getRequestStops(values);
  const routeArgs = {
    academicYearId,
    pickupType: values.service,
    pickupStopId: stops.pickup?.id,
    dropStopId: stops.drop?.id,
  };
  const routesQuery = useGetTransportRequestRouteOptionsQuery(
    {
      ...routeArgs,
      includeLinkedRoutes: true,
      effectiveDate,
    },
    { skip: !values.member || !hasRequestStops(values) }
  );
  const approvalRoutesQuery = useGetTransportRequestRouteOptionsQuery(
    { ...routeArgs, effectiveDate },
    {
      skip: decision !== 'approve' || !effectiveDate,
    }
  );
  const routes: RequestRoute[] = routesQuery.currentData ?? [];
  const selectedRoute = routes.find(
    (route) => route.routeId === values.routeId && route.canAssign !== false
  );
  const approvalRoute = approvalRoutesQuery.currentData?.find(
    (route) => route.routeId === values.routeId && route.canAssign !== false
  );
  const approvalLoading = approvalRoutesQuery.isFetching || approvalRoutesQuery.isLoading;
  const approvalFareAmount = approvalRoute?.estimatedFeeAmount;
  const approvalFarePeriod = getFarePeriod(approvalRoute?.feePeriod);

  const persistRequest = async (holdReason?: string) => {
    if (savedRequestId && !formik.dirty && !holdReason) return savedRequestId;

    const body = buildRequestBody(values, { holdReason });
    const saved = savedRequestId
      ? await updateRequest({ applicationId: savedRequestId, academicYearId, body }).unwrap()
      : await addRequest({ academicYearId, body }).unwrap();
    if (!saved?.id) throw new Error('The saved request could not be identified.');
    setSavedRequestId(saved.id);
    formik.resetForm({ values });
    return saved.id as string;
  };

  const save = async (action: SaveAction) => {
    if (saveInProgress.current) return;
    saveInProgress.current = true;
    setBusy(action);
    let didSave = false;
    try {
      if (action === 'approve') {
        if (
          !effectiveDate ||
          approvalLoading ||
          approvalRoutesQuery.isError ||
          !approvalRoute ||
          (assignSeatNow && !seatSelections.length)
        ) {
          return;
        }
        const applicationId = await persistRequest();
        didSave = true;
        const approved = await updateStatus({
          applicationId,
          academicYearId,
          body: {
            status: TransportStatus.Approve,
            routeId: approvalRoute.routeId,
            pickupStopId: stops.pickup?.id,
            dropStopId: stops.drop?.id,
            effectiveDate,
            ...(assignSeatNow && seatSelections.length
              ? { seatSelections: seatSelectionPayload(seatSelections) }
              : {}),
          },
        }).unwrap();
        if (approved?.estimatedFeeAmount == null) {
          shikshaMitraToast.info({ message: 'Request approved. The fare is pending.' });
        } else {
          shikshaMitraToast.success({ message: 'Transport request approved.' });
        }
      } else if (action === 'hold' || action === 'reject') {
        const decisionReason = reason.trim();
        if (!decisionReason || decisionReason.length > maxDecisionReasonLength) {
          setReasonError(
            decisionReason ? `Use ${maxDecisionReasonLength} characters or fewer` : 'Enter a reason'
          );
          reasonInput.current?.focus();
          return;
        }
        if (action === 'hold') {
          await persistRequest(decisionReason);
          shikshaMitraToast.success({ message: 'Transport request put on hold.' });
        } else if (savedRequestId) {
          await updateStatus({
            applicationId: savedRequestId,
            academicYearId,
            body: { status: TransportStatus.Reject, remarks: decisionReason },
          }).unwrap();
          shikshaMitraToast.success({ message: 'Transport request rejected.' });
        }
      } else {
        await persistRequest();
        shikshaMitraToast.success({
          message: existingRequest
            ? 'Transport request updated.'
            : 'Transport request saved as pending.',
        });
      }
      onSuccess?.();
      onClose();
    } catch (error) {
      const fallback =
        action === 'approve'
          ? 'Could not approve the transport request.'
          : 'Could not save the transport request.';
      const message = requestErrorMessage(error, fallback);
      shikshaMitraToast.error({
        message:
          didSave && !existingRequest
            ? `${message} The request was saved as pending. You can retry approval.`
            : message,
      });
    } finally {
      saveInProgress.current = false;
      setBusy(null);
    }
  };

  const openDecision = async (action: Decision) => {
    if (action !== 'reject') {
      const errors = await formik.validateForm();
      const approvalErrors =
        action === 'approve' ? validateApprovalFields(values, Boolean(selectedRoute)) : {};
      const allErrors = {
        ...errors,
        ...approvalErrors,
        ...(action === 'approve' && !effectiveDate && !errors.startDate
          ? { startDate: 'Select an effective start date to approve this request.' }
          : {}),
      };
      if (Object.keys(allErrors).length > 0) {
        formik.setErrors(allErrors);
        formik.setTouched(
          Object.fromEntries(Object.keys(allErrors).map((key) => [key, true])),
          false
        );
        focusFirstFormikError(allErrors);
        return;
      }
    }
    setReason('');
    setReasonError('');
    setAssignSeatNow(false);
    setSeatSelections([]);
    setDecision(action);
  };

  const pageTitle = changeService
    ? 'Request Service Change'
    : changeStop
      ? 'Request Stop Change'
      : existingRequest
        ? 'Review Transport Request'
        : 'New Transport Request';
  const status = request?.status ?? TransportStatus.Pending;

  return (
    <>
      <TransportDrawer
        title={pageTitle}
        description={
          request || initialMember
            ? 'Choose stops and review the route and fare for this member.'
            : 'Select a student, choose stops, and review the route and fare.'
        }
        wide
        busy={Boolean(busy)}
        onClose={() => navigation.requestNavigationWithoutReset(onClose)}
      >
        <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
          <Box sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>
            <FormBusyRegion busy={Boolean(busy)} showOverlay={false}>
              <Stack spacing={2}>
                <Grid container spacing={2}>
                  <Grid
                    size={{ xs: 12, md: values.member ? 6 : 12 }}
                    sx={{ display: 'flex', minWidth: 0 }}
                  >
                    <RequestMemberSelection
                      formik={formik}
                      academicYearId={academicYearId}
                      canChangeMember={!request && !initialMember && !savedRequestId}
                      status={
                        existingRequest || savedRequestId ? (
                          <Label color={requestStatusColor(status)}>
                            {requestStatusLabel(status)}
                          </Label>
                        ) : undefined
                      }
                    />
                  </Grid>
                  {values.member && (
                    <Grid size={{ xs: 12, md: 6 }} sx={{ display: 'flex', minWidth: 0 }}>
                      <FormSectionCard
                        title="Estimated Fare"
                        icon={GlobalIcons.transportFare}
                        sx={{ width: 1 }}
                      >
                        {selectedRoute && !effectiveDate && !routesQuery.isError ? (
                          <Typography variant="body2" color="text.secondary" role="status">
                            Choose an effective start date to see the fare and available seats.
                          </Typography>
                        ) : (
                          <RequestFare
                            route={selectedRoute}
                            service={values.service}
                            loading={routesQuery.isFetching}
                            failed={routesQuery.isError}
                            summary
                            separateStops={Boolean(
                              stops.pickup && stops.drop && stops.pickup.id !== stops.drop.id
                            )}
                          />
                        )}
                      </FormSectionCard>
                    </Grid>
                  )}
                </Grid>
                {values.member && (
                  <TransportApplicationForm
                    formik={formik}
                    academicYearId={academicYearId}
                    academicStart={academicStart}
                    academicEnd={academicEnd}
                    routes={routes}
                    selectedRoute={selectedRoute}
                    loadingRoutes={routesQuery.isFetching}
                    routeLoadFailed={routesQuery.isError}
                    retryRoutes={() => routesQuery.refetch()}
                    canAddStop={canAddStop}
                    canAttachStop={canAttachStop}
                    holdReason={
                      status === TransportStatus.Hold
                        ? (request?.statusRemarks ?? undefined)
                        : undefined
                    }
                  />
                )}
              </Stack>
            </FormBusyRegion>
          </Box>
        </Scrollbar>
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          flexWrap="wrap"
          justifyContent="flex-end"
          sx={{
            flexShrink: 0,
            borderTop: 1,
            borderColor: 'divider',
            px: { xs: 2, sm: 3 },
            py: 1.5,
          }}
        >
          {existingRequest && (
            <Button
              size="small"
              variant="outlined"
              color="error"
              startIcon={<Iconify icon={GlobalIcons.reject} />}
              disabled={Boolean(busy)}
              onClick={() => openDecision('reject')}
            >
              Reject
            </Button>
          )}
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.clock} />}
            disabled={!values.member || Boolean(busy)}
            onClick={() => openDecision('hold')}
          >
            Put on hold
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={
              <Iconify icon={existingRequest ? GlobalIcons.submit : GlobalIcons.draftIcon} />
            }
            loading={busy === 'pending'}
            disabled={!values.member || Boolean(busy)}
            onClick={async () => {
              const errors = await formik.validateForm();
              if (Object.keys(errors).length > 0) {
                formik.setTouched(
                  Object.fromEntries(Object.keys(errors).map((key) => [key, true])),
                  false
                );
                focusFirstFormikError(errors);
              } else {
                await save('pending');
              }
            }}
          >
            {existingRequest ? 'Save changes' : 'Save as pending'}
          </Button>
          <Button
            size="small"
            variant="contained"
            startIcon={<Iconify icon={GlobalIcons.tick} />}
            disabled={
              !values.member || Boolean(busy) || Boolean(values.routeId && routesQuery.isFetching)
            }
            onClick={() => openDecision('approve')}
          >
            Review &amp; Approve
          </Button>
        </Stack>
      </TransportDrawer>
      {decision && (
        <ConfirmDialog
          open
          title={
            decision === 'approve'
              ? 'Review & Approve Request'
              : decision === 'hold'
                ? 'Put Request on Hold'
                : 'Reject Transport Request'
          }
          maxWidth={
            decision === 'approve' && assignSeatNow ? 'md' : decision === 'approve' ? 'xs' : 'sm'
          }
          icon={decision === 'approve' ? 'info' : decision === 'reject' ? 'error' : 'warning'}
          showCloseButton={decision === 'approve'}
          cancelText={decision === 'approve' ? 'Close' : undefined}
          onClose={() => {
            if (!busy) setDecision(null);
          }}
          content={
            decision === 'approve' ? (
              approvalLoading ? (
                <Skeleton aria-label="Loading fare" width="80%" />
              ) : approvalRoutesQuery.isError ? (
                <Alert
                  severity="error"
                  action={
                    <Button
                      color="inherit"
                      size="small"
                      onClick={() => approvalRoutesQuery.refetch()}
                    >
                      Retry
                    </Button>
                  }
                >
                  Could not verify the route and fare for this date.
                </Alert>
              ) : !approvalRoute ? (
                <Alert severity="warning">This route is unavailable for the selected date.</Alert>
              ) : (
                <Stack spacing={2}>
                  <Typography variant="body2" aria-live="polite">
                    Approve transport from{' '}
                    <strong>{dayjs(effectiveDate).format('DD/MM/YYYY')}</strong>
                    {approvalFareAmount == null ? (
                      <> with fare pending?</>
                    ) : (
                      <>
                        {' at '}
                        <strong>{formatFare(approvalFareAmount)}</strong>
                        {approvalFarePeriod && ` per ${approvalFarePeriod}`}?
                      </>
                    )}
                  </Typography>
                  {canAssignSeats && (values.member?.memberType ?? 0) === 0 && (
                    <>
                      <Stack direction="row" spacing={1}>
                        <Button
                          size="small"
                          color="inherit"
                          variant={assignSeatNow ? 'outlined' : 'contained'}
                          disabled={Boolean(busy)}
                          onClick={() => {
                            setAssignSeatNow(false);
                            setSeatSelections([]);
                          }}
                        >
                          Assign later
                        </Button>
                        <Button
                          size="small"
                          color="inherit"
                          variant={assignSeatNow ? 'contained' : 'outlined'}
                          disabled={Boolean(busy)}
                          onClick={() => setAssignSeatNow(true)}
                        >
                          Assign seat now
                        </Button>
                      </Stack>
                      {assignSeatNow && effectiveDate && (
                        <ApprovalSeatPicker
                          academicYearId={academicYearId}
                          routeId={approvalRoute.routeId}
                          effectiveDate={effectiveDate}
                          pickupStopId={stops.pickup?.id}
                          dropStopId={stops.drop?.id}
                          studentId={values.member?.studentId || values.member?.sourceId}
                          selections={seatSelections}
                          onChange={setSeatSelections}
                          onAssignLater={() => {
                            setAssignSeatNow(false);
                            setSeatSelections([]);
                          }}
                          disabled={Boolean(busy)}
                        />
                      )}
                    </>
                  )}
                </Stack>
              )
            ) : (
              <ShakingTextField error={Boolean(reasonError)}>
                <TextField
                  name="reason"
                  inputRef={reasonInput}
                  label="Reason"
                  size="small"
                  required
                  fullWidth
                  multiline
                  minRows={2}
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                    setReasonError('');
                  }}
                  error={Boolean(reasonError)}
                  helperText={reasonError}
                  slotProps={{ htmlInput: { maxLength: maxDecisionReasonLength } }}
                />
              </ShakingTextField>
            )
          }
          action={
            <Button
              type="button"
              size="small"
              variant="contained"
              color={
                decision === 'approve' ? 'inherit' : decision === 'reject' ? 'error' : 'primary'
              }
              startIcon={
                <Iconify
                  icon={
                    decision === 'approve'
                      ? GlobalIcons.tick
                      : decision === 'hold'
                        ? GlobalIcons.clock
                        : GlobalIcons.reject
                  }
                />
              }
              loading={busy === decision}
              disabled={
                Boolean(busy) ||
                (decision === 'approve' &&
                  (approvalLoading ||
                    approvalRoutesQuery.isError ||
                    !effectiveDate ||
                    !approvalRoute ||
                    (assignSeatNow && !seatSelections.length)))
              }
              onClick={() => save(decision)}
            >
              {decisionLabels[decision]}
            </Button>
          }
        />
      )}
      {navigation.confirmation}
    </>
  );
}
