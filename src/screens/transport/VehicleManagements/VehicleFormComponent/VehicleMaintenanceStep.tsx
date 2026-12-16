import type { FormikProps } from 'formik';

import { Grid, Stack, TextField } from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import NumericFormatCustom from 'src/components/custom-numeric-format';

import type { IVehiclePayload, VehicleCompliance } from '../Components/type';

interface VehicleMaintenanceStepProps {
  formik: Pick<
    FormikProps<Pick<IVehiclePayload, keyof VehicleCompliance>>,
    'values' | 'touched' | 'errors' | 'handleChange' | 'setFieldValue'
  >;
}

const VehicleMaintenanceStep = ({ formik }: VehicleMaintenanceStepProps) => (
  <Stack spacing={1.5}>
    <FormSectionCard
      title="Insurance"
      icon="mdi:umbrella-outline"
      descriptionTooltip="Record the insurer, policy number, coverage amount, and dates."
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4 }} sx={{ mb: 1 }}>
          <ShakingTextField
            error={!!(formik.touched.insuranceCompany && formik.errors.insuranceCompany)}
          >
            <TextField
              fullWidth
              name="insuranceCompany"
              label="Insurance company"
              value={formik.values.insuranceCompany}
              onChange={formik.handleChange}
              error={!!(formik.touched.insuranceCompany && formik.errors.insuranceCompany)}
              helperText={formik.touched.insuranceCompany && formik.errors.insuranceCompany}
              size="small"
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField error={!!(formik.touched.policyNo && formik.errors.policyNo)}>
            <TextField
              fullWidth
              name="policyNo"
              label="Policy number"
              value={formik.values.policyNo}
              onChange={formik.handleChange}
              error={!!(formik.touched.policyNo && formik.errors.policyNo)}
              helperText={formik.touched.policyNo && formik.errors.policyNo}
              size="small"
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField
            error={!!(formik.touched.insuranceIssueDate && formik.errors.insuranceIssueDate)}
          >
            <DatePicker
              label="Issue date"
              value={formik.values.insuranceIssueDate}
              format="DD/MM/YYYY"
              onChange={(date) => formik.setFieldValue('insuranceIssueDate', date)}
              slotProps={{
                textField: {
                  fullWidth: true,
                  size: 'small',
                  error: !!(formik.touched.insuranceIssueDate && formik.errors.insuranceIssueDate),
                  helperText: formik.touched.insuranceIssueDate && formik.errors.insuranceIssueDate,
                },
              }}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField
            error={!!(formik.touched.insuranceExpiryDate && formik.errors.insuranceExpiryDate)}
          >
            <DatePicker
              label="Expiry date"
              value={formik.values.insuranceExpiryDate}
              format="DD/MM/YYYY"
              onChange={(date) => formik.setFieldValue('insuranceExpiryDate', date)}
              slotProps={{
                textField: {
                  fullWidth: true,
                  size: 'small',
                  error: !!(
                    formik.touched.insuranceExpiryDate && formik.errors.insuranceExpiryDate
                  ),
                  helperText:
                    formik.touched.insuranceExpiryDate && formik.errors.insuranceExpiryDate,
                },
              }}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField
            error={formik.touched.coverageAmount && Boolean(formik.errors.coverageAmount)}
          >
            <NumericFormatCustom
              size="small"
              label="Coverage amount"
              name="coverageAmount"
              value={formik.values.coverageAmount}
              onChange={formik.handleChange}
              fullWidth
              error={formik.touched.coverageAmount && Boolean(formik.errors.coverageAmount)}
              helperText={formik.touched.coverageAmount && formik.errors.coverageAmount}
            />
          </ShakingTextField>
        </Grid>
      </Grid>
    </FormSectionCard>

    <FormSectionCard
      title="PUC"
      icon="mdi:leaf-outline"
      descriptionTooltip="Record the PUC certificate number and dates."
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField
            error={!!(formik.touched.pucCertificateNo && formik.errors.pucCertificateNo)}
          >
            <TextField
              fullWidth
              name="pucCertificateNo"
              label="Certificate number"
              value={formik.values.pucCertificateNo}
              onChange={formik.handleChange}
              error={!!(formik.touched.pucCertificateNo && formik.errors.pucCertificateNo)}
              helperText={formik.touched.pucCertificateNo && formik.errors.pucCertificateNo}
              size="small"
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField error={!!(formik.touched.pucIssueDate && formik.errors.pucIssueDate)}>
            <DatePicker
              label="Issue date"
              format="DD/MM/YYYY"
              value={formik.values.pucIssueDate}
              onChange={(date) => formik.setFieldValue('pucIssueDate', date)}
              slotProps={{
                textField: {
                  fullWidth: true,
                  size: 'small',
                  error: !!(formik.touched.pucIssueDate && formik.errors.pucIssueDate),
                  helperText: formik.touched.pucIssueDate && formik.errors.pucIssueDate,
                },
              }}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField error={!!(formik.touched.pucExpiryDate && formik.errors.pucExpiryDate)}>
            <DatePicker
              label="Expiry date"
              format="DD/MM/YYYY"
              value={formik.values.pucExpiryDate}
              onChange={(date) => formik.setFieldValue('pucExpiryDate', date)}
              slotProps={{
                textField: {
                  fullWidth: true,
                  size: 'small',
                  error: !!(formik.touched.pucExpiryDate && formik.errors.pucExpiryDate),
                  helperText: formik.touched.pucExpiryDate && formik.errors.pucExpiryDate,
                },
              }}
            />
          </ShakingTextField>
        </Grid>
      </Grid>
    </FormSectionCard>

    <FormSectionCard
      title="Fitness Certificate"
      icon="mdi:clipboard-check-outline"
      descriptionTooltip="Record the fitness certificate number and dates."
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField
            error={!!(formik.touched.fitnessCertificateNo && formik.errors.fitnessCertificateNo)}
          >
            <TextField
              fullWidth
              name="fitnessCertificateNo"
              label="Certificate number"
              value={formik.values.fitnessCertificateNo}
              onChange={formik.handleChange}
              error={!!(formik.touched.fitnessCertificateNo && formik.errors.fitnessCertificateNo)}
              helperText={formik.touched.fitnessCertificateNo && formik.errors.fitnessCertificateNo}
              size="small"
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField
            error={!!(formik.touched.fitnessIssueDate && formik.errors.fitnessIssueDate)}
          >
            <DatePicker
              label="Issue date"
              format="DD/MM/YYYY"
              value={formik.values.fitnessIssueDate}
              onChange={(date) => formik.setFieldValue('fitnessIssueDate', date)}
              slotProps={{
                textField: {
                  fullWidth: true,
                  size: 'small',
                  error: !!(formik.touched.fitnessIssueDate && formik.errors.fitnessIssueDate),
                  helperText: formik.touched.fitnessIssueDate && formik.errors.fitnessIssueDate,
                },
              }}
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField
            error={!!(formik.touched.fitnessExpiryDate && formik.errors.fitnessExpiryDate)}
          >
            <DatePicker
              label="Expiry date"
              format="DD/MM/YYYY"
              value={formik.values.fitnessExpiryDate}
              onChange={(date) => formik.setFieldValue('fitnessExpiryDate', date)}
              slotProps={{
                textField: {
                  fullWidth: true,
                  size: 'small',
                  error: !!(formik.touched.fitnessExpiryDate && formik.errors.fitnessExpiryDate),
                  helperText: formik.touched.fitnessExpiryDate && formik.errors.fitnessExpiryDate,
                },
              }}
            />
          </ShakingTextField>
        </Grid>
      </Grid>
    </FormSectionCard>

    <FormSectionCard
      title="Road Tax"
      icon="mdi:receipt-text-outline"
      descriptionTooltip="Record the road tax receipt number and issue date."
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <ShakingTextField
            error={!!(formik.touched.roadTaxReceiptNo && formik.errors.roadTaxReceiptNo)}
          >
            <TextField
              fullWidth
              name="roadTaxReceiptNo"
              label="Receipt number"
              value={formik.values.roadTaxReceiptNo}
              onChange={formik.handleChange}
              error={!!(formik.touched.roadTaxReceiptNo && formik.errors.roadTaxReceiptNo)}
              helperText={formik.touched.roadTaxReceiptNo && formik.errors.roadTaxReceiptNo}
              size="small"
            />
          </ShakingTextField>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ShakingTextField
            error={!!(formik.touched.roadTaxIssueDate && formik.errors.roadTaxIssueDate)}
          >
            <DatePicker
              label="Issue date"
              format="DD/MM/YYYY"
              value={formik.values.roadTaxIssueDate}
              onChange={(date) => formik.setFieldValue('roadTaxIssueDate', date)}
              slotProps={{
                textField: {
                  fullWidth: true,
                  size: 'small',
                  error: !!(formik.touched.roadTaxIssueDate && formik.errors.roadTaxIssueDate),
                  helperText: formik.touched.roadTaxIssueDate && formik.errors.roadTaxIssueDate,
                },
              }}
            />
          </ShakingTextField>
        </Grid>
      </Grid>
    </FormSectionCard>
  </Stack>
);

export default VehicleMaintenanceStep;
