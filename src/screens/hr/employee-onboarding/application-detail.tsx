import type { EmployeeApplication } from 'src/redux/hr/employeeOnboardingApi';

import { varAlpha } from 'src/theme/styles';
import { useState, useEffect } from 'react';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { shikshaMitraToast } from 'src/components/toast';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import {
  Box,
  Card,
  Grid,
  Alert,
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

import { getOnboardingErrorMessage } from './error-message';
import { formatDate, StatusChip } from './application-display';
import { DetailSection, SubmittedApplication } from './submitted-application';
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

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export function EmployeeOnboardingDetailView({
  application,
  onRetry,
  mayEdit,
  mayManageLinks,
  mayDelete,
  mayFinalize,
  onBack,
  onFinalize,
  onCopyInviteLink,
  onRegenerateLink,
  onDelete,
  regenerateLoading,
  deleteLoading,
}: {
  application?: EmployeeApplication;
  onRetry?: () => void;
  mayEdit: boolean;
  mayManageLinks: boolean;
  mayDelete: boolean;
  mayFinalize: boolean;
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
        {onRetry ? (
          <Alert
            severity="error"
            action={
              <Button size="small" onClick={onRetry}>
                Retry
              </Button>
            }
          >
            Unable to load this application. Retry or return to Staff Onboarding.
          </Alert>
        ) : (
          <Card sx={{ p: 2 }}>
            <Typography role="status" variant="body2" color="text.secondary">
              Loading application details...
            </Typography>
          </Card>
        )}
      </Box>
    );
  }

  const normalizedStatus = normalizeEmployeeApplicationStatus(application.status);
  const canUpdateStatus = mayEdit && !isEmployeeApplicationTerminal(normalizedStatus);
  const canRegenerateLink =
    canRegenerateEmployeeApplicationLink(normalizedStatus) && !application.submittedAt;
  const canCopyLink = canCopyEmployeeApplicationLink(normalizedStatus);
  const canDelete = normalizedStatus !== EmployeeApplicationStatus.Finalized;
  const hasStatusChanged = status !== normalizedStatus;
  const submittedPersonal = application.personalInfo;
  const candidateName =
    application.fullName ||
    [submittedPersonal?.firstName, submittedPersonal?.middleName, submittedPersonal?.lastName]
      .filter(Boolean)
      .join(' ') ||
    'Candidate';
  const candidateEmail = submittedPersonal?.email || application.email;
  const candidateMobile = submittedPersonal?.mobileNo || application.mobileNo;

  const handleStatusUpdate = async (nextStatus = status) => {
    if (!canUpdateStatus || statusLoading) return;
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
            {mayFinalize && (
              <Button
                size="small"
                variant="contained"
                color="success"
                onClick={() => onFinalize(application)}
                disabled={!canFinalizeEmployeeApplication(application.status)}
                startIcon={<Iconify icon="mdi:account-check-outline" />}
                data-testid="employee-onboarding-detail-finalize"
              >
                Finalize
              </Button>
            )}
            {mayDelete && (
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
            )}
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
            <SubmittedApplication application={application} />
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

              {mayEdit && (
                <DetailSection title="Status action">
                  <Stack spacing={2}>
                    <FormControl size="small" fullWidth>
                      <InputLabel id="application-status-label">Status</InputLabel>
                      <Select
                        labelId="application-status-label"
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
                      disabled={!canUpdateStatus || statusLoading}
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
              )}
            </Stack>
          </Grid>
        </Grid>
      </Scrollbar>
    </Box>
  );
}
