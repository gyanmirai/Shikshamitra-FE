import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Chip, Button } from '@mui/material';
import SubmitButton from 'src/components/submit-button';

const settingsFooterSx = {
  flexShrink: 0,
  display: 'flex',
  justifyContent: 'flex-end',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 1,
  borderTop: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
  px: { xs: 1.5, sm: 2 },
  pt: 1,
  pb: 'max(8px, env(safe-area-inset-bottom, 0px))',
};

interface Props {
  busy: boolean;
  dirty: boolean;
  onReset?: () => void;
}

export function EsiSettingsFooter({ busy, dirty, onReset }: Props) {
  return (
    <Box component="footer" role="group" aria-label="ESIC form actions" sx={settingsFooterSx}>
      {dirty && (
        <Chip
          size="small"
          color="warning"
          variant="soft"
          role="status"
          label="Unsaved changes"
          sx={{ mr: 'auto' }}
        />
      )}
      <Button
        type="button"
        size="small"
        variant="outlined"
        startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
        disabled={busy || !onReset}
        onClick={onReset}
      >
        Cancel
      </Button>
      <SubmitButton
        buttonText="Save"
        loading={busy}
        disabled={busy || !dirty || !onReset}
        startIcon={<Iconify icon={GlobalIcons.submit} width={18} />}
      />
    </Box>
  );
}
