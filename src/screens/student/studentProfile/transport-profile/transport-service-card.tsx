import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Stack, Button, Typography } from '@mui/material';
import { EmptyContent } from 'src/components/empty-content';
import { FormSectionCard } from 'src/components/form-section-card';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import { TransportFields, TransportStatus } from './transport-detail-fields';

import type { StudentTransportAssignmentView, StudentTransportProfileActions } from './types';

export function TransportServiceCard({
  assignment,
  hasRequest = false,
  scheduled = false,
  actions,
}: {
  assignment?: StudentTransportAssignmentView | null;
  hasRequest?: boolean;
  scheduled?: boolean;
  actions: StudentTransportProfileActions;
}) {
  const active = assignment?.status === 'active';
  const canManage = active && !assignment?.lastServiceDate;
  const menu: AdaptiveThreeDotsAction[] = [];
  if (assignment && canManage) {
    if (actions.onChangeStop) {
      menu.push({
        id: 'change-stop',
        label: 'Change pickup/drop stop',
        icon: GlobalIcons.transportStops,
        onClick: () => actions.onChangeStop?.(assignment.id),
      });
    }
    if (actions.onChangeService) {
      menu.push({
        id: 'change-service',
        label: 'Change service',
        icon: GlobalIcons.transportServiceDirection,
        onClick: () => actions.onChangeService?.(assignment.id),
      });
    }
    if (actions.onDiscontinue || actions.discontinueUnavailableReason) {
      menu.push({
        id: 'discontinue',
        label: 'Discontinue transport',
        icon: GlobalIcons.sectionCancel,
        color: 'error.main',
        disabled: !actions.onDiscontinue,
        tooltip: actions.discontinueUnavailableReason,
        onClick: () => actions.onDiscontinue?.(assignment.id),
      });
    }
  }

  return (
    <FormSectionCard
      title={scheduled ? 'Upcoming Transport Service' : 'Transport Service'}
      icon={GlobalIcons.transportVehicle}
      descriptionTooltip="The student's current or scheduled transport assignment, service and effective date."
      action={
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
          <TransportStatus
            status={assignment ? (active ? 'Active' : 'Scheduled') : 'Not assigned'}
          />
          {active && assignment?.lastServiceDate && <TransportStatus status="End scheduled" />}
          {assignment && canManage && actions.onTransferRoute && (
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon={GlobalIcons.transfer} width={16} />}
              onClick={() => actions.onTransferRoute?.(assignment.id)}
            >
              Transfer route
            </Button>
          )}
          <AdaptiveThreeDotsActions
            actions={menu}
            directActionLimit={0}
            moreLabel="More transport service actions"
          />
        </Stack>
      }
      actionFullWidthOnMobile
      sx={{ minWidth: 0, containerType: 'inline-size' }}
    >
      {assignment ? (
        <TransportFields
          columns={assignment.lastServiceDate ? 2 : 3}
          fields={[
            { label: 'Route', value: assignment.route },
            { label: 'Service', value: assignment.service },
            { label: 'Effective from', value: assignment.effectiveFrom },
            ...(assignment.lastServiceDate
              ? [{ label: 'Last service date', value: assignment.lastServiceDate }]
              : []),
          ]}
        />
      ) : hasRequest ? (
        <Typography variant="body2" color="text.secondary">
          A transport request is awaiting review.
        </Typography>
      ) : (
        <EmptyContent
          title="No transport assigned"
          description={
            actions.onNewRequest
              ? 'Create a transport request to assign a route and stops to this student.'
              : 'This student has no current transport assignment.'
          }
          slotProps={{ img: { maxWidth: 96 } }}
          sx={{ py: 3 }}
          action={
            actions.onNewRequest && (
              <Button
                size="small"
                variant="contained"
                color="inherit"
                startIcon={<Iconify icon={GlobalIcons.addIcon} width={16} />}
                onClick={actions.onNewRequest}
                sx={{ mt: 2 }}
              >
                New transport request
              </Button>
            )
          }
        />
      )}
    </FormSectionCard>
  );
}
