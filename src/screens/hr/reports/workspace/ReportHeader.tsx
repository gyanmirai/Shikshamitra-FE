import { useRouter } from 'src/routes/hooks';
import { RouterLink } from 'src/routes/components';
import { hrReportPaths } from 'src/constants/hr-report-paths';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Stack, Button, Skeleton, Typography } from '@mui/material';

const titles = {
  history: 'Reports',
  templates: 'Report templates',
  choose: 'Choose report template',
  generate: 'Report options',
  design: 'Create template',
  result: 'Generated report',
};

export type ReportView = keyof typeof titles;

export function ReportLoading({ view }: { view: 'design' | 'generate' | 'result' }) {
  const design = view === 'design';
  const fields = design
    ? ['Template name', 'Dataset', 'Visibility']
    : view === 'generate'
      ? ['Period and staff']
      : ['Period', 'Staff', 'Departments'];
  return (
    <Stack
      spacing={2}
      aria-busy="true"
      aria-label={design ? 'Loading report template' : `Loading ${titles[view].toLowerCase()}`}
    >
      {!design && <Skeleton width="35%" height={32} />}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { md: design ? '2fr 1fr 1fr' : 'repeat(3, 1fr)' },
          gap: 2,
        }}
      >
        {fields.map((field) => (
          <Box key={field}>
            <Typography variant="body2" color="text.secondary">
              {field}
            </Typography>
            <Skeleton variant="rounded" height={40} />
          </Box>
        ))}
      </Box>
      {design && <Typography variant="subtitle2">Report layout</Typography>}
      <Box sx={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 1 }}>
        {Array.from({ length: 9 }, (_, index) => (
          <Skeleton key={index} height={28} variant="rounded" />
        ))}
      </Box>
    </Stack>
  );
}

type ReportHeaderProps = {
  view: ReportView;
  editing: boolean;
  canView: boolean;
  canDesign: boolean;
  chooserHref: string;
  backHref: string;
};

export function ReportHeader({
  view,
  editing,
  canView,
  canDesign,
  chooserHref,
  backHref,
}: ReportHeaderProps) {
  const router = useRouter();
  const isDesign = view === 'design';
  const templateArea = view === 'templates' || isDesign;
  const title = isDesign && editing ? 'Edit template' : titles[view];
  return (
    <CustomBreadcrumbs
      heading={title}
      description={
        templateArea
          ? 'Create and maintain reusable report templates.'
          : view === 'choose'
            ? 'Step 1 of 2: choose a template for this report.'
            : view === 'generate'
              ? 'Step 2 of 2: choose the period and staff, then generate your report.'
              : 'Generate reports and reopen captured results.'
      }
      links={[
        ...(view === 'history'
          ? []
          : [
              {
                name: 'Reports',
                href: hrReportPaths.history,
              },
            ]),
        ...(isDesign ? [{ name: 'Report templates', href: hrReportPaths.library }] : []),
        ...(view === 'generate' ? [{ name: 'Choose template', href: chooserHref }] : []),
        { name: title },
      ]}
      isBack={!['history', 'templates'].includes(view)}
      onBack={() => router.push(backHref)}
      action={
        view === 'history' && canView ? (
          <Button
            component={RouterLink}
            href={hrReportPaths.choose}
            variant="contained"
            size="small"
          >
            Generate report
          </Button>
        ) : view === 'templates' && canView && canDesign ? (
          <Button
            component={RouterLink}
            href={hrReportPaths.design()}
            variant="contained"
            size="small"
          >
            Create template
          </Button>
        ) : null
      }
      sx={{ px: 1 }}
    />
  );
}
