import type { ReactNode } from 'react';
import type { AdmissionApplication } from 'src/redux/student/admissions/admission-applications-api';

import { GlobalIcons } from 'src/utils/icons';
import { fDate } from 'src/utils/format-time';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';
import { DetailGrid, DetailField } from 'src/components/detail-view';
import { Box, List, ListItem, Typography, ListItemIcon } from '@mui/material';

type Props = {
  application: Pick<AdmissionApplication, 'applicantName' | 'standardName'>;
  joiningDate?: string | null;
  contact?: { name?: string | null; mobile?: string | null; email?: string | null };
  action?: ReactNode;
  children?: ReactNode;
};

const onboardingTasks = [
  { label: 'Assign a division', icon: GlobalIcons.family },
  { label: 'Set the GR number', icon: 'mdi:identifier' },
  { label: 'Set the roll number', icon: 'mdi:format-list-numbered' },
];

export function ApplicationAdmissionOverview(props: Props) {
  return (
    <Box sx={{ minWidth: 0, containerType: 'inline-size' }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr)',
          gap: 2,
          '@container (min-width: 800px)': {
            gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 3fr)',
          },
        }}
      >
        <ApplicationAdmissionSummary {...props} />
        <ApplicationAdmissionOnboardingNote />
      </Box>
    </Box>
  );
}

function ApplicationAdmissionSummary({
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

function ApplicationAdmissionOnboardingNote() {
  return (
    <FormSectionCard
      title="Next in Student Onboarding"
      aria-label="Next in Student Onboarding"
      icon={GlobalIcons.admissionStudent}
      descriptionTooltip="Complete these tasks in Student Enrollment after admission approval."
      sx={{ minWidth: 0 }}
    >
      <List disablePadding>
        {onboardingTasks.map(({ label, icon }, index) => (
          <ListItem
            key={label}
            disableGutters
            divider={index < onboardingTasks.length - 1}
            sx={{ py: 1.25 }}
          >
            <ListItemIcon sx={{ minWidth: 32, color: 'text.secondary' }}>
              <Iconify icon={icon} width={20} aria-hidden />
            </ListItemIcon>
            <Typography variant="body2" component="span">
              {label}
            </Typography>
          </ListItem>
        ))}
      </List>
    </FormSectionCard>
  );
}
