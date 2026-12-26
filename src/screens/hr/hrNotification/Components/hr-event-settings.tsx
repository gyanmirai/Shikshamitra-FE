import type { HrNotificationEvent } from 'src/redux/hr/hr-notification-events-api';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { shikshaMitraToast } from 'src/components/toast';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { Box, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import {
  useHrNotificationEventsQuery,
  useSaveHrNotificationEventsMutation,
} from 'src/redux/hr/hr-notification-events-api';

import { EventRow } from './event-row';
import { EventReview } from './event-review';
import { matches, applyChoices } from './event-rules';
import { NotificationChannels } from './notification-channels';
import { EventFilters, useEventFilters } from './event-filters';
import { ReadFailure, useNotificationAccess } from './notification-history';

import type { Drafts } from './event-rules';
import type { ReviewItem } from './event-review';

export default function HrEventSettings() {
  const { owner, view, enable } = useNotificationAccess();
  if (!view || !owner)
    return (
      <Alert severity="info">Sign in with notification access to review HR notifications.</Alert>
    );
  return <EventList key={`${owner}:${enable}`} owner={owner} canManage={enable} />;
}

function EventList({ owner, canManage }: { owner: string; canManage: boolean }) {
  const router = useRouter();
  const query = useHrNotificationEventsQuery(owner, { refetchOnMountOrArgChange: true });
  const [save, request] = useSaveHrNotificationEventsMutation();
  const [drafts, setDrafts] = useState<Drafts>({});
  const [review, setReview] = useState(false);
  const submitting = useRef(false);
  const filters = useEventFilters();
  const settings = query.currentData;
  const dirty = Object.keys(drafts).length > 0;
  const navigation = useUnsavedNavigation(dirty, {
    push: router.push,
    blockNavigation: request.isLoading,
    onNavigationApproved: () => setDrafts({}),
  });

  if (query.isError)
    return (
      <>
        <ReadFailure error={query.error} retry={query.refetch} />
        {navigation.confirmation}
      </>
    );
  if (!settings)
    return (
      <Stack spacing={1} p={2} aria-label="Loading HR notifications">
        {[40, 56, 90, 90, 90].map((height, i) => (
          <Skeleton key={i} variant="rounded" height={height} />
        ))}
      </Stack>
    );

  const { events, isEmailConfigured } = settings;
  const busy = query.isFetching || request.isLoading;
  const items: ReviewItem[] = events
    .filter((e) => drafts[e.eventKey])
    .map((event) => {
      const draft = drafts[event.eventKey];
      return {
        event,
        draft,
        conflict:
          event.isRemoved ||
          draft.concurrencyStamp !== event.concurrencyStamp ||
          (draft.emailEnabled && !event.emailEnabled && !isEmailConfigured),
      };
    });
  const conflicts = items.some((item) => item.conflict);
  const visible = events.filter((event) => matches(event, filters.filter, filters.search));
  const categories = [...new Set(visible.map((event) => event.category))];

  const resolve = ({ event, draft }: ReviewItem, keep: boolean) => {
    const next = { ...drafts };
    delete next[event.eventKey];
    const updated = keep ? applyChoices(next, [event], draft) : next;
    setDrafts(updated);
    if (!Object.keys(updated).length) setReview(false);
  };

  const submit = async () => {
    if (!canManage || busy || submitting.current || conflicts || !items.length) return;
    submitting.current = true;
    try {
      const result = await save({ owner, changes: items.map((item) => item.draft) });
      if (result.error) {
        shikshaMitraToast.error({
          message:
            'Save not confirmed. Compare your draft with the refreshed settings before trying again.',
        });
        return;
      }
      setDrafts({});
      shikshaMitraToast.success({ message: 'HR notification settings saved.' });
    } finally {
      setReview(false);
      submitting.current = false;
    }
  };

  return (
    <Stack sx={{ height: 1, minHeight: 0 }}>
      <Stack
        spacing={1.5}
        sx={{ overflowY: 'auto', minHeight: 0, flex: 1, p: { xs: 1.5, sm: 2 } }}
        aria-busy={busy}
      >
        <NotificationChannels
          settings={settings}
          testOwner={canManage ? owner : undefined}
          busy={busy}
        />
        <EventFilters {...filters} />
        <Typography variant="body2" color="text.secondary">
          {canManage
            ? 'Turning off In app also stops email for that event. Review your changes before saving.'
            : 'View only. Ask a notification manager to change these settings.'}
        </Typography>
        {!events.length && (
          <Alert severity="info">
            No HR events are available. Contact your platform administrator.
          </Alert>
        )}
        {!!events.length && !visible.length && (
          <Alert severity="info">No matching events. Clear filters to see all events.</Alert>
        )}
        {categories.map((category) => {
          const group = visible.filter((event) => event.category === category);
          const editable = group.filter((event) => !event.isRemoved);
          return (
            <Box
              key={category}
              component="section"
              sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5 }}
            >
              <Stack
                direction="row"
                gap={1}
                alignItems="center"
                justifyContent="space-between"
                flexWrap="wrap"
                sx={{ px: 1.5, py: 0.75, bgcolor: 'background.neutral', borderRadius: 'inherit' }}
              >
                <Typography variant="subtitle1" component="h3">
                  {category} · {group.length}
                </Typography>
                {canManage && editable.length > 1 && (
                  <GroupActions
                    events={editable}
                    drafts={drafts}
                    setDrafts={setDrafts}
                    disabled={busy || conflicts}
                    emailConfigured={isEmailConfigured}
                  />
                )}
              </Stack>
              <Box component="ul" sx={{ m: 0, p: 0 }} aria-label={`${category} notifications`}>
                {group.map((event) => (
                  <EventRow
                    key={event.eventKey}
                    event={event}
                    draft={drafts[event.eventKey]}
                    locked={!canManage || busy || conflicts}
                    emailConfigured={isEmailConfigured}
                    change={(choice) => setDrafts(applyChoices(drafts, [event], choice))}
                  />
                ))}
              </Box>
            </Box>
          );
        })}
      </Stack>
      {dirty && (
        <Stack
          direction="row"
          alignItems="center"
          gap={1}
          flexWrap="wrap"
          sx={{ px: 1.5, py: 1, borderTop: 1, borderColor: 'divider', bgcolor: 'background.paper' }}
        >
          <Typography role="status" variant="subtitle2" sx={{ flex: '1 1 auto' }}>
            {items.length} unsaved{conflicts ? ' · Resolve changes' : ''}
          </Typography>
          <Button
            color="inherit"
            size="small"
            disabled={busy}
            onClick={() => navigation.requestNavigation(() => setDrafts({}))}
          >
            Discard
          </Button>
          <Button
            variant="contained"
            color="inherit"
            size="small"
            disabled={busy}
            onClick={() => setReview(true)}
          >
            Review changes
          </Button>
        </Stack>
      )}
      {review && dirty && (
        <EventReview
          items={items}
          busy={busy}
          saving={request.isLoading}
          emailConfigured={isEmailConfigured}
          save={submit}
          resolve={resolve}
          close={() => setReview(false)}
        />
      )}
      {navigation.confirmation}
    </Stack>
  );
}

