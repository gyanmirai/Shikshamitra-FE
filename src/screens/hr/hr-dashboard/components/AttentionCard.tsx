'use client';

import type { OperationalOverview } from 'src/redux/hr/hrOperationalDashboardApi';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Stack, Typography } from '@mui/material';
import {
  plural,
  AttentionList,
  SectionSkeleton,
  DashboardSection,
} from 'src/screens/hr/components/dashboard';

import {
  failedChecks,
  unavailableChecks,
  hasCheckedSections,
  buildAttentionItems,
  type DashboardLinks,
} from '../attention-items';

const listNames = (names: string[]) => new Intl.ListFormat('en-IN').format(names);

export function AttentionCard({
  data,
  links,
}: {
  data?: OperationalOverview;
  links: DashboardLinks;
}) {
  const items = data ? buildAttentionItems(data, links) : [];
  const failed = data ? failedChecks(data) : [];
  const unavailable = data ? unavailableChecks(data) : [];
  return (
    <DashboardSection
      icon="mdi:clipboard-list-outline"
      title="Needs Your Attention"
      action={items.length > 0 && <Label variant="inverted">{plural(items.length, 'task')}</Label>}
    >
      {!data ? (
        <SectionSkeleton rows={4} />
      ) : (
        <Stack spacing={1.5}>
          {items.length > 0 ? (
            <AttentionList items={items} />
          ) : failed.length + unavailable.length === 0 && hasCheckedSections(data) ? (
            <Stack direction="row" spacing={1.5} alignItems="flex-start">
              <Iconify
                aria-hidden
                width={24}
                icon="mdi:check-circle-outline"
                sx={{ color: 'success.main', flexShrink: 0 }}
              />
              <Typography variant="body2">
                You’re all caught up. Nothing is waiting for you right now.
              </Typography>
            </Stack>
          ) : null}
          {failed.length > 0 && (
            <Typography variant="body2" color="text.secondary" role="status">
              Could not check {listNames(failed)}. Select Refresh to try again.
            </Typography>
          )}
          {unavailable.length > 0 && (
            <Typography variant="body2" color="text.secondary">
              This list leaves out {listNames(unavailable)}, which your account cannot check.
            </Typography>
          )}
        </Stack>
      )}
    </DashboardSection>
  );
}
