import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import React, { useCallback } from 'react';
import { getSession } from 'next-auth/react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { alpha, useTheme } from '@mui/material/styles';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Box, Chip, Stack, Button, Divider, Typography } from '@mui/material';
import { HrNotice, HrLoadingNotice } from 'src/screens/hr/components/hr-notice';
import { useGetLeaveRequestByIdQuery, useGetMyLeaveRequestByIdQuery } from 'src/redux/hr/leaveApi';
import { resolveLeaveRequestDetailLabels } from 'src/screens/hr/leave-request/leave-calender.utils';
import { useAcademicOrganizationOptions } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';
import {
  getLeaveStatusColor,
  getLeaveStatusLabel,
} from 'src/screens/hr/leave-request/leave-status.utils';
import {
  getLeaveAttachmentLabel,
  getLeaveRequestSessionLabel,
  buildLeaveAttachmentDownloadUrl,
  formatLeaveCalendarDateForDisplay,
} from 'src/screens/hr/leave-request/leave-request.utils';

import { formatLeaveDays } from './leave-early-return-form';

import type { LeaveSelection } from './leave-request-row';

type LeaveRequestFormProps = {
  editData?: LeaveSelection | null;
  mode?: 'hr' | 'self';
  hrDetailHook?: typeof useGetLeaveRequestByIdQuery;
  selfDetailHook?: typeof useGetMyLeaveRequestByIdQuery;
};

