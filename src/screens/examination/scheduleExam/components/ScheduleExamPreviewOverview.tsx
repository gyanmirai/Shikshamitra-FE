import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Divider, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';
import { DetailGrid, DetailField } from 'src/components/detail-view';

type OverviewProps = {
  className: string;
  createdBy: string;
  divisions: string[];
  examType: string;
  gradingScale: string;
};

type StatusSummaryProps = {
  issueCount: number;
  subjectCount: number;
  warningCount: number;
};

export function ScheduleExamPreviewOverview({
  className,
  createdBy,
  divisions,
  examType,
  gradingScale,
}: OverviewProps) {
  const items = [
    { label: 'Exam type', value: examType },
    { label: 'Class', value: className },
    { label: 'Divisions', value: divisions.length ? divisions.join(', ') : '-' },
    { label: 'Grading scale', value: gradingScale },
    { label: 'Created by', value: createdBy },
  ];

  return (
    <FormSectionCard
      title="Exam Overview"
      icon={GlobalIcons.notebook}
      titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
      descriptionTooltip="Exam type, academic scope, grading scale, and creator."
      sx={{ boxShadow: 'none', containerType: 'inline-size' }}
    >
      <DetailGrid desktopColumns={2}>
        {items.map((item) => (
          <DetailField
            key={item.label}
            label={item.label}
            value={item.value}
            labelAppearance="standard"
          />
        ))}
      </DetailGrid>
    </FormSectionCard>
  );
}

const summaryItems = ({ issueCount, subjectCount, warningCount }: StatusSummaryProps) => [
  {
    icon: GlobalIcons.notebook,
    label: 'Subjects',
    value: subjectCount,
  },
  {
    icon: GlobalIcons.info,
    label: 'Schedule issues',
    value: issueCount,
  },
  {
    icon: GlobalIcons.bell,
    label: 'Schedule warnings',
    value: warningCount,
  },
];

export function ScheduleExamStatusSummary({
  issueCount,
  subjectCount,
  warningCount,
}: StatusSummaryProps) {
  const items = summaryItems({ issueCount, subjectCount, warningCount });

  return (
    <Box
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        bgcolor: 'background.paper',
        overflow: 'hidden',
      }}
    >
      <Stack direction="row" divider={<Divider orientation="vertical" flexItem />}>
        {items.map((item) => (
          <Stack
            key={item.label}
            direction={{ xs: 'column', sm: 'row' }}
            alignItems="center"
            justifyContent="center"
            spacing={0.5}
            sx={{ flex: 1, minWidth: 0, p: 1.5 }}
          >
            <Iconify
              icon={item.icon}
              width={16}
              height={16}
              sx={{ color: 'text.secondary', flexShrink: 0 }}
            />
            <Typography variant="body2" sx={{ textAlign: 'center' }}>
              <strong>{item.value}</strong>{' '}
              {item.value === 1 ? item.label.slice(0, -1) : item.label}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}
