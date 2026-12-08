import { Typography } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { FormSectionCard } from 'src/components/form-section-card';

export default function LegacyReportUnavailable() {
  return (
    <FormSectionCard title="Report Availability" icon={GlobalIcons.report}>
      <Typography variant="body2">Preview and export are unavailable for this report.</Typography>
      <Typography variant="body2" color="text.secondary">
        Choose another report from the catalog.
      </Typography>
    </FormSectionCard>
  );
}
