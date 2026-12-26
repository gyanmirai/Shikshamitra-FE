import type { EventChange, HrNotificationEvent } from 'src/redux/hr/hr-notification-events-api';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button, Switch, Typography, FormControlLabel } from '@mui/material';

import { eventInfo } from './event-rules';

interface Props {
  event: HrNotificationEvent;
  draft?: EventChange;
  locked: boolean;
  emailConfigured: boolean;
  change: (choice: Partial<Pick<EventChange, 'enabled' | 'emailEnabled'>>) => void;
}

export function EventRow({ event, draft, locked, emailConfigured, change }: Props) {
  const [open, setOpen] = useState(false);
  const { name, audience } = eventInfo(event);
  const { enabled, emailEnabled } = draft ?? event;
  const disabled = locked || event.isRemoved;
  const previewId = `preview-${event.eventKey}`;
  return (
    <Box
      component="li"
      sx={{
        listStyle: 'none',
        px: 1.5,
        py: 1,
        bgcolor: draft ? 'action.selected' : undefined,
        '& + li': { borderTop: 1, borderColor: 'divider' },
      }}
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} columnGap={1}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" spacing={1} useFlexGap alignItems="center" flexWrap="wrap">
            <Typography variant="subtitle2">{name}</Typography>
            {draft && <Label color="info">Unsaved</Label>}
            {event.isRemoved && <Label>Removed</Label>}
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {audience}
          </Typography>
          {!event.supportsEmail && (
            <Typography variant="caption" color="text.secondary">
              Payslip delivery handles email separately.
            </Typography>
          )}
        </Box>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          columnGap={{ xs: 0, md: 2 }}
        >
          <FormControlLabel
            sx={{ m: 0, minHeight: 44, gap: 0.5 }}
            label="In app"
            control={
              <Switch
                size="small"
                checked={enabled}
                disabled={disabled}
                slotProps={{ input: { 'aria-label': `${name}: in app` } }}
                onChange={(_, value) => change({ enabled: value })}
              />
            }
          />
          <Box sx={{ width: { sm: 90 } }}>
            {event.supportsEmail && (
              <FormControlLabel
                sx={{ m: 0, minHeight: 44, gap: 0.5 }}
                label="Email"
                control={
                  <Switch
                    size="small"
                    checked={emailEnabled}
                    disabled={disabled || !enabled || (!emailConfigured && !emailEnabled)}
                    slotProps={{ input: { 'aria-label': `${name}: email` } }}
                    onChange={(_, value) => change({ emailEnabled: value })}
                  />
                }
              />
            )}
          </Box>
          <Button
            color="inherit"
            size="small"
            startIcon={<Iconify width={16} icon={GlobalIcons.eye} />}
            aria-label={`Preview ${name}`}
            aria-expanded={open}
            aria-controls={open ? previewId : undefined}
            onClick={() => setOpen(!open)}
          >
            Preview
          </Button>
        </Stack>
      </Stack>
      {open && (
        <Box
          id={previewId}
          sx={{ my: 1, p: 1.5, borderRadius: 1.5, bgcolor: 'background.neutral' }}
        >
          <Typography variant="overline" color="text.secondary">
            Sample notification
          </Typography>
          <Typography variant="subtitle2">{event.sampleSubject}</Typography>
          <Typography variant="body2">{event.sampleMessage}</Typography>
          <Typography variant="caption" color="text.secondary">
            Built-in example only. Your school’s wording may differ. No message is sent.
          </Typography>
        </Box>
      )}
    </Box>
  );
}
