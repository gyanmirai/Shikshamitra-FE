import type { LessonLogPeriod } from 'src/redux/academicAPI/CurriculumManagementApi/LessonPlanApi/lesson-log-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, List, Stack, Button, ListItem, Typography } from '@mui/material';

import { periodTime, periodLabel, periodClassName } from '../lessonLogPeriodDisplay';

type Props = {
  periods: LessonLogPeriod[];
  canAdd: boolean;
  refreshing: boolean;
  onLog: (period: LessonLogPeriod) => void;
};

export function LessonLogPeriodList({ periods, canAdd, refreshing, onLog }: Props) {
  return (
    <List aria-label="Teaching periods" disablePadding sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}>
      {periods.map((period, index) => {
        const subject = period.subjectName || 'Assigned subject';
        const eligible = period.canLog && !period.isLogged;
        return (
          <ListItem
            key={JSON.stringify(period.key)}
            divider={index < periods.length - 1}
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(130px, 0.6fr) minmax(0, 1fr) auto' },
              gap: { xs: 1, sm: 2 },
              px: { xs: 1.5, sm: 2 },
              py: 1.5,
            }}
          >
            <Box>
              <Typography variant="subtitle2">{periodLabel(period)}</Typography>
              <Typography variant="body2" color="text.secondary">{periodTime(period)}</Typography>
            </Box>
            <Box sx={{ overflowWrap: 'anywhere' }}>
              <Typography variant="subtitle2">{subject}</Typography>
              <Typography variant="body2" color="text.secondary">
                {periodClassName(period)}
                {period.isSubstitution && ' · Substitution'}
              </Typography>
            </Box>
            <Stack direction="row" alignItems="center" spacing={1.5} useFlexGap flexWrap="wrap">
              {period.isLogged && <Label color="success">Logged</Label>}
              {!period.isLogged && !period.canLog && (
                <Typography variant="body2" color="text.secondary">Available after the period ends</Typography>
              )}
              {eligible && !canAdd && <Label>Ready to log</Label>}
              {eligible && canAdd && (
                <Button
                  variant="outlined"
                  color="inherit"
                  disabled={refreshing}
                  aria-label={`Log ${periodLabel(period).toLowerCase()}, ${subject}, ${periodClassName(period)}`}
                  startIcon={<Iconify icon={GlobalIcons.notebook} />}
                  onClick={() => onLog(period)}
                >
                  Log lesson
                </Button>
              )}
            </Stack>
          </ListItem>
        );
      })}
    </List>
  );
}
