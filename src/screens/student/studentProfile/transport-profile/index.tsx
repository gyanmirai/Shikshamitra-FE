'use client';

import type { ReactNode } from 'react';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Alert, Stack, Button, Skeleton, Typography, LinearProgress } from '@mui/material';

import { TransportFeeCard } from './transport-fee-card';
import { TransportRequestCard } from './transport-request-card';
import { TransportJourneyCard } from './transport-journey-card';
import { TransportServiceCard } from './transport-service-card';
import { TransportHistoryCard } from './transport-history-card';

import type { StudentTransportProfilePanelProps } from './types';

export type {
  StudentTransportFeeView,
  StudentTransportJourneyView,
  StudentTransportRequestView,
  StudentTransportHistoryEntry,
  StudentTransportProfileModel,
  StudentTransportAssignmentView,
  StudentTransportProfileActions,
  StudentTransportProfilePanelProps,
} from './types';

function PanelGrid({
  children,
  widerFirst = false,
}: {
  children: ReactNode;
  widerFirst?: boolean;
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gap: 2,
        '@container (min-width: 680px)': {
          gridTemplateColumns: widerFirst
            ? 'minmax(0, 3fr) minmax(0, 2fr)'
            : 'repeat(2, minmax(0, 1fr))',
        },
      }}
    >
      {children}
    </Box>
  );
}

function TransportAttentionCard({ issues }: { issues: string[] }) {
  return (
    <FormSectionCard
      title="Needs Attention"
      icon={GlobalIcons.prerequisites}
      descriptionTooltip="Current transport assignment and service issues identified for this student."
      sx={{ minWidth: 0 }}
    >
      {issues.length ? (
        <Stack component="ul" spacing={1} sx={{ m: 0, p: 0, listStyle: 'none' }}>
          {issues.map((issue) => (
            <Stack component="li" key={issue} direction="row" spacing={1} alignItems="flex-start">
              <Iconify
                icon={GlobalIcons.warning}
                color="warning.main"
                width={18}
                aria-hidden
                sx={{ flexShrink: 0 }}
              />
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                {issue}
              </Typography>
            </Stack>
          ))}
        </Stack>
      ) : (
        <Stack direction="row" spacing={1} alignItems="center">
          <Iconify icon={GlobalIcons.approvedIcon} color="success.main" width={20} aria-hidden />
          <Typography variant="body2">No pending issues</Typography>
        </Stack>
      )}
    </FormSectionCard>
  );
}

function TransportPanelLoading() {
  return (
    <Stack role="status" aria-label="Loading transport profile" spacing={2}>
      <FormSectionCard
        title="Transport Service"
        icon={GlobalIcons.transportVehicle}
        descriptionTooltip="The student's current or scheduled transport assignment."
      >
        <Skeleton width="60%" />
        <Skeleton width="85%" />
      </FormSectionCard>
      <PanelGrid>
        <Skeleton variant="rounded" height={148} />
        <Skeleton variant="rounded" height={148} />
      </PanelGrid>
    </Stack>
  );
}

/** Student-centric transport presentation. The profile integration owns requests, permissions and mutations. */
export function StudentTransportProfilePanel({
  data,
  isLoading,
  isFetching,
  error,
  accessDenied,
  onRetry,
  actions = {},
}: StudentTransportProfilePanelProps) {
  if (accessDenied) {
    return (
      <Alert severity="info">
        Transport information is not available with your current access.
      </Alert>
    );
  }

  const errorFeedback = error && (
    <Alert
      severity="error"
      action={
        onRetry && (
          <Button color="inherit" size="small" onClick={onRetry}>
            Retry
          </Button>
        )
      }
    >
      Transport information could not be {data ? 'refreshed' : 'loaded'}.
    </Alert>
  );

  if (!data && error) return errorFeedback;

  if (!data || isLoading) {
    return (
      <Box sx={{ containerType: 'inline-size' }}>
        <TransportPanelLoading />
      </Box>
    );
  }

  const { assignment, upcomingAssignment, request, attention, history } = data;
  const current = assignment ?? upcomingAssignment;
  const future =
    assignment && upcomingAssignment && assignment.id !== upcomingAssignment.id
      ? upcomingAssignment
      : null;

  return (
    <Stack
      spacing={2}
      aria-busy={isFetching || undefined}
      sx={{ minWidth: 0, containerType: 'inline-size' }}
    >
      {isFetching && <LinearProgress aria-label="Refreshing transport information" />}
      {errorFeedback}
      <TransportServiceCard assignment={current} hasRequest={Boolean(request)} actions={actions} />

      {!!current?.journeys.length &&
        (current.journeys.length === 1 ? (
          <TransportJourneyCard journey={current.journeys[0]} />
        ) : (
          <PanelGrid>
            {current.journeys.map((journey) => (
              <TransportJourneyCard key={journey.direction} journey={journey} />
            ))}
          </PanelGrid>
        ))}

      {current?.fee && attention ? (
        <PanelGrid>
          <TransportFeeCard fee={current.fee} onViewFee={actions.onViewFee} />
          <TransportAttentionCard issues={attention} />
        </PanelGrid>
      ) : (
        <>
          {current?.fee && <TransportFeeCard fee={current.fee} onViewFee={actions.onViewFee} />}
          {attention && <TransportAttentionCard issues={attention} />}
        </>
      )}

      {future && <TransportServiceCard assignment={future} scheduled actions={{}} />}

      {request &&
        (request.estimatedFare ? (
          <PanelGrid widerFirst>
            <TransportRequestCard request={request} actions={actions} />
            <TransportFeeCard fee={request.estimatedFare} estimated />
          </PanelGrid>
        ) : (
          <TransportRequestCard request={request} actions={actions} />
        ))}

      <TransportHistoryCard history={history} actions={actions} />
    </Stack>
  );
}
