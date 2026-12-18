import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { Iconify } from 'src/components/iconify';
import Typography from '@mui/material/Typography';

interface ManualEditorToolbarProps {
  assigned: number;
  total: number;
  unallocated: number;
  canUndo: boolean;
  canRedo: boolean;
  isReadOnly: boolean;
  onAutoArrange: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
}

export function ManualEditorToolbar({
  assigned,
  total,
  unallocated,
  canUndo,
  canRedo,
  isReadOnly,
  onAutoArrange,
  onUndo,
  onRedo,
  onClear,
}: ManualEditorToolbarProps) {
  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      alignItems={{ xs: 'stretch', md: 'center' }}
      justifyContent="space-between"
      spacing={1}
      sx={{ p: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}
    >
      <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
        <Typography
          variant="body2"
          color="text.secondary"
          aria-live="polite"
          sx={{ px: 1, py: 0.5, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
        >
          {assigned} of {total} students assigned
        </Typography>
        {unallocated > 0 && (
          <Alert
            severity="warning"
            sx={{
              py: 0,
              px: 0.5,
              alignItems: 'center',
              '& .MuiAlert-icon': { py: 0.5 },
              '& .MuiAlert-message': { py: 0.5 },
            }}
          >
            {unallocated} student{unallocated === 1 ? '' : 's'} need seats
          </Alert>
        )}
      </Stack>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Button
          size="small"
          variant="outlined"
          startIcon={<Iconify icon="mdi:auto-fix" />}
          disabled={isReadOnly || total === 0}
          onClick={onAutoArrange}
        >
          Auto-arrange all
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<Iconify icon="mdi:undo" />}
          disabled={isReadOnly || !canUndo}
          onClick={onUndo}
        >
          Undo
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<Iconify icon="mdi:redo" />}
          disabled={isReadOnly || !canRedo}
          onClick={onRedo}
        >
          Redo
        </Button>
        <Button
          size="small"
          color="error"
          variant="outlined"
          startIcon={<Iconify icon="mdi:trash-can-outline" />}
          disabled={isReadOnly || assigned === 0}
          onClick={onClear}
        >
          Clear placements
        </Button>
      </Stack>
    </Stack>
  );
}
