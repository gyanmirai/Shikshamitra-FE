import type { ReactNode } from 'react';
import type { Theme } from '@mui/material/styles';
import type { SeatPositionType, SeatLayoutDefinition } from 'src/redux/transport/seat-layout-api';

import { useState, useEffect } from 'react';
import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { Box, Stack, ButtonBase, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

import SeatLayoutVehicleFrame from './seat-layout-vehicle-frame';
import { geometryError, seatLayoutRows, seatLayoutCapacity } from './seat-layout-model';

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
  registeredCapacity?: number;
  stabilizeWhileEditing?: boolean;
};

const previewHeight = 384;
const geometryUpdateDelay = 180;

function sameGeometry(left: SeatLayoutDefinition, right: SeatLayoutDefinition) {
  return (
    left.rows === right.rows &&
    left.leftSeats === right.leftSeats &&
    left.rightSeats === right.rightSeats &&
    left.lastRowSeats === right.lastRowSeats &&
    left.numbering === right.numbering &&
    left.driverPosition === right.driverPosition &&
    left.doorPosition === right.doorPosition
  );
}

const palette = {
  Passenger: {
    bgcolor: 'background.paper',
    borderColor: 'grey.500',
    color: 'text.primary',
    backgroundImage: (theme: Theme) =>
      `linear-gradient(${varAlpha(theme.vars.palette.info.mainChannel, 0.08)}, ${varAlpha(theme.vars.palette.info.mainChannel, 0.2)})`,
  },
  Staff: { bgcolor: 'success.lighter', borderColor: 'success.main', color: 'success.darker' },
  Unavailable: {
    bgcolor: 'action.disabledBackground',
    borderColor: 'divider',
    color: 'text.disabled',
  },
};

const seatTypeLabel: Record<SeatPositionType, string> = {
  Passenger: 'Student seat',
  Staff: 'Staff seat',
  Unavailable: 'Unavailable',
};

const currentStyle = {
  bgcolor: 'action.selected',
  borderColor: 'info.main',
  color: 'text.primary',
};
const selectedStyle = { bgcolor: 'info.darker', borderColor: 'info.main', color: 'info.lighter' };

export default function SeatLayoutPreview(props: Props) {
  const { stabilizeWhileEditing } = props;
  return stabilizeWhileEditing ? (
    <EditableSeatLayoutPreview {...props} />
  ) : (
    <SeatLayoutPreviewContent {...props} />
  );
}

function EditableSeatLayoutPreview(props: Props) {
  const { definition: draft } = props;
  const [lastValid, setLastValid] = useState(draft);
  const invalidGeometry = Boolean(geometryError(draft));
  const geometryChanged = !sameGeometry(lastValid, draft);

  // Keep the last valid bus mounted during transient number edits. Seat-type changes
  // remain immediate and rapid geometry changes share a single pending render.
  useEffect(() => {
    if (invalidGeometry || lastValid === draft) return undefined;
    if (!geometryChanged) {
      setLastValid(draft);
      return undefined;
    }
    const timeout = setTimeout(() => setLastValid(draft), geometryUpdateDelay);
    return () => clearTimeout(timeout);
  }, [draft, geometryChanged, invalidGeometry, lastValid]);

  return (
    <SeatLayoutPreviewContent
      {...props}
      definition={geometryChanged || invalidGeometry ? lastValid : draft}
      invalidDraft={invalidGeometry}
      updating={geometryChanged && !invalidGeometry}
    />
  );
}

