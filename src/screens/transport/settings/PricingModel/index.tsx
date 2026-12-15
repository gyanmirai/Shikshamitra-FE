'use client';

import type { RootState } from 'src/redux/store';
import type { PricingModel, PricingModelInput } from 'src/redux/transport/pricing-model-api';

import dayjs from 'dayjs';
import { useState } from 'react';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import CancelButton from 'src/components/cancel-button';
import SubmitButton from 'src/components/submit-button';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { FormSectionCard } from 'src/components/form-section-card';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { Box, Alert, Stack, Button, Divider, Skeleton, Typography } from '@mui/material';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import {
  transportPaths,
  transportPermissions,
  transportPricingModelPermissions,
} from 'src/constants/transport-menu';
import {
  useGetPricingModelQuery,
  useLockPricingModelMutation,
  useSchedulePricingModelRateMutation,
} from 'src/redux/transport/pricing-model-api';

import {
  FarePreview,
  SavedPrices,
  OpenRoutesButton,
  StopPriceInstructions,
} from './pricing-model-summary';
import {
  PriceField,
  pricingIcons,
  FeePeriodField,
  EffectiveDateField,
  PricingModelChoices,
} from './pricing-model-fields';
import {
  modelLabel,
  priceInput,
  formatMoney,
  initialValues,
  getPricingDates,
  getPricingSchema,
  type PricingFormValues,
} from './pricing-model-form';

const heading = 'Pricing Model';
const lockLabel = 'Confirm & Lock';
const fieldGrid = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
  gap: 1.5,
};
const workspaceGrid = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 2fr) minmax(0, 3fr)' },
  alignItems: { xs: 'start', lg: 'stretch' },
  gap: 1.5,
};

type WorkspaceProps = {
  yearId: string;
  yearName: string;
  config: PricingModel;
  canManage: boolean;
  canOpenRoutes: boolean;
};

function PricingWorkspace({ yearId, yearName, config, canManage, canOpenRoutes }: WorkspaceProps) {
  const locked = config.current ?? config.scheduled[0];
  const latest = config.scheduled.at(-1) ?? config.current;
  const [scheduling, setScheduling] = useState(false);
  const [confirmation, setConfirmation] = useState<PricingModelInput | null>(null);
  const [lockModel, { isLoading: locking }] = useLockPricingModelMutation();
  const [scheduleRate, { isLoading: savingRate }] = useSchedulePricingModelRateMutation();
  const dates = getPricingDates(config, latest);
  const canSchedule =
    canManage &&
    Boolean(latest) &&
    locked?.model !== 'StopBased' &&
    !dates.minDate.isAfter(dates.maxDate, 'day');
  const editingInitial = !config.isLocked && canManage;

  const form = useFormik<PricingFormValues>({
    initialValues: initialValues(dates.initialDate, latest),
    enableReinitialize: true,
    validationSchema: getPricingSchema(dates.minDate, dates.maxDate),
    onSubmit: async (values) => {
      if (editingInitial && values.feePeriod) {
        setConfirmation({
          ...priceInput(values),
          model: values.model,
          feePeriod: values.feePeriod,
        });
      } else if (scheduling && canSchedule) {
        try {
          await scheduleRate({
            scope: { academicYearId: yearId },
            body: priceInput(values),
          }).unwrap();
          form.resetForm();
          setScheduling(false);
          shikshaMitraToast.success({ message: 'Price change scheduled.' });
        } catch (error) {
          shikshaMitraToast.error({ message: parseApiProblemDetail(error).detail });
        }
      }
    },
  });
  useFormikErrorFocus(form);

  const busy = form.isSubmitting || locking || savingRate;
  const navigation = useUnsavedNavigation(form.dirty && (editingInitial || scheduling), {
    blockNavigation: busy,
    guardContextChanges: true,
  });

  async function confirmLock() {
    if (!confirmation || !editingInitial || locking) return;
    try {
      await lockModel({ scope: { academicYearId: yearId }, body: confirmation }).unwrap();
      form.resetForm();
      setConfirmation(null);
      shikshaMitraToast.success({ message: 'Pricing model locked.' });
    } catch (error) {
      shikshaMitraToast.error({ message: parseApiProblemDetail(error).detail });
    }
  }

  return (
    <Stack component="form" spacing={1.5} onSubmit={form.handleSubmit} noValidate aria-busy={busy}>
      {editingInitial && (
        <>
          <FormSectionCard
            aria-label="Pricing Setup"
            title="Pricing Setup"
            icon={pricingIcons.lock}
            sx={{ px: 1, py: 1 }}
            action={
              <SubmitButton
                size="small"
                buttonText={lockLabel}
                startIcon={<Iconify icon={pricingIcons.lock} />}
                loading={busy}
              />
            }
          />
          <Box sx={workspaceGrid}>
            <FormSectionCard
              title="Choose a Pricing Model"
              icon={pricingIcons.details}
              contentSpacing={1.5}
              sx={{ p: 1.5 }}
            >
              <PricingModelChoices form={form} disabled={busy} />
            </FormSectionCard>
            <FormSectionCard
              icon={pricingIcons.details}
              contentSpacing={1.5}
              sx={{ p: 1.5 }}
              title={
                <Stack
                  component="span"
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  flexWrap="wrap"
                  useFlexGap
                >
                  Model Details
                  <Label>{modelLabel(form.values.model)}</Label>
                </Stack>
              }
            >
              <Box sx={fieldGrid}>
                <FeePeriodField form={form} disabled={busy} />
                <EffectiveDateField form={form} disabled={busy} {...dates} />
              </Box>
              <Box
                sx={(theme) => ({
                  display: 'grid',
                  alignItems: 'center',
                  minHeight: { xs: theme.spacing(7), sm: theme.spacing(6) },
                })}
              >
                {form.values.model === 'StopBased' ? (
                  <StopPriceInstructions canOpenRoutes={canOpenRoutes} />
                ) : (
                  <PriceField form={form} disabled={busy} />
                )}
              </Box>
              <Divider />
              <FarePreview values={form.values} />
            </FormSectionCard>
          </Box>
        </>
      )}
      {config.isLocked && (
        <>
          <FormSectionCard
            title="Pricing Configuration"
            icon={pricingIcons.details}
            action={
              canSchedule &&
              !scheduling && (
                <Button
                  type="button"
                  size="small"
                  variant="outlined"
                  onClick={() => setScheduling(true)}
                  startIcon={<Iconify icon={pricingIcons.schedule} />}
                >
                  Schedule Price Change
                </Button>
              )
            }
          >
            <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
              <Label color="success">Locked</Label>
              {locked && (
                <Typography variant="body2" color="text.secondary">
                  {`${modelLabel(locked.model)} · ${locked.feePeriod} · Pickup + Drop`}
                </Typography>
              )}
            </Stack>
          </FormSectionCard>
          {locked?.model === 'StopBased' && (
            <FormSectionCard
              title="Stop Fares"
              icon={pricingIcons.details}
              action={canOpenRoutes && <OpenRoutesButton />}
            >
              <StopPriceInstructions />
            </FormSectionCard>
          )}
          {scheduling && canSchedule && (
            <FormSectionCard title="Schedule Price Change" icon={pricingIcons.schedule}>
              <Typography variant="body2" color="text.secondary">
                The new price applies from its effective date.
              </Typography>
              <Box sx={fieldGrid}>
                <PriceField form={form} disabled={busy} />
                <EffectiveDateField form={form} disabled={busy} {...dates} />
              </Box>
              <Stack
                direction="row"
                spacing={1}
                justifyContent="flex-end"
                useFlexGap
                flexWrap="wrap"
              >
                <CancelButton
                  onClick={() =>
                    navigation.requestNavigation(() => {
                      form.resetForm();
                      setScheduling(false);
                    })
                  }
                />
                <SubmitButton size="small" buttonText="Schedule" loading={busy} />
              </Stack>
            </FormSectionCard>
          )}
          <SavedPrices config={config} />
        </>
      )}
      {!config.isLocked && !canManage && (
        <Alert severity="info">
          A user with permission to manage pricing can configure this academic year.
        </Alert>
      )}
      <ConfirmDialog
        open={Boolean(confirmation)}
        onClose={() => setConfirmation(null)}
        title="Lock Pricing Model"
        icon="warning"
        compactBody
        cancelText="Keep Editing"
        content={
          confirmation && (
            <Stack spacing={1}>
              <Typography variant="body2">
                Lock {modelLabel(confirmation.model)} with {confirmation.feePeriod.toLowerCase()}{' '}
                billing for {yearName}? The model and fee period will stay fixed for this academic
                year.
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Effective {dayjs(confirmation.effectiveFrom).format('DD MMM YYYY')}
                {confirmation.amount != null && ` · ${formatMoney(confirmation.amount)}`}
                {confirmation.ratePerKm != null && ` · ${formatMoney(confirmation.ratePerKm)}/km`}
              </Typography>
            </Stack>
          )
        }
        action={
          <SubmitButton
            type="button"
            size="small"
            buttonText={lockLabel}
            onClick={() => confirmLock()}
            loading={locking}
            startIcon={<Iconify icon={pricingIcons.lock} />}
          />
        }
      />
      {navigation.confirmation}
    </Stack>
  );
}

