import { ToggleButton } from '@mui/material';

interface Props {
  label: string;
  selected: boolean;
  disabled?: boolean;
  error?: boolean;
  onClick: () => void;
}

export default function ActiveDayButton({ label, selected, disabled, error, onClick }: Props) {
  return (
    <ToggleButton
      value={label}
      selected={selected}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={`${label}: ${selected ? 'active' : 'inactive'}`}
      sx={(theme) => ({
        width: 40,
        height: 40,
        flexShrink: 0,
        p: 0,
        position: 'relative',
        borderRadius: '50%',
        fontSize: '0.6875rem',
        fontWeight: selected ? 700 : 600,
        border: 1,
        borderColor: error ? 'error.main' : 'grey.600',
        textTransform: 'none',
        bgcolor: 'transparent',
        color: 'text.secondary',
        '&::after': {
          content: '""',
          position: 'absolute',
          inset: -2,
          borderRadius: '50%',
        },
        '&.Mui-selected, &.Mui-selected:hover': {
          bgcolor: 'background.default',
          color: 'text.primary',
          borderWidth: 2,
          borderColor: error ? 'error.main' : 'text.primary',
          ...theme.applyStyles('dark', {
            borderColor: error ? 'error.main' : 'grey.300',
          }),
        },
        '&.Mui-selected.Mui-disabled': {
          bgcolor: 'action.disabledBackground',
          color: 'action.disabled',
          borderColor: 'divider',
        },
        '&:focus-visible': {
          outline: '2px solid',
          outlineColor: 'text.primary',
          outlineOffset: 2,
        },
      })}
    >
      {label}
    </ToggleButton>
  );
}
