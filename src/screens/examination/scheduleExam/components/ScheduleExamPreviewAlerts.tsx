import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Stack, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

type PlanningIssue = {
  description?: string;
  id: string;
  severity: string;
  title: string;
};

type Readiness = {
  blocking: PlanningIssue[];
  warnings: PlanningIssue[];
};

type ScheduleExamPreviewAlertsProps = {
  readiness: Readiness | null;
  warningCount: number;
};

export function ScheduleExamPreviewAlerts({
  readiness,
  warningCount,
}: ScheduleExamPreviewAlertsProps) {
  const visibleIssues = readiness
    ? [...readiness.blocking, ...(warningCount > 0 ? readiness.warnings : [])]
    : [];

  if (!visibleIssues.length) return null;

  return (
    <FormSectionCard
      title="Readiness Issues"
      icon={GlobalIcons.bell}
      titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
      descriptionTooltip="Exam schedule checks and warnings that may require attention."
      sx={{ boxShadow: 'none' }}
    >
      <Stack component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {visibleIssues.map((issue) => {
          const isBlocking = issue.severity === 'blocking';

          return (
            <Box
              component="li"
              key={issue.id}
              sx={{
                py: 1,
                '&:not(:last-child)': { borderBottom: '1px solid', borderColor: 'divider' },
                '&:last-child': { pb: 0 },
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {issue.title}
                </Typography>
                <Label color={isBlocking ? 'error' : 'warning'}>
                  {isBlocking ? 'Issue' : 'Warning'}
                </Label>
              </Stack>
              {issue.description && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                  sx={{ mt: 0.5 }}
                >
                  {issue.description}
                </Typography>
              )}
            </Box>
          );
        })}
      </Stack>
    </FormSectionCard>
  );
}
