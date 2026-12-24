'use client';

import type { RootState } from 'src/redux/store';
import type { RouteTransferContext } from 'src/redux/transport/route-transfer-api';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { Scrollbar } from 'src/components/scrollbar';
import { shikshaMitraToast } from 'src/components/toast';
import { TransportStatus } from 'src/enums/trasnport-status';
import { FormSectionCard } from 'src/components/form-section-card';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import StudentIdentityCard from 'src/screens/student/components/student-identity-card';
import { useGetRouteTransferContextQuery } from 'src/redux/transport/route-transfer-api';
import {
  useStatusRouteStopDataMutation,
  useGetTransportRequestRouteOptionsQuery,
} from 'src/redux/transport/vehicle-management/routeStopApi';
import {
  useAddTransportMemberMutation,
  useUpdateTransportApplicationMutation,
} from 'src/redux/transport/vehicle-management/member-manage-api';
import {
  Box,
  Grid,
  Stack,
  Alert,
  Radio,
  Button,
  Divider,
  MenuItem,
  Skeleton,
  Checkbox,
  TextField,
  Typography,
  RadioGroup,
  FormControlLabel,
} from '@mui/material';

import { formatFare, getFarePeriod } from './request-fare';
import { seatLayoutRows } from '../../seat-layouts/seat-layout-model';
import { TransportDrawer } from '../../components/transport-form-drawer';
import { normalizeService, requestErrorMessage } from '../request-workflow';
import { seatSelectionPayload } from '../../seating-arrangement/seating-model';
import ApprovalSeatPicker from '../../seating-arrangement/approval-seat-picker';

import type { ITransportApplicationPayload } from '../type';
import type { SeatSelectionDraft } from '../../seating-arrangement/seating-model';

type Props = {
  academicYearId: string;
  request: ITransportApplicationPayload;
  onClose: () => void;
  onSuccess?: () => void;
};

const methods = [
  { value: 'Phone', label: 'Phone' },
  { value: 'WhatsApp', label: 'WhatsApp' },
  { value: 'InPerson', label: 'In person' },
];

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
        {value || '—'}
      </Typography>
    </Box>
  );
}

function fareLabel(amount?: number | null, period?: string | null) {
  return amount == null
    ? 'No fare configured'
    : [formatFare(amount), getFarePeriod(period)].filter(Boolean).join(' / ');
}

