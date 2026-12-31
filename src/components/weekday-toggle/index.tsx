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
  onClick: () => void;
};

export default function WeekdayToggle({ dayName, selected, disabled, error, onClick }: Props) {
  const button = (
    <ToggleButton
      type="button"
      value={dayName}
      selected={selected}
      onClick={onClick}
      disabled={disabled}
      aria-label={dayName}
      sx={(theme) => ({
        width: 44,
        height: 44,
        flexShrink: 0,
        p: 0,
        borderRadius: '50%',
        fontSize: theme.typography.body2.fontSize,
        fontWeight: 600,
        border: 1,
        borderColor: error ? 'error.main' : 'transparent',
        bgcolor: 'background.neutral',
        color: 'text.secondary',
        '&:hover': { bgcolor: 'action.hover' },
        '&.Mui-selected': {
          bgcolor: varAlpha(theme.vars.palette.primary.mainChannel, 0.14),
          color: 'primary.dark',
          borderColor: error ? 'error.main' : 'transparent',
          ...theme.applyStyles('dark', {
            bgcolor: varAlpha(theme.vars.palette.primary.mainChannel, 0.2),
            color: 'primary.light',
          }),
          '&:hover': {
            bgcolor: varAlpha(theme.vars.palette.primary.mainChannel, 0.22),
          },
        },
        '&.Mui-disabled': {
          bgcolor: 'background.neutral',
          color: 'text.disabled',
          borderColor: 'transparent',
        },
        '&.Mui-selected.Mui-disabled': {
          bgcolor: varAlpha(theme.vars.palette.primary.mainChannel, 0.1),
          color: 'text.disabled',
        },
        '&:focus-visible': {
          outline: '2px solid',
          outlineColor: 'primary.main',
          outlineOffset: 2,
        },
      })}
    >
      {dayName[0]}
    </ToggleButton>
  );

  return (
    <CustomTooltip title={dayName} describeChild placement="top">
      {disabled ? <span style={{ display: 'inline-flex' }}>{button}</span> : button}
    </CustomTooltip>
  );
}
