import type { ReactNode } from 'react';
import type { SeatPositionType, SeatLayoutDefinition } from 'src/redux/transport/seat-layout-api';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CustomTooltip from 'src/components/custom-tooltip';
import { Box, Stack, ButtonBase, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

import { seatLayoutRows, seatLayoutCapacity } from './seat-layout-model';

type Props = {
  definition: SeatLayoutDefinition;
  onSeatClick?: (row: number, position: number) => void;
  seating?: {
    occupied: (row: number, position: number) => boolean;
    selected: (row: number, position: number) => boolean;
    selectable: (row: number, position: number) => boolean;
    current?: (row: number, position: number) => boolean;
    tooltip?: (row: number, position: number) => ReactNode;
    seatSize?: number;
  };
  embedded?: boolean;
};

const palette = {
  Passenger: { bgcolor: 'background.paper', borderColor: 'divider', color: 'text.primary' },
  Staff: { bgcolor: 'success.lighter', borderColor: 'success.main', color: 'success.darker' },
  Unavailable: {
    bgcolor: 'action.disabledBackground',
    borderColor: 'divider',
    color: 'text.disabled',
  },
};

const seatTypeLabel: Record<SeatPositionType, string> = {
  Passenger: 'Passenger seat',
  Staff: 'Staff seat',
  Unavailable: 'Unavailable',
};

const currentStyle = {
  bgcolor: 'action.selected',
  borderColor: 'info.main',
  color: 'text.primary',
};
const selectedStyle = { bgcolor: 'info.darker', borderColor: 'info.main', color: 'info.lighter' };

export default function SeatLayoutPreview({ definition, onSeatClick, seating, embedded }: Props) {
  const rows = seatLayoutRows(definition);
  const capacity = seatLayoutCapacity(definition);
  const seatSize = seating?.seatSize ?? 44;
  const renderSeats = (seats: (typeof rows)[number]) =>
    seats.map((seat) => {
      const occupied = seating?.occupied(seat.row, seat.position);
      const selected = seating?.selected(seat.row, seat.position);
      const current = seating?.current?.(seat.row, seat.position);
      const selectable =
        !seating || (seat.type === 'Passenger' && seating.selectable(seat.row, seat.position));
      const appearance = selected
        ? selectedStyle
        : current
          ? currentStyle
          : occupied
            ? palette.Staff
            : seating && seat.type === 'Staff'
              ? palette.Unavailable
              : palette[seat.type];
      const state = selected
        ? 'Selected'
        : current
          ? 'Current'
          : occupied
            ? 'Assigned'
            : seating && seat.type === 'Passenger'
              ? 'Available'
              : seatTypeLabel[seat.type];
      const tooltip = seating?.tooltip?.(seat.row, seat.position);
      const button = (
        <ButtonBase
          key={seat.position}
          component={onSeatClick ? 'button' : 'span'}
          type={onSeatClick ? 'button' : undefined}
          aria-label={`Seat ${seat.label}, ${state}`}
          aria-pressed={seating && selectable ? Boolean(selected) : undefined}
          onClick={onSeatClick ? () => onSeatClick(seat.row, seat.position) : undefined}
          disabled={!onSeatClick || !selectable}
          sx={{
            flex: 1,
            minWidth: seating ? seatSize : 40,
            minHeight: seating ? seatSize : 42,
            border: selected || current ? 2 : 1,
            borderRadius: 1,
            fontSize: 'caption.fontSize',
            fontWeight: 'fontWeightMedium',
            flexDirection: seating ? 'column' : 'row',
            ...appearance,
            ...(seating && seat.type === 'Unavailable' && { borderStyle: 'dashed' }),
            '&.Mui-focusVisible': {
              outline: '2px solid',
              outlineColor: 'primary.main',
              outlineOffset: 2,
            },
          }}
        >
          {seat.label}
          {seating && (selected || current || occupied || seat.type === 'Staff') && (
            <Iconify icon={selected ? GlobalIcons.tick : 'mdi:account-outline'} width={15} />
          )}
          {seat.type === 'Unavailable' && <Iconify icon={GlobalIcons.cancel} width={12} />}
        </ButtonBase>
      );
      return tooltip ? (
        <CustomTooltip key={seat.position} title={tooltip} arrow describeChild>
          <Box component="span" sx={{ display: 'flex', flex: 1, minWidth: seatSize }}>
            {button}
          </Box>
        </CustomTooltip>
      ) : (
        button
      );
    });

  const content = (
    <>
      {!rows.length ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
          Enter valid seating dimensions to preview the layout.
        </Typography>
      ) : (
        <Scrollbar sx={{ maxWidth: 1 }}>
          <Stack
            spacing={1}
            sx={{
              mx: 'auto',
              width: 'fit-content',
              minWidth: Math.max(
                230,
                Math.max(...rows.map((row) => row.length)) * ((seating ? seatSize : 44) + 4) + 44
              ),
              maxWidth: '100%',
              p: 1.5,
              border: 1,
              borderColor: 'divider',
              borderRadius: 3,
              bgcolor: 'background.neutral',
            }}
          >
            <Box
              sx={{
                textAlign: 'center',
                px: 1,
                py: 0.5,
                border: 1,
                borderColor: 'divider',
                borderRadius: '16px 16px 4px 4px',
                bgcolor: 'background.paper',
              }}
            >
              <Typography variant="caption" color="text.secondary">
                Front of vehicle
              </Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              {(['Left', 'Right'] as const).map((side) => (
                <Stack
                  key={side}
                  spacing={0.5}
                  alignItems={side === 'Left' ? 'flex-start' : 'flex-end'}
                  sx={{ flex: 1, minHeight: 48 }}
                >
                  {definition.doorPosition === side && (
                    <Typography variant="caption">Door</Typography>
                  )}
                  {definition.driverPosition === side && (
                    <Typography
                      variant="caption"
                      sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
                    >
                      <Iconify icon="mdi:steering" width={18} /> Driver
                    </Typography>
                  )}
                </Stack>
              ))}
            </Stack>
            {rows.map((row, index) => (
              <Stack key={index} direction="row" spacing={0.5}>
                {index === rows.length - 1 && definition.lastRowSeats !== null ? (
                  renderSeats(row)
                ) : (
                  <>
                    <Stack direction="row" spacing={0.5} sx={{ flex: definition.leftSeats || 0 }}>
                      {renderSeats(row.slice(0, definition.leftSeats))}
                    </Stack>
                    <Box aria-label="Aisle" sx={{ width: 20, flexShrink: 0 }} />
                    <Stack direction="row" spacing={0.5} sx={{ flex: definition.rightSeats || 0 }}>
                      {renderSeats(row.slice(definition.leftSeats))}
                    </Stack>
                  </>
                )}
              </Stack>
            ))}
          </Stack>
        </Scrollbar>
      )}
      <Stack direction="row" spacing={1.5} useFlexGap flexWrap="wrap" sx={{ mt: 2 }}>
        {seating
          ? [
              { label: 'Available', style: palette.Passenger },
              { label: 'Assigned', style: palette.Staff },
              ...(seating.current
                ? [{ label: 'Current', style: { ...currentStyle, border: 2 } }]
                : []),
              { label: 'Selected', style: { ...selectedStyle, border: 2 } },
              { label: 'Staff', style: palette.Unavailable },
              { label: 'Unavailable', style: { ...palette.Unavailable, borderStyle: 'dashed' } },
            ].map(({ label, style }) => (
              <Stack key={label} direction="row" spacing={0.5} alignItems="center">
                <Box
                  sx={{
                    display: 'grid',
                    placeItems: 'center',
                    width: 14,
                    height: 14,
                    border: 1,
                    borderRadius: 0.5,
                    ...style,
                  }}
                >
                  {label === 'Staff' && <Iconify icon="mdi:account-outline" width={11} />}
                  {label === 'Unavailable' && <Iconify icon={GlobalIcons.cancel} width={10} />}
                </Box>
                <Typography variant="caption" color="text.secondary">
                  {label}
                </Typography>
              </Stack>
            ))
          : (Object.keys(palette) as SeatPositionType[]).map((type) => (
              <Stack key={type} direction="row" spacing={0.5} alignItems="center">
                <Box
                  sx={{ width: 14, height: 14, border: 1, borderRadius: 0.5, ...palette[type] }}
                />
                <Typography variant="caption" color="text.secondary">
                  {seatTypeLabel[type]}
                </Typography>
              </Stack>
            ))}
      </Stack>
      {!seating && (
        <Stack
          direction="row"
          useFlexGap
          flexWrap="wrap"
          spacing={2}
          sx={{ mt: 2, pt: 1.5, borderTop: 1, borderColor: 'divider' }}
        >
          <Typography variant="subtitle2">{capacity.physical} physical seats</Typography>
          <Typography variant="body2">{capacity.usable} usable</Typography>
          <Typography variant="body2">{capacity.staff} staff</Typography>
          <Typography variant="body2">{capacity.unavailable} unavailable</Typography>
        </Stack>
      )}
    </>
  );
  return embedded ? (
    content
  ) : (
    <FormSectionCard
      title="Layout Preview"
      icon="mdi:bus"
      descriptionTooltip="Preview the actual passenger positions. Select a seat to apply its configured type."
    >
      {content}
    </FormSectionCard>
  );
}