function GroupActions({
  events,
  drafts,
  setDrafts,
  disabled,
  emailConfigured,
}: {
  events: HrNotificationEvent[];
  drafts: Drafts;
  setDrafts: (value: Drafts) => void;
  disabled: boolean;
  emailConfigured: boolean;
}) {
  const current = (event: HrNotificationEvent) => drafts[event.eventKey] ?? event;
  const eligible = events.filter((event) => event.supportsEmail && current(event).enabled);
  const withEmail = eligible.filter((event) => current(event).emailEnabled);
  const withoutEmail = eligible.filter((event) => !current(event).emailEnabled);
  const changed = events.filter((event) => !current(event).enabled || current(event).emailEnabled);
  return (
    <Stack direction="row" gap={0.5} flexWrap="wrap">
      {emailConfigured && !!withoutEmail.length && (
        <Button
          size="small"
          color="inherit"
          disabled={disabled}
          onClick={() => setDrafts(applyChoices(drafts, withoutEmail, { emailEnabled: true }))}
        >
          Add email ({withoutEmail.length})
        </Button>
      )}
      {!!withEmail.length && (
        <Button
          size="small"
          color="inherit"
          disabled={disabled}
          onClick={() => setDrafts(applyChoices(drafts, withEmail, { emailEnabled: false }))}
        >
          Remove email ({withEmail.length})
        </Button>
      )}
      {changed.length > withEmail.length && (
        <Button
          size="small"
          color="inherit"
          disabled={disabled}
          onClick={() =>
            setDrafts(applyChoices(drafts, changed, { enabled: true, emailEnabled: false }))
          }
        >
          In app only ({changed.length})
        </Button>
      )}
    </Stack>
  );
}
