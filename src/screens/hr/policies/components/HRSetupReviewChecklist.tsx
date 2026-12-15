'use client';

import type { Dayjs } from 'dayjs';
import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { HrSetupReviewArgs, HrSetupReviewSection } from 'src/redux/hr/hr-setup-review-api';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { useId, useRef, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { fDateTime } from 'src/utils/format-time';
import { hrPermissions } from 'src/constants/hr-menus';
import CustomAccordion from 'src/components/custom-accordian';
import { hasNavigationPermission } from 'src/utils/permissions';
import { toDateOnly, parseDateOnly } from 'src/utils/date-only';
import { hrLeavePolicyPermissions } from 'src/constants/hr-policy-permissions';
import {
  useGetHrSetupReviewQuery,
  useRecordHrSetupReviewMutation,
} from 'src/redux/hr/hr-setup-review-api';
import {
  Box,
  Alert,
  Paper,
  Stack,
  Button,
  Skeleton,
  Typography,
  LinearProgress,
  AccordionSummary,
} from '@mui/material';

const sections = [
  { id: 'calendar', label: 'Work Calendars', navigation: hrPermissions.policies.calendars },
  { id: 'attendance', label: 'Attendance Policies', navigation: hrPermissions.policies.attendance },
  { id: 'payroll', label: 'Payroll Policies', navigation: hrPermissions.policies.payroll },
  { id: 'leave', label: 'Leave Policies', navigation: hrPermissions.policies.leavePolicies },
  {
    id: 'sample',
    label: 'Staff policy check',
    navigation: hrPermissions.policies.assignments,
  },
] as const;

const reviewLabels = {
  record_not_present: { text: 'Not reviewed', color: 'default' },
  stale: { text: 'Review outdated', color: 'warning' },
  reviewed: { text: 'Reviewed', color: 'success' },
} as const;
const configurationIssues = {
  missing: { text: 'Defaults missing', color: 'warning' },
  invalid: { text: 'Needs attention', color: 'warning' },
  no_staff: { text: 'No staff to check', color: 'default' },
  deferred: { text: 'Check deferred', color: 'default' },
} as const;
const validConfigurationLabels: Record<HrSetupReviewSection, string> = {
  calendar: 'Active calendars available',
  attendance: 'Defaults available',
  payroll: 'Defaults available',
  leave: 'Defaults available',
  sample: 'Sample resolved',
};

type SampleRequest = Pick<HrSetupReviewArgs, 'employeeId' | 'date' | 'newSample'>;

function ReviewSection({
  academicYearId,
  section,
  yearStart,
  yearEnd,
}: {
  academicYearId: string;
  section: (typeof sections)[number];
  yearStart?: string;
  yearEnd?: string;
}) {
  const [sampleRequest, setSampleRequest] = useState<SampleRequest>({ newSample: undefined });
  const [sampleDate, setSampleDate] = useState<Dayjs | null>();
  const {
    currentData: data,
    isFetching,
    isError,
    refetch,
  } = useGetHrSetupReviewQuery(
    { academicYearId, section: section.id, ...sampleRequest },
    { refetchOnMountOrArgChange: true }
  );
  const [record, { isLoading: saving }] = useRecordHrSetupReviewMutation();
  const [saveError, setSaveError] = useState(false);
  const [saved, setSaved] = useState(false);
  const recording = useRef(false);
  const detailBody = useRef<HTMLDivElement>(null);
  const isSample = section.id === 'sample';
  const status = data
    ? data.configurationState === 'valid'
      ? reviewLabels[data.reviewState]
      : configurationIssues[data.configurationState]
    : undefined;
  const minDate = parseDateOnly(yearStart);
  const maxDate = parseDateOnly(yearEnd);
  const checkedDate = toDateOnly(data?.date ?? sampleRequest.date);
  const sampleEmployeeId = data?.employeeId ?? sampleRequest.employeeId;
  const selectedDate = toDateOnly(sampleDate);
  const dateChanged = sampleDate !== undefined && selectedDate !== checkedDate;
  const dateError =
    sampleDate !== undefined &&
    (!selectedDate ||
      Boolean(sampleDate?.isBefore(minDate, 'day')) ||
      Boolean(sampleDate?.isAfter(maxDate, 'day')));
  const runSample = (request: SampleRequest) => {
    setSampleDate(undefined);
    setSaved(false);
    setSaveError(false);
    setSampleRequest(request);
  };
  const acknowledge = async () => {
    if (!data || saving || isFetching || dateChanged || dateError || recording.current) return;
    recording.current = true;
    setSaveError(false);
    setSaved(false);
    try {
      await record({
        academicYearId,
        section: section.id,
        fingerprint: data.fingerprint,
        concurrencyStamp: data.concurrencyStamp,
        employeeId: data.employeeId,
        date: data.date,
      }).unwrap();
      const body = detailBody.current;
      if (!body) return;
      setSaved(true);
      if (body.contains(document.activeElement)) body.focus();
    } catch {
      if (!detailBody.current) return;
      setSaveError(true);
      // Never retry a rejected acknowledgement automatically with a new fingerprint.
      refetch();
    } finally {
      recording.current = false;
    }
  };
  const loading = (
    <Box component="span" role="status" aria-label={`Loading ${section.label}`}>
      <Skeleton variant="rounded" width={80} height={20} />
    </Box>
  );
  const content = (
    <Stack
      ref={detailBody}
      tabIndex={-1}
      spacing={1.25}
      aria-busy={isFetching || saving}
      sx={{ minWidth: 0, '& .MuiButton-root': { minHeight: 44 } }}
    >
      {isSample && sampleEmployeeId && minDate && maxDate ? (
        <Stack direction="row" alignItems="flex-start" spacing={1} useFlexGap flexWrap="wrap">
          <DatePicker
            label="Sample date"
            value={sampleDate === undefined ? parseDateOnly(checkedDate) : sampleDate}
            minDate={minDate}
            maxDate={maxDate}
            disabled={saving || isFetching}
            format="DD/MM/YYYY"
            onChange={setSampleDate}
            slotProps={{
              textField: {
                size: 'small',
                error: dateError,
                helperText: dateError ? 'Enter a valid date within this academic year.' : undefined,
              },
            }}
          />
          <Button
            size="small"
            variant="outlined"
            disabled={!dateChanged || dateError || saving || isFetching}
            onClick={() => runSample({ employeeId: sampleEmployeeId, date: selectedDate })}
          >
            Check date
          </Button>
        </Stack>
      ) : null}
      {isFetching && data && <LinearProgress aria-label={`Refreshing ${section.label}`} />}
      {isError ? (
        <Alert
          severity="error"
          action={
            <Button
              size="small"
              color="inherit"
              onClick={() => {
                refetch();
              }}
            >
              Retry
            </Button>
          }
        >
          {isSample ? 'Unable to load the staff policy check.' : 'Unable to load this review.'}
        </Alert>
      ) : !data ? (
        isSample ? (
          loading
        ) : null
      ) : (
        <>
          {data.configurationState === 'valid' && (
            <Typography variant="body2" color="text.primary" fontWeight="fontWeightSemiBold">
              {validConfigurationLabels[section.id]}
            </Typography>
          )}
          {(isSample || data.configurationState !== 'valid') && (
            <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">
              {isSample && data.configurationState !== 'valid' && status && (
                <Label color={status.color}>{status.text}</Label>
              )}
              <Label color={reviewLabels[data.reviewState].color}>
                {reviewLabels[data.reviewState].text}
              </Label>
            </Stack>
          )}
          {data.details.length > 0 && (
            <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 2.25 }}>
              {data.details.map((detail, index) => (
                <Typography
                  component="li"
                  key={`${index}-${detail}`}
                  variant="body2"
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  {detail}
                </Typography>
              ))}
            </Stack>
          )}
          {data.notices.map((notice) => (
            <Alert
              key={notice}
              severity={
                data.configurationState === 'no_staff' || data.configurationState === 'deferred'
                  ? 'info'
                  : 'warning'
              }
              variant="outlined"
              sx={{ py: 0 }}
            >
              {notice}
            </Alert>
          ))}
          {data.reviewedAt && data.reviewedBy && (
            <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              Reviewed {fDateTime(data.reviewedAt)} by {data.reviewedByName || 'School account'}
            </Typography>
          )}
          <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">
            {data.canReview && data.reviewState !== 'reviewed' ? (
              <Button
                size="small"
                variant="soft"
                color="primary"
                aria-label={
                  isSample
                    ? 'Record check for staff policies'
                    : `Record review for ${section.label}`
                }
                loading={saving}
                disabled={saving || isFetching || dateChanged || dateError}
                onClick={acknowledge}
              >
                {isSample ? 'Record check' : 'Record review'}
              </Button>
            ) : null}
            {isSample && (!sampleEmployeeId || !minDate || !maxDate) ? (
              <Button
                size="small"
                disabled={saving || isFetching}
                onClick={() => {
                  if (sampleRequest.newSample) refetch();
                  else runSample({ newSample: true });
                }}
              >
                Run sample again
              </Button>
            ) : null}
            <Button
              size="small"
              disabled={isFetching || saving}
              onClick={() => {
                setSaved(false);
                refetch();
              }}
            >
              Refresh
            </Button>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Starter setup {data.tenantStarterEnabled ? 'on' : 'off'} ·{' '}
            {data.starterInitialized ? 'Year setup recorded' : 'Year setup unrecorded'}
          </Typography>
        </>
      )}
      {saveError ? (
        <Alert severity="error" variant="outlined">
          Review was not recorded. Check the refreshed settings before trying again.
        </Alert>
      ) : null}
      {saved && !saveError && !dateChanged && !dateError ? (
        <Typography role="status" variant="body2" color="success.main">
          {isSample ? 'Check recorded.' : 'Review recorded.'}
        </Typography>
      ) : null}
    </Stack>
  );

  if (isSample) return content;

  return (
    <ReviewDisclosure
      title={section.label}
      status={
        isError ? (
          <Label color="error">Unavailable</Label>
        ) : status ? (
          <Label color={status.color}>{status.text}</Label>
        ) : (
          loading
        )
      }
    >
      {content}
    </ReviewDisclosure>
  );
}

