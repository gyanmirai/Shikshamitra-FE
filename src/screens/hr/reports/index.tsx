'use client';

import { Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { RouterLink } from 'src/routes/components';
import { hrReportPaths } from 'src/constants/hr-report-paths';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { Box, Alert, Stack, Button, LinearProgress } from '@mui/material';
import {
  useGetReportingLibraryQuery,
  useGetReportingCatalogueQuery,
} from 'src/redux/hr/hrReportingWorkspaceApi';

import { ReportLibrary } from './workspace/ReportLibrary';
import { reportError } from './reporting-workspace-utils';
import { ReportHeader, ReportLoading } from './workspace/ReportHeader';
import { useHrReportPermissions } from './hooks/useHrReportPermissions';

import type { ReportView } from './workspace/ReportHeader';

const loadingReportView = () => <LinearProgress aria-label="Loading report view" />;
const ReportGenerate = dynamic(
  () => import('./workspace/ReportGenerate').then((m) => m.ReportGenerate),
  { loading: () => <ReportLoading view="generate" /> }
);
const ReportDesigner = dynamic(() =>
  import('./workspace/ReportDesigner').then((m) => m.ReportDesigner)
);
const ReportHistory = dynamic(
  () => import('./workspace/ReportHistory').then((m) => m.ReportHistory),
  { loading: loadingReportView }
);
const ReportRunResult = dynamic(
  () => import('./workspace/ReportRunResult').then((m) => m.ReportRunResult),
  { loading: () => <ReportLoading view="result" /> }
);

type ReportsScreenProps = {
  view?: ReportView;
  templateId?: string;
  runId?: string;
};

function reportSelection(isDesign: boolean, templateId: string | undefined, copyId: string | null) {
  const copyFrom = isDesign && !templateId ? copyId : null;
  if (!templateId) return { copyFrom, selectedId: copyFrom, hasTemplateSelection: !!copyFrom };
  try {
    return { copyFrom, selectedId: decodeURIComponent(templateId), hasTemplateSelection: true };
  } catch {
    // Invalid links must never open a blank template with create access.
    return { copyFrom, selectedId: null, hasTemplateSelection: true };
  }
}

function ReportingWorkspace({ view = 'history', templateId, runId }: ReportsScreenProps) {
  const query = useSearchParams();
  const permissions = useHrReportPermissions();
  const canDesign = permissions.canBuild || permissions.canManageTemplates;
  const isDesign = view === 'design';
  const needsCatalogue = view === 'generate' || (isDesign && canDesign);
  const needsLibrary = view === 'templates' || view === 'choose' || needsCatalogue;
  const {
    currentData: datasets,
    error: catalogueError,
    isFetching: fetchingCatalogue,
    refetch: refetchCatalogue,
  } = useGetReportingCatalogueQuery(undefined, {
    skip: !permissions.canView || !needsCatalogue,
  });
  const {
    currentData: templates,
    error: libraryError,
    isFetching: fetchingLibrary,
    refetch: refetchLibrary,
  } = useGetReportingLibraryQuery(
    { edit: isDesign || view === 'templates' },
    { skip: !permissions.canView || !needsLibrary }
  );
  const { copyFrom, selectedId, hasTemplateSelection } = reportSelection(
    isDesign,
    templateId,
    query.get('copyFrom')
  );
  const template = templates?.find((item) => item.id === selectedId);
  const error = (needsCatalogue && catalogueError) || (needsLibrary && libraryError);
  const loading =
    (needsCatalogue && fetchingCatalogue && !datasets) ||
    (needsLibrary && fetchingLibrary && !templates);
  const chooserHref = `${hrReportPaths.choose}${query.size ? `?${query}` : ''}`;
  const backHref = isDesign
    ? hrReportPaths.library
    : view === 'generate'
      ? chooserHref
      : hrReportPaths.history;

  const header = (
    <ReportHeader
      view={view}
      editing={!!templateId}
      canView={permissions.canView}
      canDesign={canDesign}
      chooserHref={chooserHref}
      backHref={backHref}
    />
  );

  if (
    isDesign &&
    permissions.canView &&
    canDesign &&
    datasets?.length &&
    (!hasTemplateSelection || template) &&
    !loading &&
    !error &&
    (!template || copyFrom || template.canEdit)
  ) {
    return (
      <Suspense
        fallback={
          <>
            {header}
            <Box sx={{ p: 1 }}>
              <ReportLoading view="design" />
            </Box>
          </>
        }
      >
        <ReportDesigner
          key={`${selectedId || 'new'}-${!!copyFrom}`}
          datasets={datasets}
          template={template}
          copy={!!copyFrom}
        />
      </Suspense>
    );
  }

  let content;
  if (!permissions.canView) {
    content = (
      <HrNotice role="alert" severity="info">
        Report access is required to open this workspace.
      </HrNotice>
    );
  } else if (error) {
    content = (
      <Alert
        severity="error"
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => {
              if (needsCatalogue) refetchCatalogue();
              if (needsLibrary) refetchLibrary();
            }}
          >
            Retry
          </Button>
        }
      >
        {reportError(error)}
      </Alert>
    );
  } else if (view === 'templates' || view === 'choose') {
    content = (
      <ReportLibrary
        templates={templates ?? []}
        loading={fetchingLibrary && !templates}
        purpose={view === 'choose' ? 'choose' : 'manage'}
      />
    );
  } else if (loading) {
    content = <ReportLoading view={isDesign ? 'design' : 'generate'} />;
  } else if (view === 'history') {
    content = <ReportHistory />;
  } else if (view === 'result' && runId) {
    content = <ReportRunResult key={runId} id={runId} />;
  } else if (view === 'generate' && template && template.publishedRevision > 0) {
    content = (
      <ReportGenerate
        key={template.id}
        template={template}
        dataset={datasets?.find((dataset) => dataset.id === template.definition.dataSource)}
        backHref={chooserHref}
      />
    );
  } else {
    content = (
      <Alert
        severity="warning"
        action={
          <Button component={RouterLink} href={backHref} color="inherit" size="small">
            {isDesign ? 'Back to templates' : 'Choose another template'}
          </Button>
        }
      >
        {isDesign && !canDesign
          ? 'Template design access is required.'
          : isDesign && template && !copyFrom && !template.canEdit
            ? 'Choose Customize a copy to edit this template.'
            : 'This template is unavailable or outside your access.'}
      </Alert>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0 }}>
      {header}
      <Stack spacing={1} sx={{ p: 1, flex: 1, minHeight: 0 }}>
        {content}
      </Stack>
    </Box>
  );
}

export default function ReportsScreen(props: ReportsScreenProps) {
  return (
    <Suspense fallback={<LinearProgress aria-label="Loading HR reports" />}>
      <ReportingWorkspace {...props} />
    </Suspense>
  );
}
