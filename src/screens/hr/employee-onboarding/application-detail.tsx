import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { EmployeeApplication } from 'src/redux/hr/employeeOnboardingApi';

import { useSelector } from 'react-redux';
import { varAlpha } from 'src/theme/styles';
import { useState, useEffect } from 'react';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { hrPermissions } from 'src/constants/hr-menus';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import {
  Box,
  Card,
  Grid,
  Paper,
  Stack,
  Button,
  Select,
  MenuItem,
  TextField,
  Typography,
  InputLabel,
  FormControl,
} from '@mui/material';
import {
  useLazyGetEmployeeApplicationPhotoQuery,
  useLazyGetEmployeeApplicationResumeQuery,
  useUpdateEmployeeApplicationStatusMutation,
} from 'src/redux/hr/employeeOnboardingApi';

import { workAssignmentText } from './work-assignment';
import { getOnboardingErrorMessage } from './error-message';
import { formatDate, StatusChip } from './application-display';
import {
  getValidNextStatuses,
  EmployeeApplicationStatus,
  isEmployeeApplicationTerminal,
  canFinalizeEmployeeApplication,
  canCopyEmployeeApplicationLink,
  getEmployeeApplicationStatusLabel,
  normalizeEmployeeApplicationStatus,
  canRegenerateEmployeeApplicationLink,
} from './status';

const formatBoolean = (value?: boolean | null) => {
  if (value === true) return 'Yes';
  if (value === false) return 'No';
  return '-';
};

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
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

