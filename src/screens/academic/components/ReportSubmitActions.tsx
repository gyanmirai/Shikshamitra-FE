import { Grid, Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';

type Props = {
  setSubmitType: (action: 'preview' | 'export') => void;
  isExportCreating: boolean;
};

export const ReportSubmitActions = ({ setSubmitType, isExportCreating }: Props) => (
  <Grid size={12} display="flex" justifyContent="flex-end" gap={1}>
    <Button
      startIcon={<Iconify icon="mdi:eye-outline" />}
      variant="outlined"
      size="small"
      type="submit"
      onClick={() => setSubmitType('preview')}
    >
      Preview
    </Button>
    <Button
      startIcon={<Iconify icon="mdi:tray-arrow-down" />}
      variant="contained"
      size="small"
      type="submit"
      loading={isExportCreating}
      onClick={() => setSubmitType('export')}
    >
      Queue Export
    </Button>
  </Grid>
);
