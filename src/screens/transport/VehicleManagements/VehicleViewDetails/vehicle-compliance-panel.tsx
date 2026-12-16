import { Grid, Typography } from '@mui/material';
import { formatDateOnly } from 'src/utils/date-only';
import { formatNumber } from 'src/utils/formate_number';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';

import type { VehicleCompliance } from '../Components/type';

const sections: {
  title: string;
  icon: string;
  help: string;
  fields: { key: keyof VehicleCompliance; label: string; format?: 'date' | 'amount' }[];
}[] = [
  {
    title: 'Insurance',
    icon: 'mdi:umbrella-outline',
    help: 'Saved insurer, policy number, dates, and coverage amount.',
    fields: [
      { key: 'insuranceCompany', label: 'Insurance company' },
      { key: 'policyNo', label: 'Policy number' },
      { key: 'insuranceIssueDate', label: 'Issue date', format: 'date' },
      { key: 'insuranceExpiryDate', label: 'Expiry date', format: 'date' },
      { key: 'coverageAmount', label: 'Coverage amount', format: 'amount' },
    ],
  },
  {
    title: 'PUC',
    icon: 'mdi:leaf-outline',
    help: 'Saved PUC certificate number and dates.',
    fields: [
      { key: 'pucCertificateNo', label: 'Certificate number' },
      { key: 'pucIssueDate', label: 'Issue date', format: 'date' },
      { key: 'pucExpiryDate', label: 'Expiry date', format: 'date' },
    ],
  },
  {
    title: 'Fitness Certificate',
    icon: 'mdi:clipboard-check-outline',
    help: 'Saved fitness certificate number and dates.',
    fields: [
      { key: 'fitnessCertificateNo', label: 'Certificate number' },
      { key: 'fitnessIssueDate', label: 'Issue date', format: 'date' },
      { key: 'fitnessExpiryDate', label: 'Expiry date', format: 'date' },
    ],
  },
  {
    title: 'Road Tax',
    icon: 'mdi:receipt-text-outline',
    help: 'Saved road tax receipt number and issue date.',
    fields: [
      { key: 'roadTaxReceiptNo', label: 'Receipt number' },
      { key: 'roadTaxIssueDate', label: 'Issue date', format: 'date' },
    ],
  },
];

export function VehicleCompliancePanel({ compliance }: { compliance?: VehicleCompliance | null }) {
  return (
    <Grid container spacing={1.5}>
      {sections.map(({ title, icon, help, fields }) => {
        const savedFields = fields.flatMap(({ key, label, format }) => {
          const value = compliance?.[key];
          if (value == null || value === '') return [];
          if (format === 'amount')
            return [{ key, label, value: formatNumber(value, 'INR', { fractionDigits: 2 }) }];
          return [
            {
              key,
              label,
              value: format === 'date' ? formatDateOnly(String(value)) : String(value),
            },
          ];
        });
        return (
          <Grid key={title} size={12}>
            <DetailSection title={title} icon={icon} helpText={help} sx={{ height: 1 }}>
              {savedFields.length ? (
                <DetailGrid desktopColumns={2}>
                  {savedFields.map(({ key, label, value }) => (
                    <DetailField key={key} label={label} value={value} labelAppearance="standard" />
                  ))}
                </DetailGrid>
              ) : (
                <Typography color="text.secondary" variant="body2">
                  Not added
                </Typography>
              )}
            </DetailSection>
          </Grid>
        );
      })}
    </Grid>
  );
}
