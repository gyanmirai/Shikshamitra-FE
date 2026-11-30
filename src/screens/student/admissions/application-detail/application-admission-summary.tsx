import type { ReactNode } from 'react';
import type { AdmissionApplication } from 'src/redux/student/admissions/admission-applications-api';

import { Typography } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { fDate } from 'src/utils/format-time';
import { FormSectionCard } from 'src/components/form-section-card';
import { DetailGrid, DetailField } from 'src/components/detail-view';

type Props = {
  application: Pick<AdmissionApplication, 'applicantName' | 'standardName'>;
  joiningDate?: string | null;
  contact?: { name?: string | null; mobile?: string | null; email?: string | null };
  action?: ReactNode;
  children?: ReactNode;
};

export function ApplicationAdmissionSummary({
  application,
  joiningDate,
  contact,
  action,
  children,
}: Props) {
  return (
    <FormSectionCard
      title="Admission Summary"
      aria-label="Admission Summary"
      icon={GlobalIcons.admissionDetails}
      descriptionTooltip="Review the saved applicant and primary contact before finalizing admission."
      sx={{ minWidth: 0, containerType: 'inline-size' }}
      action={action}
    >
      <DetailGrid>
        {[
          { label: 'Student', value: application.applicantName },
          { label: 'Class', value: application.standardName },
          ...(joiningDate ? [{ label: 'Joining date', value: fDate(joiningDate) }] : []),
          ...(contact?.name ? [{ label: 'Primary contact', value: contact.name }] : []),
          ...(contact
            ? [
                { label: 'Mobile', value: contact.mobile },
                { label: 'Email', value: contact.email },
              ]
            : []),
        ].map(({ label, value }) => (
          <DetailField key={label} label={label} value={value} labelAppearance="standard" />
        ))}
      </DetailGrid>
      {children}
    </FormSectionCard>
  );
}

export function ApplicationAdmissionOnboardingNote() {
  return (
    <FormSectionCard
      title="Next in Student Onboarding"
      icon="mdi:account-school-outline"
      descriptionTooltip="Admission finalization opens Student Setup. Placement and identification numbers are completed there."
    >
      <Typography variant="body2" color="text.secondary">
        Division, GR number and roll number are completed in Student Setup.
      </Typography>
    </FormSectionCard>
  );
}
