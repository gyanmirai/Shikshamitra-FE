import type { EsiPolicy, EsiPolicyVersionInput } from 'src/redux/hr/esi-policy-api';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { DrawerHeader } from 'src/screens/hr/policies/components/HRPolicySharedUI';
import { useGetEsiComponentTreatmentsQuery } from 'src/redux/hr/statutory-scheme-api';
import {
  useCreateEsiPolicyMutation,
  useAddEsiPolicyVersionMutation,
} from 'src/redux/hr/esi-policy-api';
import {
  Box,
  Grid,
  Stack,
  Alert,
  Button,
  Divider,
  MenuItem,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';
import {
  SetupEditorBody,
  SetupInlineDrawer,
  SetupEditorActions,
  useHrSetupEmbedded,
  useHrSetupEditorState,
} from 'src/screens/hr/setup/hr-setup-editor-context';

import { esiRequestError } from './esi-request-error';

type Values = Record<
  | 'name'
  | 'code'
  | 'effectiveFrom'
  | 'sourceUrl'
  | 'sourceVerifiedOn'
  | 'employeePercentage'
  | 'employerPercentage'
  | 'standardWageCeiling'
  | 'disabilityWageCeiling'
  | 'employeeShareDailyWageExemption'
  | 'establishmentThreshold'
  | 'exclusionCapPercentage'
  | 'inKindCapPercentage'
  | 'roundingPolicy'
  | 'eligibilityBasis'
  | 'calculationBasis'
  | 'eligibilityComponentId'
  | 'calculationComponentId',
  string
>;
const numberSchema = (max: number) =>
  Yup.number().typeError('Enter a number.').required('Required.').min(0).max(max);
const schema = Yup.object({
  name: Yup.string().trim().required('Policy name is required.').max(160),
  code: Yup.string()
    .trim()
    .required('Policy code is required.')
    .matches(/^[A-Z][A-Z0-9_]*$/, 'Use uppercase letters, numbers and underscores.')
    .max(60),
  effectiveFrom: Yup.string()
    .required('Choose the effective month.')
    .matches(/^\d{4}-(0[1-9]|1[0-2])$/),
  employeePercentage: numberSchema(100),
  employerPercentage: numberSchema(100),
  standardWageCeiling: numberSchema(100000000).moreThan(0),
  disabilityWageCeiling: numberSchema(100000000).min(
    Yup.ref('standardWageCeiling'),
    'Must be at least the standard ceiling.'
  ),
  employeeShareDailyWageExemption: numberSchema(100000000),
  establishmentThreshold: numberSchema(1000000).integer().moreThan(0),
  exclusionCapPercentage: numberSchema(100),
  inKindCapPercentage: numberSchema(100),
  sourceUrl: Yup.string()
    .required('Enter the policy source.')
    .url('Enter an HTTPS URL.')
    .matches(/^https:\/\//, 'Use an HTTPS URL.')
    .max(1000),
  sourceVerifiedOn: Yup.string().required('Choose the verification date.'),
  eligibilityComponentId: Yup.string().when('eligibilityBasis', {
    is: 'COMPONENT',
    then: (field) => field.required('Choose a component.'),
  }),
  calculationComponentId: Yup.string().when('calculationBasis', {
    is: 'COMPONENT',
    then: (field) => field.required('Choose a component.'),
  }),
});

export function EsiPolicyEditor({ policy, onClose }: { policy?: EsiPolicy; onClose: () => void }) {
  const embedded = useHrSetupEmbedded();
  const version = policy?.versions[0];
  const components = useGetEsiComponentTreatmentsQuery();
  const [create, creation] = useCreateEsiPolicyMutation();
  const [addVersion, addition] = useAddEsiPolicyVersionMutation();
  const [error, setError] = useState('');
  const request = useRef<{ signature: string; key: string } | null>(null);
  const form = useFormik<Values>({
    initialValues: {
      name: policy?.name || '',
      code: policy?.code || '',
      effectiveFrom: dayjs().add(1, 'month').format('YYYY-MM'),
      employeePercentage: String(version?.employeePercentage ?? 0.75),
      employerPercentage: String(version?.employerPercentage ?? 3.25),
      standardWageCeiling: String(version?.standardWageCeiling ?? 21000),
      disabilityWageCeiling: String(version?.disabilityWageCeiling ?? 25000),
      employeeShareDailyWageExemption: String(version?.employeeShareDailyWageExemption ?? 176),
      establishmentThreshold: String(version?.establishmentThreshold ?? 10),
      exclusionCapPercentage: String(version?.exclusionCapPercentage ?? 50),
      inKindCapPercentage: String(version?.inKindCapPercentage ?? 15),
      roundingPolicy: version?.roundingPolicy || 'NextHigherRupee',
      sourceUrl: version?.sourceUrl || '',
      sourceVerifiedOn: dayjs().format('YYYY-MM-DD'),
      eligibilityBasis: version?.calculationSettings?.eligibilityBasis || 'CLASSIFIED_EARNINGS',
      calculationBasis: version?.calculationSettings?.calculationBasis || 'CLASSIFIED_EARNINGS',
      eligibilityComponentId: version?.calculationSettings?.eligibilityComponentId || '',
      calculationComponentId: version?.calculationSettings?.calculationComponentId || '',
    },
    validationSchema: schema,
    onSubmit: async (values) => {
      const body: EsiPolicyVersionInput = {
        effectiveFrom: `${values.effectiveFrom}-01T00:00:00.000Z`,
        employeePercentage: Number(values.employeePercentage),
        employerPercentage: Number(values.employerPercentage),
        standardWageCeiling: Number(values.standardWageCeiling),
        disabilityWageCeiling: Number(values.disabilityWageCeiling),
        employeeShareDailyWageExemption: Number(values.employeeShareDailyWageExemption),
        establishmentThreshold: Number(values.establishmentThreshold),
        exclusionCapPercentage: Number(values.exclusionCapPercentage),
        inKindCapPercentage: Number(values.inKindCapPercentage),
        roundingPolicy: values.roundingPolicy,
        sourceUrl: values.sourceUrl.trim(),
        sourceVerifiedOn: values.sourceVerifiedOn,
        calculationSettings: {
          eligibilityBasis: values.eligibilityBasis as
            'CLASSIFIED_EARNINGS' | 'GROSS' | 'COMPONENT',
          calculationBasis: values.calculationBasis as
            'CLASSIFIED_EARNINGS' | 'GROSS' | 'COMPONENT',
          eligibilityComponentId:
            values.eligibilityBasis === 'COMPONENT' ? values.eligibilityComponentId : null,
          calculationComponentId:
            values.calculationBasis === 'COMPONENT' ? values.calculationComponentId : null,
        },
        concurrencyStamp: policy?.concurrencyStamp || '',
        idempotencyKey: '',
      };
      const signature = JSON.stringify({
        ...body,
        name: values.name.trim(),
        code: values.code.trim(),
      });
      if (request.current?.signature !== signature)
        request.current = { signature, key: crypto.randomUUID() };
      body.idempotencyKey = request.current.key;
      setError('');
      try {
        if (policy) await addVersion({ id: policy.id, body }).unwrap();
        else await create({ ...body, name: values.name.trim(), code: values.code.trim() }).unwrap();
        shikshaMitraToast.success({
          message: policy ? 'ESIC policy version saved.' : 'ESIC policy created.',
        });
        onClose();
      } catch (cause) {
        setError(
          esiRequestError(
            cause,
            'We could not confirm the ESIC policy save. Your changes are preserved. Try submitting again.'
          )
        );
      }
    },
  });
  const busy = creation.isLoading || addition.isLoading || form.isSubmitting;
  const { requestNavigation, confirmation } = useUnsavedNavigation(!embedded && form.dirty, {
    blockNavigation: !embedded && busy,
  });
  const close = () => requestNavigation(onClose);
  const field = (key: keyof Values, label: string, type?: string) => (
    <ShakingTextField error={Boolean(form.touched[key] && form.errors[key])}>
      <TextField
        size="small"
        fullWidth
        required
        label={label}
        type={type}
        {...form.getFieldProps(key)}
        disabled={busy || Boolean(policy && (key === 'name' || key === 'code'))}
        error={Boolean(form.touched[key] && form.errors[key])}
        helperText={form.touched[key] && form.errors[key]}
        slotProps={type ? { inputLabel: { shrink: true } } : undefined}
      />
    </ShakingTextField>
  );
  const numeric = (key: keyof Values, label: string, percent = false) => (
    <ShakingTextField error={Boolean(form.touched[key] && form.errors[key])}>
      <NumericFormatCustom
        size="small"
        fullWidth
        required
        name={key}
        label={label}
        prefix={percent || key === 'establishmentThreshold' ? '' : undefined}
        suffix={percent ? '%' : undefined}
        decimalScale={key === 'establishmentThreshold' ? 0 : percent ? 4 : 2}
        roundToWholeRupees={false}
        value={form.values[key]}
        disabled={busy}
        onValueChange={({ value }, { source }) => {
          if (source === 'event') form.setFieldValue(key, value);
        }}
        onBlur={form.handleBlur}
        error={Boolean(form.touched[key] && form.errors[key])}
        helperText={form.touched[key] && form.errors[key]}
      />
    </ShakingTextField>
  );
  useHrSetupEditorState({ dirty: form.dirty, busy, save: form.submitForm });
  return (
    <>
      <SetupInlineDrawer
        anchor="right"
        open
        onClose={close}
        PaperProps={{
          role: 'dialog',
          'aria-modal': true,
          'aria-label': policy ? 'New ESIC Policy Version' : 'Create ESIC Policy',
          sx: { width: { xs: '100%', sm: 'min(960px, 92vw)' }, maxWidth: '100%' },
        }}
      >
        <Box
          component="form"
          onSubmit={form.handleSubmit}
          noValidate
          sx={{
            height: embedded ? 'auto' : 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {!embedded && (
            <>
              <DrawerHeader
                title={policy ? `New Version - ${policy.name}` : 'Create ESIC Policy'}
                helpText="Configure effective contribution rates, coverage, and the supporting policy source."
                onClose={close}
                closeDisabled={busy}
              />
              <Divider />
            </>
          )}
          <SetupEditorBody>
            <Box
              component="fieldset"
              disabled={busy}
              inert={busy || undefined}
              aria-busy={busy}
              sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
            >
              <Stack spacing={2}>
                <FormSectionCard
                  title="Policy Details"
                  icon={GlobalIcons.documentIcon}
                  descriptionTooltip="Identify the policy and the first month when this version applies."
                >
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6 }}>{field('name', 'Policy name')}</Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>{field('code', 'Policy code')}</Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      {field('effectiveFrom', 'Effective from', 'month')}
                    </Grid>
                    <Grid size={12}>
                      <Typography variant="body2" color="text.secondary">
                        Versions are immutable. A new version replaces the previous version from its
                        effective month.
                      </Typography>
                    </Grid>
                  </Grid>
                </FormSectionCard>
                <FormSectionCard
                  title="Contributions and Coverage"
                  icon={GlobalIcons.receiptIcon}
                  descriptionTooltip="Set the employee and school contribution rates and wage ceilings."
                >
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      {numeric('employeePercentage', 'Employee share', true)}
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      {numeric('employerPercentage', 'School share', true)}
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      {numeric('standardWageCeiling', 'Standard wage ceiling')}
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      {numeric('disabilityWageCeiling', 'Disability wage ceiling')}
                    </Grid>
                  </Grid>
                </FormSectionCard>
                <Box component="details">
                  <Typography
                    component="summary"
                    variant="subtitle2"
                    sx={{ cursor: 'pointer', py: 1 }}
                  >
                    Advanced calculation settings
                  </Typography>
                  <Grid container spacing={2} sx={{ mt: 1 }}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      {numeric('employeeShareDailyWageExemption', 'Employee daily wage exemption')}
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      {numeric('establishmentThreshold', 'Establishment threshold')}
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      {numeric('exclusionCapPercentage', 'Exclusion cap', true)}
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      {numeric('inKindCapPercentage', 'In-kind cap', true)}
                    </Grid>
                    {(['eligibility', 'calculation'] as const).map((kind) => (
                      <Grid key={kind} size={{ xs: 12, sm: 6 }}>
                        <Stack spacing={2}>
                          <TextField
                            select
                            fullWidth
                            size="small"
                            label={
                              kind === 'eligibility' ? 'Eligibility basis' : 'Contribution basis'
                            }
                            {...form.getFieldProps(`${kind}Basis`)}
                            disabled={busy}
                          >
                            <MenuItem value="CLASSIFIED_EARNINGS">Classified earnings</MenuItem>
                            <MenuItem value="GROSS">Gross salary</MenuItem>
                            <MenuItem value="COMPONENT">Salary component</MenuItem>
                          </TextField>
                          {form.values[`${kind}Basis`] === 'COMPONENT' && (
                            <ShakingTextField
                              error={Boolean(
                                form.touched[`${kind}ComponentId`] &&
                                form.errors[`${kind}ComponentId`]
                              )}
                            >
                              <TextField
                                select
                                required
                                fullWidth
                                size="small"
                                label={
                                  kind === 'eligibility'
                                    ? 'Eligibility component'
                                    : 'Contribution component'
                                }
                                {...form.getFieldProps(`${kind}ComponentId`)}
                                disabled={busy || components.isLoading || components.isError}
                                error={Boolean(
                                  form.touched[`${kind}ComponentId`] &&
                                  form.errors[`${kind}ComponentId`]
                                )}
                                helperText={
                                  form.touched[`${kind}ComponentId`] &&
                                  form.errors[`${kind}ComponentId`]
                                }
                              >
                                {components.data?.map((item) => (
                                  <MenuItem key={item.componentId} value={item.componentId}>
                                    {item.componentName}
                                  </MenuItem>
                                ))}
                              </TextField>
                            </ShakingTextField>
                          )}
                        </Stack>
                      </Grid>
                    ))}
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        select
                        fullWidth
                        size="small"
                        label="Rounding"
                        {...form.getFieldProps('roundingPolicy')}
                        disabled={busy}
                      >
                        <MenuItem value="NextHigherRupee">Next higher rupee</MenuItem>
                        <MenuItem value="TwoDecimalsAwayFromZero">Two decimals</MenuItem>
                      </TextField>
                    </Grid>
                    {components.isError && (
                      <Grid size={12}>
                        <Alert
                          severity="error"
                          action={<Button onClick={() => components.refetch()}>Retry</Button>}
                        >
                          Salary components could not be loaded.
                        </Alert>
                      </Grid>
                    )}
                  </Grid>
                </Box>
                <FormSectionCard
                  title="Policy Source"
                  icon={GlobalIcons.documentIcon}
                  descriptionTooltip="Record the official source and the date it was verified."
                >
                  <Grid container spacing={2}>
                    <Grid size={12}>{field('sourceUrl', 'Source URL')}</Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      {field('sourceVerifiedOn', 'Verified on', 'date')}
                    </Grid>
                  </Grid>
                </FormSectionCard>
                {error && <Alert severity="error">{error}</Alert>}
              </Stack>
            </Box>
          </SetupEditorBody>
          <SetupEditorActions>
            <Divider />
            <DialogActions>
              <Button
                size="small"
                startIcon={<Iconify icon={GlobalIcons.cancel} />}
                variant="outlined"
                onClick={close}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button
                size="small"
                startIcon={<Iconify icon={GlobalIcons.submit} />}
                variant="contained"
                type="submit"
                loading={busy}
              >
                Submit
              </Button>
            </DialogActions>
          </SetupEditorActions>
        </Box>
      </SetupInlineDrawer>
      {confirmation}
    </>
  );
}
