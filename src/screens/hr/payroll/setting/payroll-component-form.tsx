'use client';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import {
  SetupEditorBody,
  SetupEditorGuard,
  SetupEditorActions,
} from 'src/screens/hr/setup/hr-setup-editor-context';
import {
  Box,
  Grid,
  Stack,
  Alert,
  Button,
  Dialog,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { PayrollCalculationFields } from './payroll-calculation-fields';
import { usePayrollComponent, type ComponentFormProps } from './use-payroll-component';

import type { ComponentKind } from './payroll-component-fields';

const componentTypes = ['Fixed', 'Variable'];
export type { ComponentFormProps } from './use-payroll-component';
export function PayrollComponentForm(props: ComponentFormProps & { kind: ComponentKind }) {
  const { handleClose } = props;
  const {
    earning,
    label,
    formik,
    nameError,
    nameInput,
    setDuplicateNameError,
    busy,
    impactPreview,
    setImpactPreview,
    confirmUpdate,
    calculation,
  } = usePayrollComponent(props);
  return (
    <>
      <SetupEditorGuard initialValues={formik.initialValues} currentValues={formik.values}>
        <SetupEditorBody>
          <Stack spacing={2}>
            <FormSectionCard
              title={`${label} Details`}
              icon={GlobalIcons.receiptIcon}
              descriptionTooltip={
                earning
                  ? 'Earning components define how staff salary is structured, such as Basic Pay or HRA.'
                  : 'Deduction components define how amount is deducted from staff salary, such as PF or Tax.'
              }
            >
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={Boolean(nameError)}>
                    <TextField
                      size="small"
                      fullWidth
                      label={`${label} Name *`}
                      name="componentName"
                      inputRef={nameInput}
                      disabled={busy}
                      value={formik.values.componentName}
                      onChange={(e) => {
                        const value = e.target.value.replace(/[^a-zA-Z0-9-_\s]/g, '');
                        setDuplicateNameError('');
                        formik.setFieldValue('componentName', value);
                      }}
                      error={Boolean(nameError)}
                      helperText={nameError as string}
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField
                    error={formik.touched.componentType && Boolean(formik.errors.componentType)}
                  >
                    <TextField
                      size="small"
                      select
                      fullWidth
                      label={`${label} Type *`}
                      name="componentType"
                      disabled={busy}
                      value={formik.values.componentType}
                      onChange={(e) => {
                        formik.handleChange(e);
                        if (e.target.value === 'Variable') {
                          formik.setFieldValue('amount', '');
                        }
                      }}
                      error={formik.touched.componentType && Boolean(formik.errors.componentType)}
                      helperText={
                        (formik.touched.componentType && formik.errors.componentType) as string
                      }
                    >
                      {componentTypes.map((type) => (
                        <MenuItem key={type} value={type}>
                          {type}
                        </MenuItem>
                      ))}
                    </TextField>
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12, sm: 12 }}>
                  <ShakingTextField
                    error={formik.touched.description && Boolean(formik.errors.description)}
                  >
                    <TextField
                      size="small"
                      fullWidth
                      label="Description"
                      name="description"
                      disabled={busy}
                      multiline
                      rows={2}
                      value={formik.values.description}
                      onChange={formik.handleChange}
                    />
                  </ShakingTextField>
                </Grid>
              </Grid>
            </FormSectionCard>

            <PayrollCalculationFields {...calculation} />
          </Stack>
        </SetupEditorBody>

        <SetupEditorActions>
          <DialogActions>
            <Button
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              size="small"
              variant="outlined"
              disabled={busy}
              onClick={(e) => handleClose(e, false)}
            >
              Cancel
            </Button>
            <Button
              size="small"
              variant="contained"
              type="submit"
              startIcon={<Iconify icon={GlobalIcons.submit} />}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                formik.handleSubmit();
              }}
              loading={busy}
            >
              Submit
            </Button>
          </DialogActions>
        </SetupEditorActions>
      </SetupEditorGuard>
      <Dialog
        open={Boolean(impactPreview)}
        onClose={() => {
          if (!busy) setImpactPreview(null);
        }}
        disableEscapeKeyDown={busy}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Payroll Impact Preview</DialogTitle>
        <DialogContent>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 1.5,
              my: 1,
            }}
          >
            <HrNotice severity="info">
              Synced staff: {impactPreview?.syncedEmployeeCount ?? 0}
            </HrNotice>
            <Alert severity="warning">
              Manual overrides: {impactPreview?.manualOverrideEmployeeCount ?? 0}
            </Alert>
            <Alert severity="success">Draft slips: {impactPreview?.draftSlipCount ?? 0}</Alert>
            <Alert severity="error">
              Finalized slips: {impactPreview?.finalizedSlipCount ?? 0}
            </Alert>
          </Box>
          <Typography variant="body2" color="text.secondary">
            Effective month: {impactPreview?.effectiveMonth}. Normal save updates only staff still
            following the master value. Force apply overwrites manual staff overrides for this
            component and makes them follow the master again.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon="mdi:arrow-left" />}
            disabled={busy}
            onClick={() => setImpactPreview(null)}
          >
            Review
          </Button>
          <Button
            size="small"
            loading={busy}
            variant="outlined"
            startIcon={<Iconify icon="mdi:content-save-outline" />}
            onClick={() => confirmUpdate('SyncedOnly')}
          >
            Save synced only
          </Button>
          <Button
            size="small"
            color="warning"
            startIcon={<Iconify icon="mdi:content-save-all-outline" />}
            variant="contained"
            loading={busy}
            onClick={() => confirmUpdate('ForceApply')}
          >
            Force apply
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
