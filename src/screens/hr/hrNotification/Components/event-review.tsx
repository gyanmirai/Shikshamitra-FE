import type { EventChange, HrNotificationEvent } from 'src/redux/hr/hr-notification-events-api';

import { Label } from 'src/components/label';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Box, Alert, Stack, Button, Divider, Typography, DialogActions } from '@mui/material';

import { eventInfo, deliveryChoice } from './event-rules';

export interface ReviewItem {
  event: HrNotificationEvent;
  draft: EventChange;
  conflict: boolean;
}

interface ReviewProps {
  items: ReviewItem[];
  busy: boolean;
  saving: boolean;
  emailConfigured: boolean;
  close: () => void;
  resolve: (item: ReviewItem, keep: boolean) => void;
  save: () => void;
}

export function EventReview({
  items,
  busy,
  saving,
  emailConfigured,
  close,
  resolve,
  save,
}: ReviewProps) {
  const hasConflict = items.some((item) => item.conflict);
  return (
    <CustomDialog
      open
      title="Review Changes"
      maxWidth="sm"
      hasForm={false}
      guardUnsavedChanges={false}
      handleClose={close}
      disableClose={saving}
    >
      <DialogScrollContent>
        <Stack spacing={1.5} divider={<Divider />}>
          <Typography variant="body2">
            These changes apply to new events across the school. Check every change, including
            events hidden by filters.
          </Typography>
          {hasConflict && (
            <Alert severity="warning">
              Settings changed since you started editing. Compare the latest settings with your
              draft before saving.
            </Alert>
          )}
          {items.map((item) => {
            const { event, draft, conflict } = item;
            const canKeep =
              !event.isRemoved && (!draft.emailEnabled || emailConfigured || event.emailEnabled);
            return (
              <Box key={event.eventKey}>
                <Typography variant="subtitle2">{eventInfo(event).name}</Typography>
                <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} mt={0.5}>
                  <Typography variant="body2" color="text.secondary">
                    Saved · {event.isRemoved ? 'Removed' : deliveryChoice(event)}
                  </Typography>
                  <Label color={draft.enabled ? 'info' : 'warning'}>
                    Draft · {deliveryChoice(draft)}
                  </Label>
                </Stack>
                {conflict && (
                  <Stack direction="row" spacing={1} mt={1}>
                    <Button
                      disabled={busy}
                      color="inherit"
                      variant="outlined"
                      onClick={() => resolve(item, false)}
                    >
                      Use saved
                    </Button>
                    {canKeep && (
                      <Button disabled={busy} color="inherit" onClick={() => resolve(item, true)}>
                        Keep draft
                      </Button>
                    )}
                  </Stack>
                )}
              </Box>
            );
          })}
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        <Button color="inherit" variant="outlined" disabled={saving} onClick={close}>
          Keep editing
        </Button>
        <Button
          color="inherit"
          variant="contained"
          loading={saving}
          disabled={busy || hasConflict || !items.length}
          onClick={save}
        >
          Save changes
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
