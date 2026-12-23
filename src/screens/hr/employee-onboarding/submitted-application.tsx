import type { ReactNode } from 'react';
import type { EmployeeApplication } from 'src/redux/hr/employeeOnboardingApi';

import { Card, Grid, Stack, Typography } from '@mui/material';

import { formatDate } from './application-display';
import { workAssignmentText } from './work-assignment';

const formatBoolean = (value?: boolean | null) => {
  if (value === true) return 'Yes';
  if (value === false) return 'No';
  return '-';
};

function DetailField({
  label,
  value,
  multiline = false,
}: {
  label: string;
  value?: string | number | null;
  multiline?: boolean;
}) {
  return (
    <Stack spacing={0.5}>
      <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.2 }}>
        {label}
      </Typography>
      <Typography
        variant="body2"
        sx={{
          whiteSpace: multiline ? 'pre-wrap' : 'normal',
          wordBreak: 'break-word',
          color: value ? 'text.primary' : 'text.disabled',
        }}
      >
        {value || '-'}
      </Typography>
    </Stack>
  );
}

export function DetailSection({
  title,
  children,
  testId,
}: {
  title: string;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <Card sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2, height: '100%' }} data-testid={testId}>
      <Stack spacing={1.5}>
        <Typography
          variant="subtitle2"
          fontWeight={600}
          color="text.secondary"
          textTransform="uppercase"
        >
          {title}
        </Typography>
        {children}
      </Stack>
    </Card>
  );
}

export function SubmittedApplication({ application }: { application: EmployeeApplication }) {
  const { personalInfo: submittedPersonal, familyInfo, additionalInfo } = application;
  const candidateEmail = submittedPersonal?.email || application.email;
  const candidateMobile = submittedPersonal?.mobileNo || application.mobileNo;
  const candidateSecondaryMobile =
    submittedPersonal?.secondaryMobileNo || application.secondaryMobileNo;
  const submittedPosition = submittedPersonal?.designation || application.positionAppliedFor;
  const submittedDepartment = submittedPersonal?.department;
  const submittedQualification =
    submittedPersonal?.qualification || application.qualificationSummary;
  const submittedIdentificationMark = submittedPersonal?.identificationMark1;
  const address =
    [
      submittedPersonal?.address1 || application.address1,
      submittedPersonal?.address2 || application.address2,
      submittedPersonal?.city || application.city,
      submittedPersonal?.state?.name || application.state?.name,
      submittedPersonal?.country?.name || application.country?.name,
    ]
      .filter(Boolean)
      .join(', ') || '-';

  return (
    <Grid container spacing={1}>
      <Grid size={{ xs: 12, md: 6 }}>
        <DetailSection title="Application">
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Position" value={submittedPosition} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Functional department" value={submittedDepartment} />
              <DetailField
                label="Organization / work assignment"
                value={workAssignmentText(application)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Submitted" value={formatDate(application.submittedAt)} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Link expires" value={formatDate(application.tokenExpiresAt)} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Application no." value={application.applicationNumber} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Mobile" value={candidateMobile} />
            </Grid>
          </Grid>
        </DetailSection>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <DetailSection title="Candidate details">
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Email" value={candidateEmail} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Secondary mobile" value={candidateSecondaryMobile} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField
                label="Date of birth"
                value={formatDate(submittedPersonal?.dateOfBirth || application.dateOfBirth)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Qualification" value={submittedQualification} multiline />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField
                label="Identification mark"
                value={submittedIdentificationMark}
                multiline
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Address" value={address} multiline />
            </Grid>
          </Grid>
        </DetailSection>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <DetailSection title="Family information">
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Father name" value={familyInfo?.fatherDetails?.name} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Father mobile" value={familyInfo?.fatherDetails?.mobileNo} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Mother name" value={familyInfo?.motherDetails?.name} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Mother mobile" value={familyInfo?.motherDetails?.mobileNo} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Spouse name" value={familyInfo?.spouseDetails?.name} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Spouse mobile" value={familyInfo?.spouseDetails?.mobileNo} />
            </Grid>
          </Grid>
        </DetailSection>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <DetailSection title="Additional details">
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField
                label="Person with disability"
                value={formatBoolean(additionalInfo?.personWithDisability)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField label="Second language" value={additionalInfo?.secondLanguage} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField
                label="Library member"
                value={formatBoolean(additionalInfo?.isLibraryMember)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DetailField
                label="Transport member"
                value={formatBoolean(additionalInfo?.isTransportMember)}
              />
            </Grid>
          </Grid>
        </DetailSection>
      </Grid>

      <Grid size={{ xs: 12 }}>
        <DetailSection title="Work experience" testId="employee-onboarding-work-experience-list">
          {(application.workExperiences || []).length ? (
            <Grid container spacing={2}>
              {application.workExperiences?.map((experience, index) => (
                <Grid
                  key={`${experience.mediumStageName || 'experience'}-${index}`}
                  size={{ xs: 12, md: 6 }}
                >
                  <Card variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
                    <Stack spacing={0.5}>
                      <Typography variant="subtitle2">
                        {experience.mediumStageName || '-'}
                        {experience.designation ? `, ${experience.designation}` : ''}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {[experience.department, experience.city].filter(Boolean).join(' - ') ||
                          '-'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {[formatDate(experience.startDate), formatDate(experience.endDate)]
                          .filter((value) => value !== '-')
                          .join(' to ') || '-'}
                      </Typography>
                    </Stack>
                  </Card>
                </Grid>
              ))}
            </Grid>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No work experience submitted.
            </Typography>
          )}
        </DetailSection>
      </Grid>
    </Grid>
  );
}
