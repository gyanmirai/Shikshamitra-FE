import { useRouter } from 'src/routes/hooks';
import { RouterLink } from 'src/routes/components';
import { Button } from '@mui/material';
import { hrReportPaths } from 'src/constants/hr-report-paths';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

const titles = {
  history: 'Reports',
  templates: 'Report templates',
  choose: 'Choose report template',
  generate: 'Report options',
  design: 'Create template',
  result: 'Generated report',
};

export type ReportView = keyof typeof titles;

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