function SeatLayoutPreviewContent({
  definition,
  onSeatClick,
  seating,
  embedded,
  registeredCapacity,
  stabilizeWhileEditing,
  updating = false,
  invalidDraft = false,
}: Props & { updating?: boolean; invalidDraft?: boolean }) {
  const previewReady = !updating && !invalidDraft;
  const rows = seatLayoutRows(definition);
  const capacity = seatLayoutCapacity(definition);
  const seatSize = seating?.seatSize ?? 32;
  const cushionHeight = seating ? Math.max(36, seatSize - 9) : seatSize - 9;
  const rowWidth = (count: number) => count * (seatSize + 3) - 3;
  const standardRowWidth =
    rows.length > 1 || definition.lastRowSeats === null
      ? rowWidth(definition.leftSeats + definition.rightSeats) + 29
      : 0;
  const vehicleWidth = Math.max(
    170,
    standardRowWidth + 20,
    rowWidth(definition.lastRowSeats ?? 0) + 20
  );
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
          onClick={
            onSeatClick && previewReady ? () => onSeatClick(seat.row, seat.position) : undefined
          }
          disabled={!onSeatClick || !selectable || !previewReady}
          sx={{
            flexShrink: 0,
            minWidth: seatSize,
            width: seatSize,
            minHeight: Math.max(seatSize - 4, cushionHeight),
            borderRadius: '4px',
            '&:not(.Mui-disabled):hover': { outline: '1px solid', outlineColor: 'primary.main' },
            '&.Mui-focusVisible': {
              outline: '2px solid',
              outlineColor: 'primary.main',
              outlineOffset: 1,
            },
          }}
        >
          <Box
            component="span"
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              isolation: 'isolate',
              width: 1,
              minHeight: cushionHeight,
              px: 0.25,
              pt: 0.25,
              pb: 0.625,
              border: selected || current ? 2 : 1,
              borderRadius: '6px 6px 4px 4px',
              fontSize: seat.label.length > 3 ? 10 : 12,
              lineHeight: 1,
              fontWeight: 'fontWeightSemiBold',
              flexDirection: seating ? 'column' : 'row',
              gap: 0.125,
              ...appearance,
              boxShadow: (theme) =>
                `inset 0 1px 0 ${varAlpha(theme.vars.palette.common.whiteChannel, 0.28)}, 0 1px 2px ${varAlpha(theme.vars.palette.grey['900Channel'], 0.28)}`,
              '&::before': {
                content: '""',
                position: 'absolute',
                bottom: 0,
                left: 1,
                right: 1,
                height: 4,
                borderRadius: '2px 2px 3px 3px',
                bgcolor: 'grey.600',
                opacity: 0.7,
                pointerEvents: 'none',
              },
              '&::after': {
                content: '""',
                position: 'absolute',
                inset: '6px 0 4px',
                borderLeft: '2px solid',
                borderRight: '2px solid',
                borderColor: 'grey.600',
                borderRadius: '2px',
                opacity: 0.65,
                pointerEvents: 'none',
              },
              ...(seating && seat.type === 'Unavailable' && { borderStyle: 'dashed' }),
            }}
          >
            {seat.label}
            {seating && (selected || current || occupied || seat.type === 'Staff') && (
              <Iconify
                icon={selected ? GlobalIcons.tick : 'mdi:account-outline'}
                width={11}
                aria-hidden
              />
            )}
            {seat.type === 'Unavailable' && (
              <Iconify icon={GlobalIcons.cancel} width={10} aria-hidden />
            )}
          </Box>
        </ButtonBase>
      );
      return tooltip ? (
        <CustomTooltip key={seat.position} title={tooltip} arrow describeChild>
          <Box component="span" sx={{ display: 'flex', flexShrink: 0, width: seatSize }}>
            {button}
          </Box>
        </CustomTooltip>
      ) : (
        button
      );
    });

  const content = (
    <>
      {registeredCapacity !== undefined && (
        <Stack
          direction="row"
          spacing={1.5}
          useFlexGap
          flexWrap="wrap"
          alignItems="center"
          sx={{ mb: 2, pb: 1.5, borderBottom: 1, borderColor: 'divider' }}
        >
          <Typography variant="body2">
            Registered capacity: <strong>{registeredCapacity}</strong>
          </Typography>
          <Typography variant="body2">
            Layout capacity: <strong>{previewReady ? capacity.physical : '—'}</strong>
          </Typography>
          <Label
            color={previewReady && registeredCapacity === capacity.physical ? 'success' : 'warning'}
          >
            {updating
              ? 'Updating preview'
              : invalidDraft
                ? 'Preview paused'
                : registeredCapacity === capacity.physical
                  ? 'Capacity matched'
                  : 'Capacity mismatch'}
          </Label>
        </Stack>
      )}
      {!rows.length ? (
        <Box
          sx={{
            display: 'grid',
            placeItems: 'center',
            minHeight: stabilizeWhileEditing ? previewHeight : undefined,
            py: 5,
            textAlign: 'center',
          }}
        >
          <Typography variant="body2" color="text.secondary">
            Enter valid seating dimensions to preview the layout.
          </Typography>
        </Box>
      ) : (
        <SeatLayoutVehicleFrame
          definition={definition}
          width={vehicleWidth}
          viewportHeight={stabilizeWhileEditing ? previewHeight : undefined}
        >
          {rows.map((row, index) => (
            <Stack key={index} direction="row" gap="3px" justifyContent="center">
              {index === rows.length - 1 && definition.lastRowSeats !== null ? (
                renderSeats(row)
              ) : (
                <>
                  {definition.leftSeats > 0 && (
                    <Stack direction="row" gap="3px" sx={{ flexShrink: 0 }}>
                      {renderSeats(row.slice(0, definition.leftSeats))}
                    </Stack>
                  )}
                  <Box
                    aria-label="Aisle"
                    sx={{
                      minWidth: 26,
                      flex: 1,
                    }}
                  />
                  {definition.rightSeats > 0 && (
                    <Stack direction="row" gap="3px" sx={{ flexShrink: 0 }}>
                      {renderSeats(row.slice(definition.leftSeats))}
                    </Stack>
                  )}
                </>
              )}
            </Stack>
          ))}
        </SeatLayoutVehicleFrame>
      )}
      {stabilizeWhileEditing && (
        <Box sx={{ minHeight: 36, textAlign: 'center' }}>
          {invalidDraft && rows.length > 0 && (
            <Typography variant="caption" color="text.secondary" role="status">
              Enter valid seating dimensions to update the preview. Showing the last valid layout.
            </Typography>
          )}
        </Box>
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
  const preview = stabilizeWhileEditing ? (
    <FormBusyRegion busy={updating} label="Updating layout preview…">
      {content}
    </FormBusyRegion>
  ) : (
    content
  );
  return embedded ? (
    preview
  ) : (
    <FormSectionCard
      title={registeredCapacity === undefined ? 'Layout Preview' : 'Seat Layout Preview'}
      icon="mdi:bus"
      descriptionTooltip="Preview the actual seat positions. Select a seat to apply its configured type."
    >
      {preview}
    </FormSectionCard>
  );
}
