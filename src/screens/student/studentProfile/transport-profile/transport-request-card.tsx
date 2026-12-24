import { GlobalIcons } from 'src/utils/icons';
import { Stack, Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';

import { TransportFields, TransportStatus } from './transport-detail-fields';

import type { StudentTransportRequestView, StudentTransportProfileActions } from './types';

export function TransportRequestCard({
  request,
  actions,
}: {
  request: StudentTransportRequestView;
  actions: StudentTransportProfileActions;
}) {
  const action = actions.onReviewRequest ?? actions.onViewRequest;
  return (
    <FormSectionCard
      title="Transport Request"
      icon={GlobalIcons.admissionDetails}
      descriptionTooltip="The submitted request and its selected service, route, stops and requested effective start date."
      action={
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
          <TransportStatus status={request.status} />
          {action && (
            <Button
              size="small"
              variant={actions.onReviewRequest ? 'contained' : 'outlined'}
              color="inherit"
              startIcon={
                <Iconify
                  icon={actions.onReviewRequest ? GlobalIcons.prerequisites : GlobalIcons.eye}
                  width={16}
                />
              }
              onClick={() => action(request.id)}
            >
              {actions.onReviewRequest ? 'Review request' : 'View request'}
            </Button>
          )}
        </Stack>
      }
      actionFullWidthOnMobile
      sx={{ minWidth: 0, containerType: 'inline-size' }}
    >
      <TransportFields
        fields={[
          ...(request.reference ? [{ label: 'Request no.', value: request.reference }] : []),
          { label: 'Submitted on', value: request.submittedOn },
          { label: 'Service', value: request.service },
          { label: 'Effective start date', value: request.effectiveFrom },
          { label: 'Selected route', value: request.route },
          ...(request.pickupStop || ['Pickup', 'Pickup & Drop'].includes(request.service ?? '')
            ? [{ label: 'Pickup stop', value: request.pickupStop }]
            : []),
          ...(request.dropStop || ['Drop', 'Pickup & Drop'].includes(request.service ?? '')
            ? [{ label: 'Drop stop', value: request.dropStop }]
            : []),
        ]}
      />
    </FormSectionCard>
  );
}