function TransferForm({
  academicYearId,
  request,
  onClose,
  onSuccess,
  context,
}: Props & { context: RouteTransferContext }) {
  const editing = request.applicationType === 2;
  const [savedId, setSavedId] = useState(editing ? request.id : undefined);
  const [busy, setBusy] = useState<'pending' | 'approve' | null>(null);
  const pendingSave = useRef(false);
  const [assignNow, setAssignNow] = useState(false);
  const [selections, setSelections] = useState<SeatSelectionDraft[]>([]);
  const [addRequest] = useAddTransportMemberMutation();
  const [updateRequest] = useUpdateTransportApplicationMutation();
  const [updateStatus] = useStatusRouteStopDataMutation();
  const year = useSelector((state: RootState) => state.globalState.currentYear);
  const academicEnd = year?.endDate?.slice(0, 10);
  const academicStart = year?.startDate?.slice(0, 10);
  const isValidDate = (date: string) =>
    dayjs(date).isValid() &&
    date >= context.schoolDate &&
    (!academicStart || date >= academicStart) &&
    (!academicEnd || date <= academicEnd);
  const pickup = context.service !== 'Drop';
  const drop = context.service !== 'Pickup';
  const both = pickup && drop;
  const formik = useFormik({
    initialValues: {
      routeId: editing ? (request.preferredRouteId ?? '') : '',
      pickupStopId: editing ? (request.requestedPickupStopId ?? '') : '',
      dropStopId: editing ? (request.requestedDropStopId ?? '') : '',
      sameStop: both && (!editing || request.requestedPickupStopId === request.requestedDropStopId),
      date: editing
        ? (request.requestedStartDate?.slice(0, 10) ?? context.schoolDate)
        : context.schoolDate,
      reason: editing ? (request.description ?? '') : '',
      confirmed: editing && !!request.parentConfirmationMethod,
      method: editing ? (request.parentConfirmationMethod ?? '') : '',
    },
    validateOnChange: false,
    onSubmit: () => {},
    validate: (value) => {
      const errors: Partial<
        Record<'routeId' | 'pickupStopId' | 'dropStopId' | 'date' | 'reason' | 'method', string>
      > = {};
      const route = context.routes.find((row) => row.routeId === value.routeId);
      if (!route) errors.routeId = 'Select a new route.';
      if (pickup && !route?.pickupStops.some((row) => row.stopId === value.pickupStopId))
        errors.pickupStopId = 'Select a pickup stop.';
      if (
        drop &&
        !route?.dropStops.some(
          (row) => row.stopId === (value.sameStop ? value.pickupStopId : value.dropStopId)
        )
      )
        errors.dropStopId = 'Select a drop stop.';
      if (!isValidDate(value.date))
        errors.date = 'Select a date from today within the academic year.';
      if (!value.reason.trim()) errors.reason = 'Enter a transfer reason.';
      else if (value.reason.trim().length > 500) errors.reason = 'Use 500 characters or fewer.';
      if (value.confirmed && !methods.some(({ value: method }) => method === value.method))
        errors.method = 'Select a confirmation method.';
      return errors;
    },
  });
  const { values, errors } = formik;
  const [confirmedFare, setConfirmedFare] = useState({
    amount: request.estimatedFeeAmount ?? null,
    period: request.transferConfirmedFeePeriod ?? null,
  });
  const navigation = useUnsavedNavigation(formik.dirty || selections.length > 0, {
    guardContextChanges: true,
    blockNavigation: !!busy,
    onNavigationApproved: onClose,
  });
  const route = context.routes.find((row) => row.routeId === values.routeId);
  const dropId = drop ? (values.sameStop ? values.pickupStopId : values.dropStopId) : '';
  const pickupId = pickup ? values.pickupStopId : '';
  const validTarget =
    !!route &&
    (!pickup || route.pickupStops.some((row) => row.stopId === pickupId)) &&
    (!drop || route.dropStops.some((row) => row.stopId === dropId)) &&
    isValidDate(values.date);
  const quoteQuery = useGetTransportRequestRouteOptionsQuery(
    {
      academicYearId,
      pickupType: normalizeService(context.service),
      pickupStopId: pickupId || undefined,
      dropStopId: dropId || undefined,
      effectiveDate: values.date,
    },
    { skip: !validTarget, refetchOnMountOrArgChange: true }
  );
  const quote = validTarget
    ? quoteQuery.currentData?.find(
        (row) => row.routeId === route?.routeId && row.canAssign !== false
      )
    : undefined;
  const hasSeats = !!quote && quote.remainingSeats > 0;
  const fareChanged =
    values.confirmed &&
    !!quote &&
    (confirmedFare.amount !== (quote.estimatedFeeAmount ?? null) ||
      confirmedFare.period !== (quote.feePeriod ?? null));
  const sourceChanged =
    editing && request.transferSourceAssignmentId !== context.sourceAssignmentId;
  const blocked =
    context.blockReason ||
    (sourceChanged
      ? 'The original assignment has changed. Cancel this request and create a new transfer.'
      : '');
  const resetSelection = (fields: Partial<typeof values>) => {
    formik.setValues({ ...values, ...fields, confirmed: false, method: '' }, false);
    formik.setErrors({});
    setSelections([]);
  };
  const close = () => navigation.requestNavigationWithoutReset(onClose);
  const fieldError = (name: keyof typeof errors) => ({
    error: !!errors[name],
    helperText: errors[name],
  });

  async function save(action: 'pending' | 'approve') {
    if (pendingSave.current || blocked) return;
    const validation = await formik.validateForm();
    if (pendingSave.current || Object.keys(validation).length) return;
    if (
      action === 'approve' &&
      (!values.confirmed ||
        fareChanged ||
        !quote ||
        !hasSeats ||
        quoteQuery.isFetching ||
        quoteQuery.isError ||
        (assignNow && selections.length !== (both ? 2 : 1)))
    ) {
      const message =
        !values.confirmed || fareChanged
          ? 'Confirm the new route, fare and start date with the parent.'
          : !hasSeats
            ? 'Select a route with available seats.'
            : assignNow && selections.length !== (both ? 2 : 1)
              ? 'Select a seat for every service direction or assign later.'
              : 'Wait for the updated fare and availability.';
      shikshaMitraToast.warning({ message, avoidBottomActions: true });
      return;
    }
    if (
      values.confirmed &&
      (!quote || quoteQuery.isFetching || quoteQuery.isError || fareChanged)
    ) {
      shikshaMitraToast.warning({
        message: 'Review the current fare and record the confirmation again.',
        avoidBottomActions: true,
      });
      return;
    }
    pendingSave.current = true;
    setBusy(action);
    try {
      const body = {
        applicationType: 2,
        memberType: 0,
        memberId: request.memberId,
        studentId: request.studentId,
        transferSourceAssignmentId: context.sourceAssignmentId,
        pickupType: normalizeService(context.service),
        preferredRouteId: values.routeId,
        requestedPickupStopId: pickupId || null,
        requestedDropStopId: dropId || null,
        requestedStartDate: values.date,
        description: values.reason.trim(),
        parentConfirmationMethod: values.confirmed ? values.method : null,
        transferConfirmedFareAmount: values.confirmed ? (quote?.estimatedFeeAmount ?? null) : null,
        transferConfirmedFeePeriod: values.confirmed ? (quote?.feePeriod ?? null) : null,
      };
      const saved = savedId
        ? await updateRequest({ academicYearId, applicationId: savedId, body }).unwrap()
        : await addRequest({ academicYearId, body }).unwrap();
      if (!saved?.id) throw new Error('Could not identify the saved transfer.');
      setSavedId(saved.id);
      formik.resetForm({ values });
      if (action === 'approve') {
        await updateStatus({
          academicYearId,
          applicationId: saved.id,
          body: {
            status: TransportStatus.Approve,
            routeId: values.routeId,
            pickupStopId: pickupId || undefined,
            dropStopId: dropId || undefined,
            effectiveDate: values.date,
            remarks: values.reason.trim(),
            ...(assignNow ? { seatSelections: seatSelectionPayload(selections) } : {}),
          },
        }).unwrap();
      }
      shikshaMitraToast.success({
        message:
          action === 'approve' ? 'Route transfer approved.' : 'Route transfer saved as pending.',
        avoidBottomActions: true,
      });
      onSuccess?.();
      onClose();
    } catch (error) {
      shikshaMitraToast.error({
        message: requestErrorMessage(error, 'Could not save the route transfer.'),
        avoidBottomActions: true,
      });
    } finally {
      pendingSave.current = false;
      setBusy(null);
    }
  }

  return (
    <>
      <TransportDrawer
        title="Route Transfer"
        description="Change the student’s route from the selected effective date."
        wide
        busy={!!busy}
        onClose={close}
      >
        <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
          <Stack spacing={2} sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>
            <StudentIdentityCard
              name={request.name}
              studentId={request.studentId}
              hasPhoto={Boolean(request.photoUrl || request.avatarUrl)}
              metadata={[request.grNo, request.class, request.division].filter(Boolean).join(' · ')}
              ariaLabel="Transport member"
              actions={<Detail label="Service" value={both ? 'Pickup + Drop' : context.service} />}
            />
            {blocked && <Alert severity="warning">{blocked}</Alert>}
            <Grid container spacing={2} sx={{ alignItems: 'stretch' }}>
              <Grid size={{ xs: 12, md: 5 }} sx={{ display: 'flex', minWidth: 0 }}>
                <FormSectionCard
                  title="Current Route"
                  icon={GlobalIcons.transportRoute}
                  descriptionTooltip="The student's current assignment remains available until the transfer takes effect."
                  sx={{ width: 1 }}
                >
                  <Stack spacing={2}>
                    <Detail label="Route" value={context.currentRouteName} />
                    {pickup && <Detail label="Pickup stop" value={context.currentPickupStopName} />}
                    {drop &&
                      (!pickup ||
                        context.currentDropStopName !== context.currentPickupStopName) && (
                        <Detail label="Drop stop" value={context.currentDropStopName} />
                      )}
                    {both && context.currentDropStopName === context.currentPickupStopName && (
                      <Typography variant="caption" color="text.secondary">
                        Same stop for pickup and drop
                      </Typography>
                    )}
                    {context.currentSeats.map((seat) => {
                      const name =
                        seat.definition &&
                        seatLayoutRows(seat.definition)
                          .flat()
                          .find((cell) => cell.row === seat.row && cell.position === seat.position)
                          ?.label;
                      return (
                        <Detail
                          key={seat.direction}
                          label={`${seat.direction} vehicle / seat`}
                          value={[seat.vehicleName, name ?? 'Unassigned']
                            .filter(Boolean)
                            .join(' · ')}
                        />
                      );
                    })}
                    <Divider />
                    <Detail
                      label="Current fare"
                      value={fareLabel(context.currentFare, context.currentFeePeriod)}
                    />
                  </Stack>
                </FormSectionCard>
              </Grid>
              <Grid size={{ xs: 12, md: 7 }} sx={{ display: 'flex', minWidth: 0 }}>
                <FormSectionCard
                  title="New Route"
                  icon={GlobalIcons.transportRoute}
                  descriptionTooltip="Choose a published route that supports the student's existing service and review the fare for the effective date."
                  sx={{ width: 1 }}
                >
                  <Stack spacing={2}>
                    <TextField
                      select
                      fullWidth
                      required
                      label="Route"
                      value={values.routeId}
                      disabled={!!busy || !!blocked}
                      onChange={(event) =>
                        resetSelection({
                          routeId: event.target.value,
                          pickupStopId: '',
                          dropStopId: '',
                        })
                      }
                      {...fieldError('routeId')}
                    >
                      {context.routes.map((row) => (
                        <MenuItem key={row.routeId} value={row.routeId}>
                          {row.routeName}
                        </MenuItem>
                      ))}
                      {!context.routes.length && (
                        <MenuItem disabled value="">
                          No eligible published routes
                        </MenuItem>
                      )}
                    </TextField>
                    {pickup && (
                      <TextField
                        select
                        fullWidth
                        required
                        label="Pickup stop"
                        value={values.pickupStopId}
                        disabled={!!busy || !!blocked || !route}
                        {...fieldError('pickupStopId')}
                        onChange={(event) =>
                          resetSelection({
                            pickupStopId: event.target.value,
                            sameStop:
                              values.sameStop &&
                              !!route?.dropStops.some((row) => row.stopId === event.target.value),
                          })
                        }
                      >
                        {route?.pickupStops.map((stop) => (
                          <MenuItem key={stop.stopId} value={stop.stopId}>
                            {stop.stopName}
                          </MenuItem>
                        ))}
                        {!route?.pickupStops.length && (
                          <MenuItem value="" disabled>
                            Choose a route first
                          </MenuItem>
                        )}
                      </TextField>
                    )}
                    {both && (
                      <FormControlLabel
                        label="Use the same stop for pickup and drop"
                        control={
                          <Checkbox
                            checked={values.sameStop}
                            disabled={
                              !!busy ||
                              !!blocked ||
                              !route ||
                              (!!pickupId &&
                                !route.dropStops.some((row) => row.stopId === pickupId))
                            }
                            onChange={(event) => resetSelection({ sameStop: event.target.checked })}
                          />
                        }
                      />
                    )}
                    {drop && !values.sameStop && (
                      <TextField
                        select
                        fullWidth
                        required
                        label="Drop stop"
                        value={values.dropStopId}
                        disabled={!!busy || !!blocked || !route}
                        {...fieldError('dropStopId')}
                        onChange={(event) => resetSelection({ dropStopId: event.target.value })}
                      >
                        {route?.dropStops.map((stop) => (
                          <MenuItem key={stop.stopId} value={stop.stopId}>
                            {stop.stopName}
                          </MenuItem>
                        ))}
                        {!route?.dropStops.length && (
                          <MenuItem value="" disabled>
                            Choose a route first
                          </MenuItem>
                        )}
                      </TextField>
                    )}
                    {both && values.sameStop && errors.dropStopId && (
                      <Typography variant="caption" color="error">
                        {errors.dropStopId}
                      </Typography>
                    )}
                    <DatePicker
                      label="Effective date"
                      format="DD-MM-YYYY"
                      value={values.date ? dayjs(values.date) : null}
                      minDate={dayjs(
                        academicStart && academicStart > context.schoolDate
                          ? academicStart
                          : context.schoolDate
                      )}
                      maxDate={academicEnd ? dayjs(academicEnd) : undefined}
                      disabled={!!busy || !!blocked}
                      onChange={(date) =>
                        resetSelection({ date: date?.isValid() ? date.format('YYYY-MM-DD') : '' })
                      }
                      slotProps={{
                        textField: { fullWidth: true, required: true, ...fieldError('date') },
                      }}
                    />
                    <Divider />
                    {quoteQuery.isFetching ? (
                      <Skeleton variant="rounded" height={56} />
                    ) : (
                      <Grid container spacing={2}>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <Detail
                            label="Estimated fare"
                            value={
                              quote ? fareLabel(quote.estimatedFeeAmount, quote.feePeriod) : '—'
                            }
                          />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6 }}>
                          <Detail
                            label="Available seats"
                            value={
                              quote
                                ? [
                                    pickup
                                      ? `Pickup: ${quote.pickupRemainingSeats ?? quote.remainingSeats}`
                                      : '',
                                    drop
                                      ? `Drop: ${quote.dropRemainingSeats ?? quote.remainingSeats}`
                                      : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')
                                : '—'
                            }
                          />
                        </Grid>
                      </Grid>
                    )}
                    {quoteQuery.isError && (
                      <Button color="inherit" onClick={() => quoteQuery.refetch()}>
                        Retry loading fare and availability
                      </Button>
                    )}
                    {validTarget && quote && !hasSeats && (
                      <Alert severity="warning">
                        No seats are currently available. You can save the transfer as pending.
                      </Alert>
                    )}
                  </Stack>
                </FormSectionCard>
              </Grid>
            </Grid>
            <FormSectionCard
              title="Seat Assignment"
              icon={GlobalIcons.transportVehicle}
              descriptionTooltip="Select the new seat now or assign it later from Seating Arrangement."
            >
              <Stack spacing={2}>
                <RadioGroup
                  row
                  value={assignNow ? 'now' : 'later'}
                  onChange={(event) => {
                    setAssignNow(event.target.value === 'now');
                    setSelections([]);
                  }}
                >
                  <FormControlLabel
                    value="now"
                    label="Assign now"
                    control={<Radio disabled={!!busy || !!blocked || !validTarget || !hasSeats} />}
                  />
                  <FormControlLabel
                    value="later"
                    label="Assign later"
                    control={<Radio disabled={!!busy || !!blocked} />}
                  />
                </RadioGroup>
                {assignNow && validTarget && (
                  <ApprovalSeatPicker
                    academicYearId={academicYearId}
                    routeId={values.routeId}
                    effectiveDate={values.date}
                    pickupStopId={pickupId || undefined}
                    dropStopId={dropId || undefined}
                    studentId={request.studentId}
                    selections={selections}
                    onChange={setSelections}
                    onAssignLater={() => {
                      setAssignNow(false);
                      setSelections([]);
                    }}
                    disabled={!!busy || !!blocked}
                    showLinkedControl
                  />
                )}
                <Typography variant="body2" color="text.secondary">
                  Seats are reserved when the transfer is approved. The current assignment remains
                  active until the effective date.
                </Typography>
              </Stack>
            </FormSectionCard>
            <FormSectionCard
              title="Transfer Confirmation"
              icon={GlobalIcons.admissionDetails}
              descriptionTooltip="Record the parent's confirmation of the destination, fare and effective date before approval."
            >
              <Stack spacing={2}>
                <TextField
                  fullWidth
                  multiline
                  minRows={2}
                  required
                  label="Reason"
                  value={values.reason}
                  onChange={formik.handleChange}
                  name="reason"
                  disabled={!!busy || !!blocked}
                  {...fieldError('reason')}
                />
                {fareChanged && (
                  <Alert severity="warning">
                    The fare has changed. Confirm the updated fare with the parent.
                  </Alert>
                )}
                <FormControlLabel
                  label="Parent confirmed the new route, fare and effective date"
                  control={
                    <Checkbox
                      checked={values.confirmed}
                      disabled={
                        !!busy ||
                        !!blocked ||
                        quoteQuery.isFetching ||
                        (!quote && !values.confirmed)
                      }
                      onChange={(event) => {
                        if (event.target.checked)
                          setConfirmedFare({
                            amount: quote?.estimatedFeeAmount ?? null,
                            period: quote?.feePeriod ?? null,
                          });
                        formik.setValues(
                          { ...values, confirmed: event.target.checked, method: '' },
                          false
                        );
                      }}
                    />
                  }
                />
                {values.confirmed && (
                  <TextField
                    select
                    required
                    fullWidth
                    label="Confirmation method"
                    value={values.method}
                    onChange={formik.handleChange}
                    name="method"
                    disabled={!!busy || !!blocked}
                    {...fieldError('method')}
                  >
                    {methods.map((method) => (
                      <MenuItem key={method.value} value={method.value}>
                        {method.label}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              </Stack>
            </FormSectionCard>
          </Stack>
        </Scrollbar>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          gap={1}
          sx={{
            px: { xs: 2, sm: 3 },
            py: 1.5,
            borderTop: 1,
            borderColor: 'divider',
            flexShrink: 0,
          }}
        >
          <Button
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            disabled={!!busy}
            onClick={close}
          >
            Cancel
          </Button>
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Button
              variant="outlined"
              color="inherit"
              disabled={!!busy || !!blocked}
              loading={busy === 'pending'}
              onClick={() => save('pending')}
            >
              Save as pending
            </Button>
            <Button
              variant="contained"
              disabled={!!busy || !!blocked}
              loading={busy === 'approve'}
              onClick={() => save('approve')}
            >
              Approve transfer
            </Button>
          </Stack>
        </Stack>
      </TransportDrawer>
      {navigation.confirmation}
    </>
  );
}

export default function RouteTransferDrawer({
  academicYearId,
  request,
  onClose,
  onSuccess,
}: Props) {
  const query = useGetRouteTransferContextQuery(
    { academicYearId, memberId: request.memberId ?? '' },
    { skip: !request.memberId, refetchOnMountOrArgChange: true }
  );
  if (query.currentData && !query.isError)
    return (
      <TransferForm
        academicYearId={academicYearId}
        request={request}
        onClose={onClose}
        onSuccess={onSuccess}
        context={query.currentData}
      />
    );
  return (
    <TransportDrawer
      title="Route Transfer"
      description="Load the student’s current assignment."
      wide
      onClose={onClose}
    >
      <Box sx={{ p: 3 }}>
        {query.isError || !request.memberId ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" onClick={() => query.refetch()}>
                Retry
              </Button>
            }
          >
            Could not load the current route and transfer options.
          </Alert>
        ) : (
          <Skeleton variant="rounded" height={220} />
        )}
      </Box>
    </TransportDrawer>
  );
}