function DetailSection({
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

export function EmployeeOnboardingDetailView({
  application,
  onBack,
  onFinalize,
  onCopyInviteLink,
  onRegenerateLink,
  onDelete,
  regenerateLoading,
  deleteLoading,
}: {
  application?: EmployeeApplication;
  onBack: () => void;
  onFinalize: (application: EmployeeApplication) => void;
  onCopyInviteLink: (application: EmployeeApplication) => Promise<void>;
  onRegenerateLink: (application: EmployeeApplication) => Promise<void>;
  onDelete: (application: EmployeeApplication, onDeleted?: () => void) => void;
  regenerateLoading: boolean;
  deleteLoading: boolean;
}) {
  const [status, setStatus] = useState<EmployeeApplicationStatus>(
    EmployeeApplicationStatus.Screening
  );
  const [reason, setReason] = useState('');
  const [updateStatus, { isLoading: statusLoading }] = useUpdateEmployeeApplicationStatusMutation();
  const [downloadResume] = useLazyGetEmployeeApplicationResumeQuery();
  const [downloadPhoto] = useLazyGetEmployeeApplicationPhotoQuery();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const mayManageLinks =
    hasGrantedPermission(permissions, `${hrPermissions.employee.onboarding}.View`) &&
    hasGrantedPermission(permissions, `${hrPermissions.employee.onboarding}.Edit`);
  const mayFinalize = hasGrantedPermission(
    permissions,
    `${hrPermissions.employee.onboarding}.Finalize`
  );
  useEffect(() => {
    if (application) {
      setStatus(normalizeEmployeeApplicationStatus(application.status));
      setReason('');
    }
  }, [application]);

  if (!application) {
    return (
      <Box
        data-testid="employee-onboarding-detail-view"
        sx={{ height: '100%', minWidth: 0, overflowX: 'hidden' }}
      >
        <CustomBreadcrumbs
          heading="Staff Onboarding"
          description="Review candidate information and complete staff enrollment."
          links={[{ name: 'Staff Onboarding', onClick: onBack }, { name: 'Application details' }]}
          isBack
          onBack={onBack}
        />
        <Card sx={{ p: 2 }}>
          <Typography variant="body2" color="text.secondary">
            Loading application details...
          </Typography>
        </Card>
      </Box>
    );
  }

  const normalizedStatus = normalizeEmployeeApplicationStatus(application.status);
  const canUpdateStatus = !isEmployeeApplicationTerminal(normalizedStatus);
  const canRegenerateLink =
    canRegenerateEmployeeApplicationLink(normalizedStatus) && !application.submittedAt;
  const canCopyLink = canCopyEmployeeApplicationLink(normalizedStatus);
  const canDelete = normalizedStatus !== EmployeeApplicationStatus.Finalized;
  const hasStatusChanged = status !== normalizedStatus;
  const submittedPersonal = application.personalInfo;
  const { familyInfo } = application;
  const { additionalInfo } = application;
  const candidateName =
    application.fullName ||
    [submittedPersonal?.firstName, submittedPersonal?.middleName, submittedPersonal?.lastName]
      .filter(Boolean)
      .join(' ') ||
    'Candidate';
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

  const handleStatusUpdate = async (nextStatus = status) => {
    const isForwardOrTerminal =
      nextStatus === EmployeeApplicationStatus.Rejected ||
      nextStatus === EmployeeApplicationStatus.Withdrawn ||
      nextStatus >= normalizedStatus;

    if (!isForwardOrTerminal) {
      shikshaMitraToast.error({ message: 'Cannot move to a previous workflow status' });
      return;
    }

    try {
      await updateStatus({ id: application.id, body: { status: nextStatus, reason } }).unwrap();
      shikshaMitraToast.success({ message: 'Status updated' });
    } catch (error) {
      shikshaMitraToast.error({
        message: getOnboardingErrorMessage(error, 'Could not update status'),
      });
    }
  };

  const handleDownload = async (kind: 'resume' | 'photo') => {
    try {
      const response =
        kind === 'resume'
          ? await downloadResume(application.id).unwrap()
          : await downloadPhoto(application.id).unwrap();
      downloadBlob(
        response,
        kind === 'resume'
          ? application.resumeFileName || `${application.applicationNumber}-resume`
          : application.photoFileName || `${application.applicationNumber}-photo`
      );
    } catch {
      shikshaMitraToast.error({ message: `Could not download ${kind}` });
    }
  };

  return (
    <Box
      data-testid="employee-onboarding-detail-view"
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        maxWidth: '1440px',
        mx: 'auto',
        width: '100%',
        overflow: 'hidden',
      }}
    >
      <CustomBreadcrumbs
        heading={`${candidateName} Application`}
        links={[
          { name: 'Staff Onboarding', onClick: onBack },
          { name: `${candidateName} Application` },
        ]}
        description={application.applicationNumber || 'Candidate onboarding application details.'}
        isBack
        onBack={onBack}
        action={
          <Stack direction="row" spacing={1} flexWrap="wrap" justifyContent="flex-end">
            {mayManageLinks && application.publicPath && (
              <Button
                size="small"
                variant="outlined"
                disabled={!canCopyLink}
                onClick={() => onCopyInviteLink(application)}
                startIcon={<Iconify icon="mdi:content-copy" />}
                data-testid="employee-onboarding-copy-link"
              >
                Copy link
              </Button>
            )}
            {mayManageLinks && (
              <Button
                size="small"
                variant="outlined"
                onClick={() => onRegenerateLink(application)}
                disabled={regenerateLoading || !canRegenerateLink}
                startIcon={<Iconify icon="mdi:link-variant-plus" />}
                data-testid="employee-onboarding-regenerate-link"
              >
                Regenerate
              </Button>
            )}
            <Button
              size="small"
              variant="contained"
              color="success"
              onClick={() => onFinalize(application)}
              disabled={!mayFinalize || !canFinalizeEmployeeApplication(application.status)}
              startIcon={<Iconify icon="mdi:account-check-outline" />}
              data-testid="employee-onboarding-detail-finalize"
            >
              Finalize
            </Button>
            <Button
              size="small"
              variant="text"
              color="error"
              onClick={() => onDelete(application, onBack)}
              disabled={deleteLoading || !canDelete}
              startIcon={<Iconify icon="mdi:delete-outline" />}
            >
              Delete
            </Button>
          </Stack>
        }
      />

      <Scrollbar
        sx={{
          flex: '1 1 0',
          minHeight: 0,
          '& .simplebar-content': {
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
            p: 1,
            minWidth: 0,
            overflowX: 'hidden',
          },
          '& .simplebar-track.simplebar-vertical': {
            width: 8,
            bgcolor: (theme) => varAlpha(theme.vars.palette.text.disabledChannel, 0.08),
          },
          '& .simplebar-track.simplebar-vertical .simplebar-scrollbar:before': {
            left: 1,
            right: 1,
            opacity: 1,
            bgcolor: (theme) => varAlpha(theme.vars.palette.text.disabledChannel, 0.4),
          },
          '& .simplebar-track.simplebar-vertical .simplebar-scrollbar:hover:before': {
            bgcolor: (theme) => varAlpha(theme.vars.palette.text.disabledChannel, 0.6),
          },
        }}
      >
        <Paper sx={{ p: { xs: 2, md: 2 }, borderRadius: 2 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={2}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
          >
            <Stack spacing={0.5}>
              <Typography variant="h5" fontWeight={700}>
                {candidateName}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {[candidateEmail, candidateMobile].filter(Boolean).join(' / ') || '-'}
              </Typography>
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <StatusChip status={application.status} />
              <Typography variant="caption" color="text.secondary">
                Expires {formatDate(application.tokenExpiresAt)}
              </Typography>
            </Stack>
          </Stack>
        </Paper>

        <Grid container spacing={1}>
          <Grid size={{ xs: 12, lg: 8 }}>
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
                      <DetailField
                        label="Link expires"
                        value={formatDate(application.tokenExpiresAt)}
                      />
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
                        value={formatDate(
                          submittedPersonal?.dateOfBirth || application.dateOfBirth
                        )}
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
                      <DetailField
                        label="Father mobile"
                        value={familyInfo?.fatherDetails?.mobileNo}
                      />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <DetailField label="Mother name" value={familyInfo?.motherDetails?.name} />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <DetailField
                        label="Mother mobile"
                        value={familyInfo?.motherDetails?.mobileNo}
                      />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <DetailField label="Spouse name" value={familyInfo?.spouseDetails?.name} />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <DetailField
                        label="Spouse mobile"
                        value={familyInfo?.spouseDetails?.mobileNo}
                      />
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
                <DetailSection
                  title="Work experience"
                  testId="employee-onboarding-work-experience-list"
                >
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
                                {[experience.department, experience.city]
                                  .filter(Boolean)
                                  .join(' - ') || '-'}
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
          </Grid>

          <Grid size={{ xs: 12, lg: 4 }}>
            <Stack spacing={1} sx={{ position: { lg: 'sticky' }, top: { lg: 8 } }}>
              <DetailSection title="Documents">
                <Stack direction="column" spacing={1.5}>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={!application.hasResume}
                    onClick={() => handleDownload('resume')}
                    startIcon={<Iconify icon="mdi:file-document-outline" />}
                    endIcon={application.hasResume ? <Iconify icon="mdi:download" /> : undefined}
                    fullWidth
                    sx={{
                      justifyContent: 'flex-start',
                      color: 'text.secondary',
                      borderColor: 'divider',
                    }}
                  >
                    Applicant Resume
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={!application.hasPhoto}
                    onClick={() => handleDownload('photo')}
                    startIcon={<Iconify icon="mdi:image-outline" />}
                    endIcon={application.hasPhoto ? <Iconify icon="mdi:download" /> : undefined}
                    fullWidth
                    sx={{
                      justifyContent: 'flex-start',
                      color: 'text.secondary',
                      borderColor: 'divider',
                    }}
                  >
                    Applicant Photo
                  </Button>
                </Stack>
              </DetailSection>

              <DetailSection title="Status action">
                <Stack spacing={2}>
                  <FormControl size="small" fullWidth>
                    <InputLabel>Status</InputLabel>
                    <Select
                      label="Status"
                      value={status}
                      disabled={!canUpdateStatus || statusLoading}
                      onChange={(event) =>
                        setStatus(Number(event.target.value) as EmployeeApplicationStatus)
                      }
                    >
                      {getValidNextStatuses(normalizedStatus).map((item) => (
                        <MenuItem key={item} value={item}>
                          {getEmployeeApplicationStatusLabel(item)}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  <TextField
                    size="small"
                    label="Reason"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    multiline
                    minRows={3}
                  />
                  <Stack direction="row" spacing={1} flexWrap="wrap" pt={0.5}>
                    <Button
                      size="small"
                      variant="contained"
                      onClick={() => handleStatusUpdate()}
                      disabled={statusLoading || !canUpdateStatus || !hasStatusChanged}
                      sx={{ flex: 1 }}
                      startIcon={<Iconify icon="mdi:check-circle-outline" />}
                    >
                      Update
                    </Button>
                    <Button
                      size="small"
                      color="error"
                      variant="outlined"
                      onClick={() => handleStatusUpdate(EmployeeApplicationStatus.Rejected)}
                      disabled={statusLoading || !canUpdateStatus}
                      startIcon={<Iconify icon="mdi:close-circle-outline" />}
                    >
                      Reject
                    </Button>
                    <Button
                      size="small"
                      variant="text"
                      color="inherit"
                      onClick={() => handleStatusUpdate(EmployeeApplicationStatus.Withdrawn)}
                      disabled={statusLoading || !canUpdateStatus}
                      startIcon={<Iconify icon="mdi:minus-circle-outline" />}
                    >
                      Withdraw
                    </Button>
                  </Stack>
                </Stack>
              </DetailSection>
            </Stack>
          </Grid>
        </Grid>
      </Scrollbar>
    </Box>
  );
}
