import type { IColumn } from 'src/components/customizabaleTable/types';
import type { EmployeeApplication } from 'src/redux/hr/employeeOnboardingApi';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';

import { useMemo } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import { workAssignmentText } from './work-assignment';
import { formatDate, StatusChip } from './application-display';
import {
  EmployeeApplicationStatus,
  EMPLOYEE_APPLICATION_STATUSES,
  canFinalizeEmployeeApplication,
  canCopyEmployeeApplicationLink,
  getEmployeeApplicationStatusLabel,
  normalizeEmployeeApplicationStatus,
  canRegenerateEmployeeApplicationLink,
} from './status';

type ApplicationActions = {
  handleOpenApplication: (id: string) => void;
  handleOpenFinalize: (application: EmployeeApplication) => void;
  handleRegenerateLink: (application: EmployeeApplication) => Promise<void>;
  handleCopyInviteLink: (application: EmployeeApplication) => Promise<void>;
  requestDeleteApplication: (application: EmployeeApplication) => void;
  mayManageLinks: boolean;
  mayDelete: boolean;
  mayFinalize: boolean;
  regenerateLoading: boolean;
};

function applicationActions(application: EmployeeApplication, actions: ApplicationActions) {
  const status = normalizeEmployeeApplicationStatus(application.status);
  const name = application.fullName || application.id;
  const items: AdaptiveThreeDotsAction[] = [
    {
      id: 'view',
      label: 'View',
      ariaLabel: `View ${name}`,
      icon: 'carbon:view-filled',
      onClick: () => actions.handleOpenApplication(application.id),
    },
  ];
  if (actions.mayFinalize && canFinalizeEmployeeApplication(status)) {
    items.push({
      id: 'finalize',
      label: 'Finalize',
      ariaLabel: `Finalize ${name}`,
      icon: 'mdi:account-check-outline',
      onClick: () => actions.handleOpenFinalize(application),
    });
  }
  if (
    actions.mayManageLinks &&
    !actions.regenerateLoading &&
    canRegenerateEmployeeApplicationLink(status) &&
    !application.submittedAt
  ) {
    items.push({
      id: 'regenerate-link',
      label: 'Regenerate link',
      ariaLabel: `Regenerate link for ${name}`,
      icon: 'mdi:link-variant-plus',
      onClick: () => actions.handleRegenerateLink(application),
    });
  }
  if (actions.mayManageLinks && application.publicPath && canCopyEmployeeApplicationLink(status)) {
    items.push({
      id: 'copy-invite-link',
      label: 'Copy invite link',
      ariaLabel: `Copy invite link for ${name}`,
      icon: 'mdi:content-copy',
      onClick: () => actions.handleCopyInviteLink(application),
    });
  }
  if (actions.mayDelete && status !== EmployeeApplicationStatus.Finalized) {
    items.push({
      id: 'delete',
      label: 'Delete',
      ariaLabel: `Delete ${name}`,
      icon: 'mdi:delete-outline',
      color: 'error.main',
      onClick: () => actions.requestDeleteApplication(application),
    });
  }

  return items;
}

export function useOnboardingColumns({
  handleCopyInviteLink,
  handleOpenApplication,
  handleRegenerateLink,
  requestDeleteApplication,
  handleOpenFinalize,
  mayManageLinks,
  mayDelete,
  regenerateLoading,
  mayFinalize,
}: ApplicationActions) {
  const actionWidth = mayManageLinks || mayDelete || mayFinalize ? 176 : 104;
  return useMemo<IColumn[]>(
    () => [
      {
        id: 'candidate',
        label: 'Candidate',
        align: 'left',
        width: 260,
        minWidth: 220,
        isSort: false,
        render: (_value, row) => {
          const application = row as EmployeeApplication;

          return (
            <Box
              component="button"
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                handleOpenApplication(application.id);
              }}
              sx={{
                display: 'block',
                width: '100%',
                p: 0,
                border: 0,
                bgcolor: 'transparent',
                color: 'inherit',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <Stack spacing={0.25} sx={{ minWidth: 0 }}>
                <Typography variant="subtitle2" noWrap>
                  {application.fullName || 'Candidate'}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {application.email || application.mobileNo || application.applicationNumber}
                </Typography>
              </Stack>
            </Box>
          );
        },
      },
      {
        id: 'position',
        label: 'Position',
        align: 'left',
        width: 220,
        minWidth: 180,
        isSort: false,
        render: (_value, row) => {
          const application = row as EmployeeApplication;

          return (
            <Stack spacing={0.25} sx={{ minWidth: 0 }}>
              <Typography variant="body2" noWrap>
                {application.positionAppliedFor || '-'}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap>
                {workAssignmentText(application)}
              </Typography>
            </Stack>
          );
        },
      },
      {
        id: 'status',
        filterType: 'enum',
        enumOptions: EMPLOYEE_APPLICATION_STATUSES.map((value) => ({
          value,
          label: getEmployeeApplicationStatusLabel(value),
        })),
        label: 'Status',
        align: 'left',
        width: 160,
        minWidth: 150,
        isSort: false,
        render: (value) => <StatusChip status={value} />,
      },
      {
        id: 'submittedAt',
        label: 'Submitted',
        align: 'left',
        width: 140,
        minWidth: 130,
        isSort: false,
        render: (value) => formatDate(value),
      },
      {
        id: 'tokenExpiresAt',
        label: 'Expires',
        align: 'left',
        width: 140,
        minWidth: 130,
        isSort: false,
        render: (value) => formatDate(value),
      },
      {
        excludeFromExport: true,
        id: 'actions',
        label: 'Actions',
        width: actionWidth,
        minWidth: actionWidth,
        sticky: true,
        stickyPosition: 'right' as const,
        isSort: false,
        isFilter: false,
        render: (_value, row) => {
          const application = row as EmployeeApplication;
          const name = application.fullName || application.id;
          const rowActions = applicationActions(application, {
            handleCopyInviteLink,
            handleOpenApplication,
            handleRegenerateLink,
            requestDeleteApplication,
            handleOpenFinalize,
            mayManageLinks,
            mayDelete,
            regenerateLoading,
            mayFinalize,
          });

          return (
            <Box
              data-testid="employee-onboarding-row-details"
              sx={{ display: 'flex', justifyContent: 'flex-start' }}
            >
              <AdaptiveThreeDotsActions
                actions={rowActions}
                moreLabel={`More actions for ${name}`}
                placement="right-top"
                sx={{ justifyContent: 'flex-end' }}
              />
            </Box>
          );
        },
      },
    ],
    [
      actionWidth,
      handleCopyInviteLink,
      handleOpenApplication,
      handleRegenerateLink,
      requestDeleteApplication,
      handleOpenFinalize,
      mayManageLinks,
      mayDelete,
      regenerateLoading,
      mayFinalize,
    ]
  );
}
