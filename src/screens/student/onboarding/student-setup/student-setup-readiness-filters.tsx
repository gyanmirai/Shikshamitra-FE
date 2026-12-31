import { useId, useState } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { usePopover, CustomPopover } from 'src/components/custom-popover';
import { Chip, Stack, Button, Divider, Checkbox, Typography, FormControlLabel } from '@mui/material';

export type ReadinessFilters = {
  today: boolean;
  originalsPending: boolean;
};

const filterOptions = [
  { key: 'today', label: 'Added today' },
  { key: 'originalsPending', label: 'Physical originals pending' },
] as const;

type Props = {
  values: ReadinessFilters;
  disabled?: boolean;
  onApply: (values: ReadinessFilters) => void;
};

export function StudentSetupMoreFilters({ values, disabled, onApply }: Props) {
  const id = useId();
  const popover = usePopover();
  const [draft, setDraft] = useState(values);
  const count = filterOptions.filter(({ key }) => values[key]).length;

  return (
    <>
      <Button
        size="small"
        variant="outlined"
        color={count ? 'primary' : 'inherit'}
        sx={{ alignSelf: { xs: 'flex-start', sm: 'center' }, flexShrink: 0 }}
        startIcon={<Iconify icon="mdi:filter-variant" width={18} />}
        aria-haspopup="dialog"
        aria-expanded={popover.open}
        aria-controls={popover.open ? id : undefined}
        disabled={disabled}
        onClick={(event) => {
          setDraft(values);
          popover.onOpen(event);
        }}
      >
        Filters
        {count > 0 && (
          <Label color="primary" sx={{ ml: 0.75 }}>
            {count}
          </Label>
        )}
      </Button>
      <CustomPopover
        open={popover.open}
        anchorEl={popover.anchorEl}
        onClose={popover.onClose}
        slotProps={{
          arrow: { placement: 'top-right' },
          paper: {
            id,
            role: 'dialog',
            'aria-labelledby': `${id}-title`,
            sx: { width: 300, maxWidth: 'calc(100vw - 32px)' },
          },
        }}
      >
        <Stack spacing={1} sx={{ p: 1.5 }}>
          <Typography id={`${id}-title`} variant="subtitle2">
            Student Enrollment Filters
          </Typography>
          <Stack>
            {filterOptions.map(({ key, label }, index) => (
              <FormControlLabel
                key={key}
                sx={{ m: 0 }}
                label={label}
                control={
                  <Checkbox
                    autoFocus={index === 0}
                    size="small"
                    checked={draft[key]}
                    onChange={(_, checked) => setDraft((current) => ({ ...current, [key]: checked }))}
                  />
                }
              />
            ))}
          </Stack>
          <Divider />
          <Stack direction="row" spacing={1} justifyContent="flex-end">
            <Button size="small" color="inherit" onClick={popover.onClose}>
              Cancel
            </Button>
            <Button
              size="small"
              variant="contained"
              color="inherit"
              onClick={() => {
                popover.onClose();
                if (filterOptions.some(({ key }) => values[key] !== draft[key])) onApply(draft);
              }}
            >
              Apply filters
            </Button>
          </Stack>
        </Stack>
      </CustomPopover>
    </>
  );
}

export function StudentSetupFilterChips({ values, disabled, onApply }: Props) {
  const active = filterOptions.filter(({ key }) => values[key]);
  if (!active.length) return null;

  return (
    <Stack direction="row" flexWrap="wrap" useFlexGap gap={1} sx={{ minWidth: 0 }}>
      {active.map(({ key, label }) => (
        <Chip
          key={key}
          size="small"
          variant="outlined"
          label={label}
          aria-label={`Remove ${label} filter`}
          disabled={disabled}
          onDelete={() => onApply({ ...values, [key]: false })}
        />
      ))}
    </Stack>
  );
}
