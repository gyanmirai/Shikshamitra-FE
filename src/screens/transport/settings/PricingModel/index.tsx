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
import { DetailField } from 'src/components/detail-view';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { FormSectionCard, FormSectionHeader } from 'src/components/form-section-card';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { Box, Card, Alert, Stack, Button, Divider, Skeleton, Typography } from '@mui/material';
import { transportPaths, transportPricingModelPermissions } from 'src/constants/transport-menu';
import {
  useGetPricingModelQuery,
  useLockPricingModelMutation,
  useUnlockPricingModelMutation,
  useSchedulePricingModelRateMutation,
} from 'src/redux/transport/pricing-model-api';

import { FarePreview, ScheduledPrices, SavedModelDetails } from './pricing-model-summary';
import { useTransportSettingsBack } from '../use-transport-settings-back';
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
  reload: () => void;
};

function PricingWorkspace({ yearId, yearName, config, canManage, reload }: WorkspaceProps) {
  const locked = config.current ?? config.scheduled[0];
  const latest = config.scheduled.at(-1) ?? config.current;
  const [scheduling, setScheduling] = useState(false);
  const [confirmation, setConfirmation] = useState<PricingModelInput | null>(null);
  const [unlockVersionId, setUnlockVersionId] = useState<string | null>(null);
  const [lockModel, { isLoading: locking }] = useLockPricingModelMutation();
  const [unlockModel, { isLoading: unlocking }] = useUnlockPricingModelMutation();
  const [scheduleRate, { isLoading: savingRate }] = useSchedulePricingModelRateMutation();
  const dates = getPricingDates(config, latest);
  const canSchedule =
    config.isLocked &&
    canManage &&
    Boolean(latest) &&
    latest?.model !== 'StopBased' &&
    !dates.minDate.isAfter(dates.maxDate, 'day');
  const editingSetup = !config.isLocked && canManage && (!latest || Boolean(config.editId));

  const form = useFormik<PricingFormValues>({
    initialValues: initialValues(dates.initialDate, latest, Boolean(config.editId)),
    enableReinitialize: true,
    validationSchema: getPricingSchema(dates.minDate, dates.maxDate),
    onSubmit: async (values) => {
      if (editingSetup && values.feePeriod) {
        setConfirmation({
          ...priceInput(values),
          model: values.model,
          feePeriod: values.feePeriod,
          ...(config.editId && { editId: config.editId }),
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

  const busy = form.isSubmitting || locking || savingRate || unlocking;
  const navigation = useUnsavedNavigation(form.dirty && (editingSetup || scheduling), {
    blockNavigation: busy,
    guardContextChanges: true,
  });

  async function confirmLock() {
    if (!confirmation || !editingSetup || locking) return;
    try {
      await lockModel({ scope: { academicYearId: yearId }, body: confirmation }).unwrap();
      form.resetForm();
      setConfirmation(null);
      shikshaMitraToast.success({ message: 'Pricing model locked.' });
    } catch (error) {
      shikshaMitraToast.error({ message: parseApiProblemDetail(error).detail });
    }
  }

  async function requestUnlock(expectedVersionId: string, acknowledgeUsage: boolean) {
    if (unlocking) return;
    try {
      await unlockModel({
        scope: { academicYearId: yearId },
        body: { expectedVersionId, acknowledgeUsage },
      }).unwrap();
      setUnlockVersionId(null);
      shikshaMitraToast.success({ message: 'Pricing model unlocked for editing.' });
    } catch (error) {
      const problem = parseApiProblemDetail(error);
      if (problem.errorCode === 'TR:PricingModel:0011') {
        setUnlockVersionId(expectedVersionId);
        return;
      }
      if (problem.errorCode === 'TR:PricingModel:0012') {
        setUnlockVersionId(null);
        reload();
      }
      shikshaMitraToast.error({ message: problem.detail });
    }
  }

  const scheduledPrices = config.current ? config.scheduled : config.scheduled.slice(1);

  return (
    <Stack component="form" spacing={1.5} onSubmit={form.handleSubmit} noValidate aria-busy={busy}>
      {editingSetup && (
        <Card
          component="section"
          aria-label="Pricing Setup"
          variant="outlined"
          sx={{ minWidth: 0, borderRadius: 2, containerType: 'inline-size' }}
        >
          <Stack
            component="section"
            aria-label="Pricing model selection"
            spacing={2}
            sx={{ p: { xs: 1.5, sm: 2 } }}
          >
            <FormSectionHeader
              title="Choose a Pricing Model"
              icon={pricingIcons.details}
              descriptionTooltip="The model determines how transport fares are calculated."
              action={config.editId ? <Label color="warning">Unlocked</Label> : undefined}
            />
            <PricingModelChoices form={form} disabled={busy} />
          </Stack>
          <Divider />
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr)',
              gap: 2,
              p: { xs: 1.5, sm: 2 },
              '@container (min-width: 640px)': {
                gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)',
              },
            }}
          >
            <Stack component="section" aria-label="Model Details" spacing={2} sx={{ minWidth: 0 }}>
              <FormSectionHeader
                title="Model Details"
                icon={pricingIcons.details}
                descriptionTooltip="Review the fee period and the date this pricing takes effect."
              />
              <Box
                sx={{
                  display: 'grid',
                  gap: 1.5,
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
                }}
              >
                <FeePeriodField form={form} disabled={busy} />
                <EffectiveDateField form={form} disabled={busy} {...dates} />
              </Box>
              {form.values.model !== 'StopBased' && <PriceField form={form} disabled={busy} />}
            </Stack>
            <Box
              component="section"
              aria-label="Fare Preview"
              sx={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                minWidth: 0,
                p: { xs: 1.5, sm: 2 },
                border: 1,
                borderColor: 'divider',
                borderRadius: 1.5,
                bgcolor: 'background.neutral',
              }}
            >
              <FarePreview values={form.values} />
            </Box>
          </Box>
          <Divider />
          <Stack direction="row" justifyContent="flex-end" sx={{ p: { xs: 1.5, sm: 2 } }}>
            <SubmitButton
              size="small"
              buttonText={lockLabel}
              startIcon={<Iconify icon={pricingIcons.lock} />}
              loading={busy}
            />
          </Stack>
        </Card>
      )}
      {!editingSetup && (locked || config.isLocked) && (
        <>
          <FormSectionCard
            aria-label="Pricing Setup"
            title={config.current ? 'Current Pricing' : 'Saved Pricing'}
            icon={pricingIcons.details}
            descriptionTooltip="The pricing model and fee period apply to the selected academic year."
            description={`Transport pricing for ${yearName}`}
            action={
              <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                <Label color={config.isLocked ? 'success' : 'warning'}>
                  {config.isLocked ? 'Locked' : 'Unlocked'}
                </Label>
                {canSchedule && !scheduling && (
                  <Button
                    type="button"
                    size="small"
                    variant="outlined"
                    onClick={() => setScheduling(true)}
                    startIcon={<Iconify icon={pricingIcons.schedule} />}
                  >
                    Schedule Price Change
                  </Button>
                )}
                {config.canUnlock && latest?.id && !scheduling && (
                  <Button
                    type="button"
                    size="small"
                    variant="outlined"
                    disabled={busy}
                    onClick={async () => {
                      if (!latest.id) return;
                      if (config.unlockRequiresWarning) setUnlockVersionId(latest.id);
                      else await requestUnlock(latest.id, false);
                    }}
                    startIcon={<Iconify icon={pricingIcons.unlock} />}
                  >
                    Unlock
                  </Button>
                )}
              </Stack>
            }
          >
            <Divider />
            {locked ? (
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: '1fr',
                    lg: 'minmax(0, 1fr) minmax(0, 3fr)',
                  },
                  gap: 2,
                  minWidth: 0,
                }}
              >
                <Box
                  component="section"
                  aria-label="Selected Pricing Model"
                  sx={{
                    minWidth: 0,
                    borderRight: { lg: 1 },
                    borderColor: 'divider',
                    pr: { lg: 2 },
                  }}
                >
                  <DetailField
                    label="Pricing model"
                    value={modelLabel(locked.model)}
                    labelAppearance="standard"
                  />
                  {locked.model === 'StopBased' && (
                    <Typography variant="caption" color="text.secondary">
                      Fare set in Stops
                    </Typography>
                  )}
                </Box>
                <Box
                  component="section"
                  aria-label="Model Details"
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))',
                    gap: 2,
                    minWidth: 0,
                  }}
                >
                  <SavedModelDetails version={locked} inEffect={Boolean(config.current)} />
                </Box>
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No pricing details are available for this academic year.
              </Typography>
            )}
          </FormSectionCard>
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
          {scheduledPrices.length > 0 && <ScheduledPrices versions={scheduledPrices} />}
        </>
      )}
      {!config.isLocked && !locked && !canManage && (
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
                billing for {yearName}? This pricing will apply from the effective date below.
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
      <ConfirmDialog
        open={Boolean(unlockVersionId)}
        onClose={() => setUnlockVersionId(null)}
        title="Unlock Pricing Model?"
        icon="warning"
        compactBody
        content="Routes or students already use this pricing model. Changes after unlocking may affect their fares."
        action={
          <SubmitButton
            type="button"
            size="small"
            buttonText="Unlock"
            loading={unlocking}
            startIcon={<Iconify icon={pricingIcons.unlock} />}
            onClick={() => unlockVersionId && requestUnlock(unlockVersionId, true)}
          />
        }
      />
      {navigation.confirmation}
    </Stack>
  );
}

export default function PricingModelScreen() {
  const goBack = useTransportSettingsBack();
  const year = useSelector((state: RootState) => state.globalState.currentYear);
  const yearId = year?.id ?? '';
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const query = useGetPricingModelQuery({ academicYearId: yearId }, { skip: !yearId });

  return (
    <Box sx={{ minWidth: 0 }}>
      <CustomBreadcrumbs
        heading={heading}
        layout="inline"
        isBack
        onBack={goBack}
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
              reload={() => query.refetch()}
              canManage={
                query.currentData.canManage &&
                hasGrantedPermission(permissions, transportPricingModelPermissions.write)
              }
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
