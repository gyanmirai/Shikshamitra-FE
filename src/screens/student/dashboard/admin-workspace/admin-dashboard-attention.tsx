import type { GrantedPermission } from 'src/utils/permissions';
import type { StudentModuleDashboardLink } from 'src/redux/student/dashboard/student-module-dashboard-types';

import { Label } from 'src/components/label';
import { fNumber } from 'src/utils/format-number';
import { Scrollbar } from 'src/components/scrollbar';
import { Box, Skeleton, Typography } from '@mui/material';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';

import { ADMISSION_APPLICATION_PERMISSIONS } from '../../admissions/admission-application-permissions';
import {
  AdminDashboardPanel,
  DashboardActionLink,
  DashboardRetryButton,
  StudentDashboardMetricIcon,
} from './admin-dashboard-panel';

import type { StudentSectionQueries } from '../hooks/use-student-dashboard-sections';

type AttentionRow = {
  id: string;
  section: keyof StudentSectionQueries;
  link: string;
  actionPermission?: string;
  label: string;
  status?: string;
  color?: 'warning' | 'default';
  action: string;
  actionIcon?: string;
  icon: string;
};

const admissionDecisions = {
  id: 'admissionDecisions',
  section: 'admissions',
  link: 'applications',
  actionPermission: ADMISSION_APPLICATION_PERMISSIONS.manage,
  label: 'Admission decisions',
  action: 'Review decisions',
  icon: 'mdi:clipboard-list-outline',
} satisfies AttentionRow;

const adminRows: AttentionRow[] = [
  {
    ...admissionDecisions,
    status: 'Decision pending',
    color: 'warning',
    actionIcon: 'mdi:file-find-outline',
  },
  {
    id: 'attention',
    section: 'admissions',
    link: 'onboarding',
    label: 'Student setup',
    status: 'Needs attention',
    color: 'warning',
    action: 'Open setup',
    actionIcon: 'mdi:clipboard-arrow-right-outline',
    icon: 'mdi:alert-outline',
  },
  {
    id: 'registers',
    section: 'attendance',
    link: 'attendance',
    label: 'Attendance registers',
    status: 'Not started',
    color: 'default',
    action: 'Open registers',
    actionIcon: 'mdi:calendar-check-outline',
    icon: 'mdi:calendar-blank-outline',
  },
];

const principalRows: AttentionRow[] = [
  {
    id: 'leave',
    section: 'attendance',
    link: 'leave',
    label: 'Leave requests',
    action: 'Review leave requests',
    icon: 'mdi:calendar-outline',
  },
  admissionDecisions,
  {
    id: 'overdueSetup',
    section: 'admissions',
    link: 'onboarding',
    label: 'Overdue student setup',
    action: 'View overdue student setup',
    icon: 'mdi:alert-outline',
  },
];

function permittedAttentionRows(
  links: StudentModuleDashboardLink[],
  permissions: GrantedPermission[],
  principal: boolean
) {
  return (principal ? principalRows : adminRows).filter(
    (row) =>
      links.some((link) => link.id === row.link) &&
      (!row.actionPermission || hasGrantedPermission(permissions, row.actionPermission))
  );
}

export function hasAdminDashboardAttention(
  queries: StudentSectionQueries,
  links: StudentModuleDashboardLink[],
  permissions: GrantedPermission[],
  principal = false
) {
  return permittedAttentionRows(links, permissions, principal).some(
    ({ section }) => !queries[section].isUninitialized
  );
}

export function AdminDashboardAttention({
  queries,
  links,
  permissions,
  principal = false,
}: {
  queries: StudentSectionQueries;
  links: StudentModuleDashboardLink[];
  permissions: GrantedPermission[];
  principal?: boolean;
}) {
  const items = permittedAttentionRows(links, permissions, principal).flatMap((row) => {
    const query = queries[row.section];
    if (query.isUninitialized) return [];
    const data = query.isError ? undefined : query.currentData;
    const today = data?.attendanceToday;
    const metric = [...(data?.workGroups ?? []), ...(data?.metrics ?? [])].find(
      (item) => item.id === row.id && hasGrantedPermission(permissions, item.permission)
    );
    const attendance = row.id === 'registers' && today?.availability === 'available';
    if (data && !metric && !attendance) return [];
    return [
      {
        ...row,
        value: attendance ? today.missing : metric?.value,
        href: attendance ? today.missingHref : metric?.href,
        error: query.isError,
        retry: query.refetch,
      },
    ];
  });
  const hasWork = items.some((item) => item.error || item.value !== 0);

  return (
    <AdminDashboardPanel title="Needs attention" icon="mdi:clipboard-alert-outline">
      {hasWork ? (
        <Scrollbar ariaLabel="Needs attention list" sx={{ maxHeight: 240 }}>
          <Box
            component="ul"
            aria-label="Work needing attention"
            sx={{ m: 0, pl: 0, pr: 1.5, listStyle: 'none' }}
          >
            {items.map((item) => (
              <Box
                component="li"
                key={item.id}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'auto minmax(0, 1fr) auto 44px',
                    sm: principal
                      ? 'auto minmax(0, 1fr) auto 36px'
                      : 'auto minmax(90px, 1.4fr) minmax(100px, 1fr) 32px 36px',
                  },
                  columnGap: { xs: 1.5, sm: 2 },
                  rowGap: 1,
                  alignItems: 'center',
                  borderTop: 1,
                  borderColor: 'divider',
                  minHeight: principal ? 65 : 51,
                  py: 0.75,
                }}
              >
                <StudentDashboardMetricIcon icon={item.icon} />
                <Typography variant="subtitle2">{item.label}</Typography>
                {item.status && (
                  <Box
                    sx={{
                      gridColumn: { xs: 2, sm: 'auto' },
                      gridRow: { xs: 2, sm: 'auto' },
                      minWidth: 0,
                    }}
                  >
                    {item.error ? (
                      <Typography variant="caption" color="text.secondary">
                        Unavailable
                      </Typography>
                    ) : (
                      <Label color={item.value === 0 ? 'default' : item.color} sx={{ maxWidth: 1 }}>
                        {item.value === 0 ? 'None pending' : item.status}
                      </Label>
                    )}
                  </Box>
                )}
                <Box sx={{ textAlign: 'right', minWidth: 24, gridColumn: { xs: 3, sm: 'auto' } }}>
                  {item.value != null ? (
                    <Typography variant="subtitle1" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fNumber(item.value)}
                    </Typography>
                  ) : !item.error ? (
                    <Skeleton width={24} aria-label={`Loading ${item.label}`} />
                  ) : principal ? (
                    <Typography variant="caption" color="text.secondary">
                      Unavailable
                    </Typography>
                  ) : null}
                </Box>
                <Box sx={{ gridColumn: { xs: 4, sm: 'auto' } }}>
                  {item.error ? (
                    <DashboardRetryButton label={`Retry ${item.label}`} onClick={item.retry} />
                  ) : (
                    <DashboardActionLink
                      href={item.href}
                      label={item.action}
                      icon={item.actionIcon}
                    />
                  )}
                </Box>
              </Box>
            ))}
          </Box>
        </Scrollbar>
      ) : (
        <EmptyContent
          title="Nothing needs attention in this scope."
          sx={{ py: 2 }}
          slotProps={{ img: { maxWidth: 84 } }}
        />
      )}
    </AdminDashboardPanel>
  );
}
