import type { RootState } from 'src/redux/store';
import type { StudentRecordProfile } from 'src/redux/student/student-profile-types';
import type { RecordChange } from 'src/redux/student/records/student-record-changes-api';
import type { StudentRecordDetails } from 'src/redux/student/records/student-record-details-api';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { GenderType } from 'src/enums/gender';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import calculateAge from 'src/utils/calculate-age';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { fDate, fDateTime, formatStr } from 'src/utils/format-time';
import { DetailGrid, DetailField } from 'src/components/detail-view';
import { studentPaths, studentPermissions } from 'src/constants/student-menu';
import {
  Box,
  Stack,
  Button,
  Divider,
  TableRow,
  Skeleton,
  TableCell,
  Typography,
} from '@mui/material';

import { StudentProfileAddress } from './student-profile-address';
import { StudentProfileAppAccess } from './student-profile-app-access';
import { StudentProfileSummaryTable } from './student-profile-summary-table';
import AdmissionApplicationDetailScreen from '../admissions/admission-application-detail';
import { profileOverviewContacts, profileOverviewStudentEmail } from './student-profile-overview-model';
import { loadApplicationDecisionCard } from '../admissions/application-detail/application-workspace-panels';

export function ProfileValues({
  values,
  inlineLabels = false,
}: {
  values: { label: string; value: unknown }[];
  inlineLabels?: boolean;
}) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        gridTemplateColumns: {
          xs: inlineLabels ? 'minmax(0, 1fr) minmax(0, 1.3fr)' : '1fr',
          sm: 'minmax(120px, 1fr) minmax(0, 1.3fr)',
        },
        gap: 1.25,
      }}
    >
      {values.map(({ label, value }) => (
        <Box key={label} sx={{ display: 'contents' }}>
          <Typography
            component="dt"
            variant="body2"
            color="text.secondary"
            sx={{ overflowWrap: 'anywhere' }}
          >
            {label}
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
            {value == null || value === '' ? '—' : String(value)}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export function EnrollmentMilestones({ student }: { student: StudentRecordProfile }) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const [openApplicationId, setOpenApplicationId] = useState<string | null>(null);
  const journey =
    student.admissionOnboarding?.find((item) => item.academicYearId === student.academicYearId) ??
    student.admissionOnboarding?.[0];
  if (!journey)
    return (
      <FormSectionCard
        aria-label="Admission & Onboarding"
        icon={GlobalIcons.admissionStudent}
        title="Admission & Onboarding"
        descriptionTooltip="Linked admission, enrollment activation and portal credential status for this student."
      >
        <Divider />
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
          <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
            No linked journey available.
          </Typography>
          <Label color="default">Not linked</Label>
        </Stack>
      </FormSectionCard>
    );
  const credentialsReady = ['Completed', 'Ready', 'Provisioned'].includes(
    journey.credentialsStatus ?? ''
  );
  const credentialsLabel = credentialsReady
    ? 'Completed'
    : journey.credentialsStatus === 'NotRequired'
      ? 'Not required'
      : journey.credentialsStatus === 'Failed'
        ? 'Failed'
        : journey.credentialsStatus === 'Pending'
          ? 'Pending'
          : 'Unavailable';
  const canAdmission = hasGrantedPermission(permissions, 'Students.Admissions.Applications.View');
  const canOnboarding = hasGrantedPermission(permissions, 'Students.Onboarding.View');
  return (
    <FormSectionCard
      aria-label="Admission & Onboarding"
      icon={GlobalIcons.admissionStudent}
      title="Admission & Onboarding"
      descriptionTooltip="Linked admission, enrollment activation and portal credential status for this student."
      actionFullWidthOnMobile
      action={
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          flexWrap="wrap"
          alignItems="baseline"
          justifyContent="flex-end"
          sx={{ minWidth: 0 }}
        >
          <Typography variant="body2" color="text.secondary">
            Application
          </Typography>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            {journey.applicationNumber || '—'}
          </Typography>
        </Stack>
      }
    >
      <StudentProfileSummaryTable
        label="Admission & Onboarding"
        columns={['Milestone', 'Status', 'Date']}
      >
        {[
          {
            label: 'Admission finalized',
            ready: Boolean(journey.finalizedAt),
            date: journey.finalizedAt,
          },
          {
            label: 'Enrollment activated',
            ready: Boolean(journey.activatedAt),
            date: journey.activatedAt,
          },
          {
            label: 'Portal credentials',
            ready: credentialsReady,
            date: null,
            status: credentialsLabel,
          },
        ].map((item) => (
          <TableRow key={item.label}>
            <TableCell component="th" scope="row" sx={{ width: '100%' }}>
              {item.label}
            </TableCell>
            <TableCell sx={{ whiteSpace: 'nowrap' }}>
              <Label
                color={
                  item.status === 'Failed'
                    ? 'error'
                    : item.status === 'Not required' || item.status === 'Unavailable'
                      ? 'default'
                      : item.ready
                        ? 'success'
                        : 'warning'
                }
              >
                {item.status ?? (item.ready ? 'Completed' : 'Pending')}
              </Label>
            </TableCell>
            <TableCell sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}>
              {item.date ? fDate(item.date, formatStr.split.date) : '—'}
            </TableCell>
          </TableRow>
        ))}
      </StudentProfileSummaryTable>
      <Stack spacing={1}>
        {journey.activatedAt && journey.credentialsStatus === 'Pending' && (
          <StudentFeedback
            notificationKey="STU-0761"
            presentation="inline"
            severity="info"
            sx={{ flex: 1, minWidth: 0 }}
          >
            Enrollment is active. Portal credentials are still pending.
          </StudentFeedback>
        )}
        {journey.activatedAt && journey.credentialsStatus === 'Failed' && (
          <StudentFeedback
            notificationKey="STU-0762"
            presentation="persistent"
            severity="warning"
            sx={{ flex: 1, minWidth: 0 }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <Iconify
                icon={GlobalIcons.warning}
                width={20}
                sx={{ color: 'warning.main', flexShrink: 0 }}
              />
              <Box>Enrollment is active. Portal credentials need attention in Onboarding.</Box>
            </Stack>
          </StudentFeedback>
        )}
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" justifyContent="flex-end">
          {canAdmission && (
            <Button
              size="small"
              color="inherit"
              variant="outlined"
              onClick={() => {
                setOpenApplicationId(journey.applicationId);
                // Start loading the decision panel alongside the linked application's requests.
                loadApplicationDecisionCard().catch(() => undefined);
              }}
            >
              View Admission
            </Button>
          )}
          {canOnboarding && (
            <Button
              size="small"
              component={RouterLink}
              color="inherit"
              variant={journey.completedAt ? 'outlined' : 'contained'}
              href={`${studentPaths.onboarding.setup}?case=${encodeURIComponent(
                journey.onboardingCaseId
              )}`}
            >
              {journey.completedAt ? 'View Onboarding' : 'Continue Onboarding'}
            </Button>
          )}
        </Stack>
      </Stack>
      {canAdmission && openApplicationId && (
        <AdmissionApplicationDetailScreen
          key={openApplicationId}
          applicationId={openApplicationId}
          presentation="drawer"
          onClose={() => setOpenApplicationId(null)}
        />
      )}
    </FormSectionCard>
  );
}

export function StudentProfileOverview({
  student,
  details,
  changes,
  changesLoading = false,
  changesError = false,
  canReadChanges = true,
  detailsLoading = false,
  detailsError = false,
  academicYear,
  historyHref,
}: {
  student: StudentRecordProfile;
  details?: StudentRecordDetails;
  changes: RecordChange[];
  changesLoading?: boolean;
  changesError?: boolean;
  canReadChanges?: boolean;
  detailsLoading?: boolean;
  detailsError?: boolean;
  academicYear?: { id?: string | null; name?: string | null };
  historyHref: string;
}) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const birthDate = student.dateOfBirth ? new Date(student.dateOfBirth) : null;
  const validBirthDate = birthDate && !Number.isNaN(birthDate.getTime());
  const yearName =
    student.enrollmentHistory?.find((item) => item.academicYearId === student.academicYearId)
      ?.academicYearName ??
    (academicYear?.id === student.academicYearId || !student.academicYearId
      ? academicYear?.name
      : undefined);
  const studentEmail = profileOverviewStudentEmail(details);
  const personalFieldsMinWidth = studentEmail ? 880 : 680;
  const personalFields = [
    {
      label: 'Date of birth',
      value: validBirthDate ? fDate(student.dateOfBirth, formatStr.split.date) : null,
    },
    {
      label: 'Age',
      value: validBirthDate && birthDate <= new Date() ? calculateAge(student.dateOfBirth!) : null,
    },
    { label: 'Gender', value: student.gender != null ? GenderType[student.gender] : null },
    { label: 'Academic year', value: yearName },
    ...(studentEmail ? [{ label: 'Student Email', value: studentEmail }] : []),
  ];
  const contacts = new Map(
    profileOverviewContacts(details).map(({ label, value }) => [label, value])
  );
  const mainContact = contacts.get('Main contact');
  const relationship = contacts.get('Relationship');
  const address = contacts.get('Address');
  const contactFields = [
    {
      label: 'Main school contact',
      icon: GlobalIcons.studentProfile,
      value: mainContact,
      secondary: relationship === mainContact ? undefined : relationship,
    },
    { label: 'Phone', icon: 'mdi:phone-outline', value: contacts.get('Phone') },
    {
      label: relationship === 'Father' || relationship === 'Mother' ? 'Parent Email' : 'Guardian Email',
      icon: GlobalIcons.email,
      value: contacts.get('Email'),
    },
    {
      label: 'Address',
      icon: 'mdi:map-marker-outline',
      value:
        address && address !== 'Restricted' ? (
          <StudentProfileAddress key={address} address={address} />
        ) : (
          address
        ),
    },
  ];
  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <FormSectionCard
        aria-label="Student Details"
        icon={GlobalIcons.studentProfile}
        title="Student Details"
        descriptionTooltip="Saved personal, academic and family contact information."
        sx={{ minWidth: 0, containerType: 'inline-size' }}
      >
        <Box sx={{ py: 1.25, px: 1.5, borderRadius: 1, bgcolor: 'background.neutral' }}>
          <DetailGrid desktopColumns={personalFields.length} desktopMinWidth={personalFieldsMinWidth}>
            {personalFields.map(({ label, value }) => (
              <Box
                key={label}
                sx={{
                  minWidth: 0,
                  [`@container (min-width: ${personalFieldsMinWidth}px)`]: {
                    '& + &': {
                      pl: 1.5,
                      borderInlineStart: '1px solid',
                      borderColor: 'divider',
                    },
                  },
                }}
              >
                <DetailField label={label} value={value} labelAppearance="standard" />
              </Box>
            ))}
          </DetailGrid>
        </Box>
        {(!detailsError || details) && (
          <Stack spacing={1}>
            <Typography component="h3" variant="subtitle2">
              Parents & Contact
            </Typography>
            <Box
              role={detailsLoading ? 'status' : undefined}
              aria-label={detailsLoading ? 'Loading parents and contact details' : undefined}
            >
              <DetailGrid desktopColumns={4} desktopMinWidth={680}>
                {contactFields.map(({ label, icon, value, secondary }) =>
                  detailsLoading ? (
                    <Stack key={label} direction="row" spacing={1} aria-hidden>
                      <Skeleton variant="rounded" width={20} height={20} />
                      <Stack spacing={0.25} sx={{ flex: 1 }}>
                        <Skeleton width="48%" height={16} />
                        <Skeleton width="72%" height={22} />
                      </Stack>
                    </Stack>
                  ) : (
                    <Stack
                      direction="row"
                      key={label}
                      spacing={1}
                      sx={{
                        minWidth: 0,
                        '@container (min-width: 680px)': {
                          '& + &': {
                            pl: 1.5,
                            borderInlineStart: '1px solid',
                            borderColor: 'divider',
                          },
                        },
                      }}
                    >
                      <Box
                        sx={{
                          p: 0.75,
                          borderRadius: 1,
                          color: 'text.secondary',
                          bgcolor: 'background.neutral',
                          flexShrink: 0,
                          alignSelf: 'flex-start',
                          display: 'flex',
                        }}
                      >
                        <Iconify aria-hidden icon={icon} width={18} />
                      </Box>
                      <DetailField
                        label={label}
                        value={value}
                        secondary={secondary}
                        labelAppearance="standard"
                      />
                    </Stack>
                  )
                )}
              </DetailGrid>
            </Box>
          </Stack>
        )}
      </FormSectionCard>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 400px), 1fr))',
          gap: 1.5,
          '& > *': { minWidth: 0 },
        }}
      >
        {student.recordsAccess === 'Full' &&
          student.status === 6 &&
          !student.maskedFields?.includes('Identity') &&
          hasGrantedPermission(permissions, studentPermissions.records.appAccess) && (
            <StudentProfileAppAccess
              key={student.studentId}
              studentId={student.studentId}
              canManage={hasGrantedPermission(
                permissions,
                studentPermissions.records.manageAppAccess
              )}
            />
          )}
        <EnrollmentMilestones student={student} />
      </Box>
      <FormSectionCard
        aria-label="Recent Changes"
        icon={GlobalIcons.history}
        title="Recent Changes"
        descriptionTooltip="The latest recorded changes. Open the History tab for the full change history."
        actionFullWidthOnMobile
        action={
          !canReadChanges || (!changesError && !changesLoading && !changes.length) ? (
            <Typography variant="body2" color="text.secondary">
              {!canReadChanges
                ? 'Record change history is not available with your current access.'
                : 'No record changes are available.'}
            </Typography>
          ) : canReadChanges && !changesError && changes.length > 0 ? (
            <Button
              size="small"
              color="inherit"
              component={RouterLink}
              href={historyHref}
              startIcon={<Iconify icon={GlobalIcons.history} />}
            >
              View full history
            </Button>
          ) : undefined
        }
      >
        {canReadChanges &&
          !changesError &&
          (changesLoading || changes.length > 0) &&
          (changesLoading ? (
            <Stack role="status" aria-label="Loading recent changes">
              <Skeleton height={32} />
              <Skeleton height={32} />
              <Skeleton height={32} />
            </Stack>
          ) : (
            <StudentProfileSummaryTable
              label="Recent Changes"
              columns={['Change', 'Status', 'Date & time']}
            >
              {changes.slice(0, 3).map((change) => {
                const section = change.isRollNumberChange
                  ? 'Roll number'
                  : change.isDivisionChange
                    ? 'Division'
                    : change.section === 'custom-details' || change.section === 'registration-form'
                      ? 'Student details'
                      : change.section === 'family'
                        ? 'Family details'
                        : change.section.replace(/-/g, ' ');
                const icon =
                  change.section === 'photo'
                    ? 'mdi:image-outline'
                    : change.section === 'family'
                      ? GlobalIcons.family
                      : GlobalIcons.edit;
                const statusColor =
                  change.status === 'Applied'
                    ? 'success'
                    : change.status === 'Pending' || change.status === 'Conflict'
                      ? 'warning'
                      : change.status === 'Rejected'
                        ? 'error'
                        : 'default';
                return (
                  <TableRow key={change.id}>
                    <TableCell component="th" scope="row" sx={{ width: '45%' }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Iconify
                          aria-hidden
                          icon={icon}
                          width={16}
                          sx={{ color: 'text.secondary', flexShrink: 0 }}
                        />
                        <Box
                          component="span"
                          sx={{
                            '&::first-letter': { textTransform: 'uppercase' },
                            display: 'block',
                          }}
                        >
                          {section} change
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Label color={statusColor}>{change.status}</Label>
                    </TableCell>
                    <TableCell sx={{ color: 'text.secondary' }}>
                      {fDateTime(
                        change.appliedAt ?? change.creationTime,
                        formatStr.split.dateTime
                      ) ?? '—'}
                    </TableCell>
                  </TableRow>
                );
              })}
            </StudentProfileSummaryTable>
          ))}
      </FormSectionCard>
    </Stack>
  );
}