export default function PricingModelScreen() {
  const year = useSelector((state: RootState) => state.globalState.currentYear);
  const yearId = year?.id ?? '';
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const query = useGetPricingModelQuery({ academicYearId: yearId }, { skip: !yearId });

  return (
    <Box sx={{ minWidth: 0 }}>
      <CustomBreadcrumbs
        heading={heading}
        layout="inline"
        description="Set the transport fare model and fee period for the selected academic year."
        links={[
          { name: 'Transport', href: transportPaths.dashboard },
          { name: 'Settings', href: transportPaths.settings.root },
          { name: heading },
        ]}
      />
      <Box sx={{ px: 1, pb: 1.5 }}>
        {!yearId && (
          <Alert severity="info">
            Select an academic year in the top bar to view its pricing model.
          </Alert>
        )}
        {yearId && query.isError && (
          <Alert
            severity="error"
            action={
              <Button type="button" size="small" color="inherit" onClick={() => query.refetch()}>
                Retry
              </Button>
            }
          >
            Could not load the pricing model for this academic year.
          </Alert>
        )}
        {yearId &&
          !query.isError &&
          (query.currentData ? (
            <PricingWorkspace
              key={yearId}
              yearId={yearId}
              yearName={year?.name || 'Selected academic year'}
              config={query.currentData}
              canManage={
                query.currentData.canManage &&
                hasGrantedPermission(permissions, transportPricingModelPermissions.write)
              }
              canOpenRoutes={hasNavigationPermission(
                permissions,
                transportPermissions.routeManagement
              )}
            />
          ) : (
            <Stack spacing={1.5} role="status" aria-label="Loading pricing model">
              <Skeleton variant="rounded" height={52} />
              <Box sx={workspaceGrid}>
                <Skeleton variant="rounded" height={232} />
                <Skeleton variant="rounded" height={268} />
              </Box>
            </Stack>
          ))}
      </Box>
    </Box>
  );
}