function ReviewDisclosure({
  title,
  icon,
  description,
  status,
  children,
}: {
  title: string;
  icon?: string;
  description?: string;
  status?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const [opened, setOpened] = useState(false);

  return (
    <CustomAccordion
      title={title}
      onChange={() => setOpened(true)}
      summary={
        <AccordionSummary
          id={`${id}-summary`}
          aria-labelledby={`${id}-title`}
          aria-describedby={description || status ? `${id}-description` : undefined}
          aria-controls={`${id}-content`}
          expandIcon={<Iconify icon="mdi:chevron-down" width={18} aria-hidden />}
          sx={{
            minHeight: icon ? 80 : 48,
            px: icon ? 2 : 1,
            gap: 1,
            '&.Mui-expanded': { minHeight: icon ? 80 : 48 },
            '& .MuiAccordionSummary-content': {
              minWidth: 0,
              alignItems: 'center',
              gap: icon ? 1.25 : 0.75,
              my: 1,
            },
            '& .MuiAccordionSummary-content.Mui-expanded': { my: 1 },
            '&:hover': { bgcolor: 'action.hover' },
            '&.Mui-focusVisible': { outlineOffset: -3 },
          }}
        >
          {icon && (
            <Box
              component="span"
              sx={{
                display: 'grid',
                placeItems: 'center',
                width: 36,
                height: 36,
                flexShrink: 0,
                bgcolor: 'action.hover',
                borderRadius: 1,
                color: 'text.secondary',
              }}
            >
              <Iconify icon={icon} width={20} aria-hidden />
            </Box>
          )}
          <Box component="span" sx={{ display: 'grid', flex: 1, minWidth: 0 }}>
            <Typography
              id={`${id}-title`}
              component="span"
              variant={icon ? 'subtitle1' : 'subtitle2'}
              color="text.primary"
            >
              {title}
            </Typography>
            {description && (
              <Typography
                id={`${id}-description`}
                component="span"
                variant="body2"
                color="text.secondary"
              >
                {description}
              </Typography>
            )}
          </Box>
          {status && (
            <Box component="span" id={`${id}-description`}>
              {status}
            </Box>
          )}
        </AccordionSummary>
      }
      content={opened ? <Box sx={{ px: icon ? 1 : 0, pb: 0.5 }}>{children}</Box> : null}
    />
  );
}

export function HRSetupReviewChecklist({
  academicYearId,
  yearStart,
  yearEnd,
}: {
  academicYearId?: string;
  yearStart?: string;
  yearEnd?: string;
}) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  if (!academicYearId) return null;

  const visible = sections.filter(({ id, navigation }) =>
    hasNavigationPermission(
      permissions,
      navigation,
      id === 'sample'
        ? [hrPermissions.policyActions.view, hrLeavePolicyPermissions.view]
        : [id === 'leave' ? hrLeavePolicyPermissions.view : hrPermissions.policyActions.view]
    )
  );
  const schoolSections = visible.filter(({ id }) => id !== 'sample');
  const sampleSection = visible.find(({ id }) => id === 'sample');
  if (!visible.length) return null;

  return (
    <Stack
      key={academicYearId}
      component="section"
      aria-labelledby="policy-checks-heading"
      spacing={1.25}
    >
      <Typography id="policy-checks-heading" component="h2" variant="h6" sx={{ px: 1 }}>
        Policy Checks
      </Typography>
      {schoolSections.length > 0 && (
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <ReviewDisclosure
            title="Review School Policies"
            icon="mdi:clipboard-check-outline"
            description="Check defaults and optionally record your review."
          >
            {schoolSections.map((section) => (
              <Box key={section.id} sx={{ borderTop: 1, borderColor: 'divider' }}>
                <ReviewSection academicYearId={academicYearId} section={section} />
              </Box>
            ))}
          </ReviewDisclosure>
        </Paper>
      )}
      {sampleSection && (
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <ReviewDisclosure
            title="Staff Policy Check"
            icon="mdi:account-search-outline"
            description="See which policies apply to one staff member on a date."
          >
            <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
              <ReviewSection
                academicYearId={academicYearId}
                section={sampleSection}
                yearStart={yearStart}
                yearEnd={yearEnd}
              />
            </Box>
          </ReviewDisclosure>
        </Paper>
      )}
    </Stack>
  );
}