export const LeaveRequestForm = ({
  editData,
  mode = 'hr',
  hrDetailHook = useGetLeaveRequestByIdQuery,
  selfDetailHook = useGetMyLeaveRequestByIdQuery,
}: LeaveRequestFormProps) => {
  const isSelfMode = mode === 'self';
  const theme = useTheme();
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const { byId: organizationById } = useAcademicOrganizationOptions(currentYear?.id);
  const hrDetail = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: hrDetailHook,
    params: { id: editData?.id },
    options: { skip: !editData?.id || isSelfMode },
    popupConfig: { error: false },
  });
  const selfDetail = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: selfDetailHook,
    params: { id: editData?.id },
    options: { skip: !editData?.id || !isSelfMode },
    popupConfig: { error: false },
  });
  const {
    currentData: detail,
    error: detailError,
    isFetching,
    isLoading,
    refetch,
  } = isSelfMode ? selfDetail : hrDetail;
  const submittedByLabel = detail?.submittedByEmployeeCode
    ? `${detail?.submittedByName || '-'} (${detail.submittedByEmployeeCode})`
    : (detail?.submittedByName ?? '-');
  const organizationFromStore = organizationById.get(
    String(detail?.mediumStageId ?? editData?.mediumStageId ?? '')
  )?.name;
  const { academicYearLabel, organizationLabel } = resolveLeaveRequestDetailLabels({
    detail,
    editData,
    organizationName: organizationFromStore,
    currentYearName: currentYear?.name,
  });
  const attachmentLabel = getLeaveAttachmentLabel(detail);

  const handleOpenAttachment = useCallback(async () => {
    if (!detail?.id) {
      return;
    }

    try {
      const session = await getSession();
      const token = session && 'accessToken' in session ? session.accessToken : null;
      const response = await fetch(
        buildLeaveAttachmentDownloadUrl(detail.id, isSelfMode ? 'self' : 'hr'),
        {
          credentials: 'include',
          headers: {
            ...(typeof token === 'string' && token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      );

      if (!response.ok) {
        throw new Error('Attachment download failed');
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      window.open(objectUrl, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (error) {
      console.error(error);
      shikshaMitraToast.error({ message: 'Unable to open leave attachment.' });
    }
  }, [detail?.id, isSelfMode]);

  const employeeName =
    detail?.employeeName ||
    `${editData?.employee?.firstName || ''} ${editData?.employee?.lastName || ''}`.trim() ||
    '-';

  // eslint-disable-next-line react/no-unstable-nested-components
  const InfoRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <Box display="flex" justifyContent="space-between" alignItems="center">
      <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0, mr: 2 }}>
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={600} textAlign="right">
        {value}
      </Typography>
    </Box>
  );

  // eslint-disable-next-line react/no-unstable-nested-components
  const SectionHeader = ({ icon, label }: { icon: string; label: string }) => (
    <Stack direction="row" alignItems="center" spacing={0.75} mb={2}>
      <Iconify icon={icon} width={15} color="text.disabled" />
      <Typography
        variant="overline"
        sx={{ color: 'text.disabled', letterSpacing: 1.2, lineHeight: 1, fontSize: '0.68rem' }}
      >
        {label}
      </Typography>
    </Stack>
  );

  if (!editData?.id) {
    return <HrNotice sx={{ m: 2 }}>Select a leave request to view its details.</HrNotice>;
  }

  if (isLoading || (isFetching && !detail)) {
    return (
      <Box sx={{ p: 2 }}>
        <HrLoadingNotice>Loading leave request details</HrLoadingNotice>
      </Box>
    );
  }

  if (detailError || !detail) {
    const accessDenied = detailError?.status === 401 || detailError?.status === 403;
    const missingRequest = detailError?.status === 404;
    return (
      <HrNotice
        severity={accessDenied || missingRequest ? 'warning' : 'error'}
        sx={{ m: 2 }}
        action={
          !accessDenied &&
          !missingRequest && (
            <Button color="inherit" size="small" loading={isFetching} onClick={() => refetch()}>
              Retry
            </Button>
          )
        }
      >
        {accessDenied
          ? 'You do not have access to this leave request.'
          : missingRequest
            ? 'This leave request is no longer available.'
            : 'Unable to load leave request details.'}
      </HrNotice>
    );
  }

  return (
    <Scrollbar sx={{ maxHeight: 520 }}>
      <Box sx={{ px: 3, pt: 2.5, pb: 2 }}>
        <Box display="flex" justifyContent="space-between" alignItems="flex-start" gap={1}>
          <Box minWidth={0}>
            <Typography variant="h5" fontWeight={700} mb={0.5}>
              {employeeName}
            </Typography>
            <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap">
              <Typography variant="body2" color="text.secondary" fontWeight={500}>
                {detail?.employeeCode || '-'}
              </Typography>
              {submittedByLabel && (
                <>
                  <Box
                    sx={{
                      width: 3,
                      height: 3,
                      borderRadius: '50%',
                      bgcolor: 'text.disabled',
                      flexShrink: 0,
                    }}
                  />
                  <Typography variant="body2" color="text.secondary">
                    Submitted by {submittedByLabel}
                  </Typography>
                </>
              )}
            </Stack>
          </Box>
          <Label
            color={getLeaveStatusColor(detail?.status ?? editData?.status)}
            sx={{ flexShrink: 0, mt: 0.5 }}
          >
            <Box
              sx={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                bgcolor: 'currentColor',
                mr: 0.75,
                display: 'inline-block',
                opacity: 0.85,
              }}
            />
            {getLeaveStatusLabel(detail?.status ?? editData?.status)}
          </Label>
        </Box>
      </Box>

      <Divider />

      <Box sx={{ px: 3, py: 2.5 }}>
        <SectionHeader icon="mdi:account-outline" label="Staff Information" />
        <Stack spacing={1.5}>
          <InfoRow label="Academic year" value={academicYearLabel} />
          <InfoRow label="Organization" value={organizationLabel} />
          <InfoRow label="Staff code" value={detail?.employeeCode || '-'} />
          <InfoRow label="Submitted by" value={submittedByLabel} />
          <InfoRow
            label="Applied date"
            value={formatLeaveCalendarDateForDisplay(detail?.appliedDate)}
          />
        </Stack>
      </Box>

      <Divider />

      <Box sx={{ px: 3, py: 2.5 }}>
        <SectionHeader icon="mdi:calendar-outline" label="Leave Details" />
        <Stack spacing={1.5}>
          <InfoRow label="Paid type" value={detail?.paidType || editData?.paidType || '-'} />
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0, mr: 2 }}>
              Duration
            </Typography>
            <Stack direction="row" alignItems="center" spacing={0.75}>
              <Typography variant="body2" fontWeight={600}>
                {formatLeaveCalendarDateForDisplay(
                  detail?.startDate || editData?.viewStartDate,
                  'DD MMM YYYY'
                )}
              </Typography>
              {!detail?.halfDay && (
                <>
                  <Iconify icon="mdi:arrow-right" width={14} color="text.disabled" />
                  <Typography variant="body2" fontWeight={600}>
                    {formatLeaveCalendarDateForDisplay(
                      detail?.endDate || editData?.viewEndDate,
                      'DD MMM YYYY'
                    )}
                  </Typography>
                </>
              )}
              {detail?.totalDays != null && (
                <Chip
                  label={`${detail.totalDays} ${detail.totalDays === 1 ? 'day' : 'days'}`}
                  size="small"
                  sx={{ height: 22, fontSize: '0.68rem', fontWeight: 700 }}
                />
              )}
            </Stack>
          </Box>
          <InfoRow
            label="Session"
            value={
              detail?.shiftHalf === 'first'
                ? 'First half'
                : detail?.shiftHalf === 'second'
                  ? 'Second half'
                  : getLeaveRequestSessionLabel(detail?.halfDay, detail?.halfDaySession)
            }
          />
          {detail?.approvedLeaveStart && detail?.approvedLeaveEnd && (
            <InfoRow
              label="Approved leave hours"
              value={`${detail.approvedLeaveStart} to ${detail.approvedLeaveEnd} (${detail.approvedSchoolTimeZoneId})`}
            />
          )}
          {detail?.approvedExpectedWorkStart && detail?.approvedExpectedWorkEnd && (
            <InfoRow
              label="Expected work hours"
              value={`${detail.approvedExpectedWorkStart} to ${detail.approvedExpectedWorkEnd}`}
            />
          )}
        </Stack>
      </Box>

      {detail.earlyReturn && (
        <>
          <Divider />
          <Box sx={{ px: 3, py: 2.5 }}>
            <SectionHeader icon="mdi:calendar-arrow-left" label="Leave Ended Early" />
            <Stack spacing={1.5}>
              <InfoRow
                label="Returned on"
                value={formatLeaveCalendarDateForDisplay(detail.earlyReturn.returnDate)}
              />
              <InfoRow
                label="Original end date"
                value={formatLeaveCalendarDateForDisplay(detail.earlyReturn.previousEndDate)}
              />
              <InfoRow
                label="Returned to balance"
                value={formatLeaveDays(detail.earlyReturn.restoredUnits)}
              />
              {detail.earlyReturn.creditStatus !== 'NotRequired' && (
                <InfoRow
                  label="Locked month credit"
                  value={`${formatLeaveDays(detail.earlyReturn.creditUnits)} (${detail.earlyReturn.creditStatus.toLowerCase()})`}
                />
              )}
              <InfoRow label="Reason" value={detail.earlyReturn.reason} />
            </Stack>
          </Box>
        </>
      )}

      {detail.description && (
        <>
          <Divider />
          <Box sx={{ px: 3, py: 2.5 }}>
            <SectionHeader icon="mdi:format-list-text" label="Reason" />
            <Box
              sx={{
                p: 2,
                borderRadius: 1.5,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.neutral',
              }}
            >
              <Typography variant="body2" lineHeight={1.85}>
                {detail.description}
              </Typography>
            </Box>
          </Box>
        </>
      )}

      {detail?.remarks && (
        <>
          <Divider />
          <Box sx={{ px: 3, py: 2.5 }}>
            <SectionHeader icon="mdi:comment-text-outline" label="Remarks" />
            <Typography variant="body2" color="text.secondary" lineHeight={1.75}>
              {detail.remarks}
            </Typography>
          </Box>
        </>
      )}

      {detail?.attachmentUrl && (
        <>
          <Divider />
          <Box sx={{ px: 3, py: 2.5 }}>
            <SectionHeader icon="mdi:paperclip" label="Attachment" />
            <Box
              component="button"
              onClick={handleOpenAttachment}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                px: 2,
                py: 0.875,
                borderRadius: 5,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.neutral',
                cursor: 'pointer',
                transition: 'border-color 0.15s, background-color 0.15s',
                '&:hover': {
                  bgcolor: alpha(theme.palette.primary.main, 0.06),
                  borderColor: 'primary.main',
                },
              }}
            >
              <Iconify icon="mdi:file-document-outline" width={14} color="primary.main" />
              <Typography variant="body2" fontWeight={500} color="text.primary">
                {attachmentLabel}
              </Typography>
              <Iconify icon="mdi:arrow-right" width={14} color="text.disabled" />
            </Box>
          </Box>
        </>
      )}
    </Scrollbar>
  );
};
