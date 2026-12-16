import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Tooltip, IconButton } from '@mui/material';

type Props = {
  item: string;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
};

const directions = [
  { offset: -1, label: 'up', icon: GlobalIcons.moveUp },
  { offset: 1, label: 'down', icon: GlobalIcons.moveDown },
] as const;

export function OrderButtons({ item, index, count, onMove }: Props) {
  const [announcement, setAnnouncement] = useState('');

  return (
    <Stack direction="row" sx={{ flexShrink: 0 }}>
      {directions.map(({ offset, label, icon }) => {
        const destination = index + offset;
        const unavailable = destination < 0 || destination >= count;
        const action = `Move ${item} ${label}`;
        return (
          <Tooltip key={label} title={action}>
            <IconButton
              type="button"
              aria-label={action}
              aria-disabled={unavailable}
              onClick={(event) => {
                if (unavailable) return;
                const button = event.currentTarget;
                onMove(index, destination);
                setAnnouncement(`${item} moved to position ${destination + 1} of ${count}.`);
                requestAnimationFrame(() => button.focus());
              }}
              sx={{
                width: 44,
                height: 44,
                '&[aria-disabled="true"]': { color: 'action.disabled', cursor: 'default' },
              }}
            >
              <Iconify icon={icon} width={18} />
            </IconButton>
          </Tooltip>
        );
      })}
      <Box
        component="span"
        aria-live="polite"
        sx={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          overflow: 'hidden',
          clipPath: 'inset(50%)',
        }}
      >
        {announcement}
      </Box>
    </Stack>
  );
}
