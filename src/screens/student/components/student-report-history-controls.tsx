import type { ReactNode } from 'react';

import { Card, Stack } from '@mui/material';
import CustomSelect from 'src/components/custom-select';

const allReportTypes = '__all__';

type ReportTypeFilter = {
  value?: string | null;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
};

export default function StudentReportHistoryControls({
  reportType,
  actions,
}: {
  reportType?: ReportTypeFilter;
  actions?: ReactNode;
}) {
  if (!reportType && !actions) return null;

  return (
    <Card
      component="section"
      aria-label="Report history controls"
      variant="outlined"
      sx={{ p: 1, flexShrink: 0 }}
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
        {reportType && (
          <CustomSelect
            name="historyReportType"
            size="small"
            label="Report type"
            value={reportType.value || allReportTypes}
            options={[{ value: allReportTypes, label: 'All report types' }, ...reportType.options]}
            formControlProps={{ sx: { width: { xs: '100%', sm: 245 }, minWidth: 0 } }}
            onChange={(value) => {
              if (typeof value === 'string') {
                reportType.onChange(value === allReportTypes ? '' : value);
              }
            }}
          />
        )}
        {actions && (
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            flexWrap="wrap"
            justifyContent="flex-end"
            sx={{ flex: 1 }}
          >
            {actions}
          </Stack>
        )}
      </Stack>
    </Card>
  );
}
