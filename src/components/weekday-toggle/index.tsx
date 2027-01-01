import { varAlpha } from 'src/theme/styles';
import { ToggleButton } from '@mui/material';
import CustomTooltip from 'src/components/custom-tooltip';

// Sunday-first to match JavaScript day numbers and Transport's schedule contract.
export const weekdayNames = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

type Props = {
  dayName: (typeof weekdayNames)[number];
  selected: boolean;
  disabled?: boolean;
  error?: boolean;
  compact?: boolean;
  onClick: () => void;
};

export default function WeekdayToggle({
  dayName,
  selected,
  disabled,
  error,
  compact,
  onClick,
}: Props) {
  const button = (
    <ToggleButton
      type="button"
      value={dayName}
      selected={selected}
      onClick={onClick}
      disabled={disabled}
      aria-label={dayName}
      sx={(theme) => {
        const surface = '& > [data-slot="weekday-label"]';
        const errorBorder = error ? 'error.main' : 'transparent';
        const restingSurface = { bgcolor: 'background.neutral', borderColor: errorBorder };
        const surfaceStyles = (style: { bgcolor: string; borderColor?: string }) =>
          compact ? { bgcolor: 'transparent', [surface]: style } : style;

        return {
          width: 44,
          height: 44,
          flexShrink: 0,
          p: 0,
          borderRadius: compact ? 2 : '50%',
          fontSize: compact ? theme.typography.caption.fontSize : theme.typography.body2.fontSize,
          fontWeight: 600,
          color: 'text.secondary',
          // Use the smaller surface inside the compact button's unchanged 44px hit target.
          ...(compact
            ? {
                border: 0,
                bgcolor: 'transparent',
                [surface]: {
                  width: 38,
                  height: 30,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 2,
                  border: 1,
                  ...restingSurface,
                },
              }
            : { border: 1, ...restingSurface }),
          '&:hover': surfaceStyles({ bgcolor: 'action.hover' }),
          '&.Mui-selected': {
            ...surfaceStyles({
              bgcolor: varAlpha(theme.vars.palette.primary.mainChannel, 0.14),
              borderColor: compact && !error ? 'currentColor' : errorBorder,
            }),
            ...(compact && { boxShadow: 'none' }),
            color: 'primary.dark',
            ...theme.applyStyles('dark', {
              ...surfaceStyles({ bgcolor: varAlpha(theme.vars.palette.primary.mainChannel, 0.2) }),
              color: 'primary.light',
            }),
            '&:hover': surfaceStyles({
              bgcolor: varAlpha(theme.vars.palette.primary.mainChannel, 0.22),
            }),
          },
          '&.Mui-disabled': {
            ...surfaceStyles({ bgcolor: 'background.neutral', borderColor: 'transparent' }),
            ...(compact && { border: 0 }),
            color: 'text.disabled',
          },
          '&.Mui-selected.Mui-disabled': {
            ...surfaceStyles({ bgcolor: varAlpha(theme.vars.palette.primary.mainChannel, 0.1) }),
            color: 'text.disabled',
          },
          '&:focus-visible': {
            outline: '2px solid',
            outlineColor: 'primary.main',
            outlineOffset: 2,
          },
        };
      }}
    >
      {compact ? <span data-slot="weekday-label">{dayName[0]}</span> : dayName[0]}
    </ToggleButton>
  );

  return (
    <CustomTooltip title={dayName} describeChild placement="top">
      {disabled ? <span style={{ display: 'inline-flex' }}>{button}</span> : button}
    </CustomTooltip>
  );
}
