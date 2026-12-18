'use client';

import type { RootState } from 'src/redux/store';
import type { AcademicYear } from 'src/types/school';
import type {
  TransportReportJob,
  TransportReportScope,
  TransportReportRequest,
} from 'src/redux/transport/report-workspace-api';

import { useSelector } from 'react-redux';
import { useState, useEffect } from 'react';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import CommonReport from 'src/components/common-report';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Box, Stack, Button, Typography, CircularProgress } from '@mui/material';
import { transportPaths, transportReportPermissions } from 'src/constants/transport-menu';
import { useGetTransportReportWorkspaceOptionsQuery } from 'src/redux/transport/report-workspace-api';

import { useReportQueue } from './use-report-queue';
import TransportReportFilters from './report-filters';
import TransportReportHistory from './report-history';
import TransportReportPreview from './report-preview';
import {
  reportCategories,
  reportPickerHref,
  selectedReportId,
  reportHistoryHref,
  readPickerRequest,
  isReportAccessError,
} from './report-model';

export default function TransportReportWorkspace() {
  const owner = useSelector(
    (state: RootState) =>
      `${state.auth.sessionContext?.tenantId ?? ''}:${state.auth.user?.sub ?? ''}`
  );
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const scope = {
    academicYearId: currentYear?.id ?? '',
  };

  return (
    <ReportWorkspace
      key={`${owner}:${scope.academicYearId}`}
      owner={owner}
      scope={scope}
      year={currentYear}
      scopeLabel={currentYear?.name ?? ''}
      canAdd={hasGrantedPermission(permissions, transportReportPermissions.generate)}
    />
  );
}

function ReportWorkspace({
  owner,
  scope,
  year,
  scopeLabel,
  canAdd,
}: {
  owner: string;
  scope: TransportReportScope;
  year: Partial<AcademicYear>;
  scopeLabel: string;
  canAdd: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const pickerOpen = params.get('view') === 'picker' || params.has('reportKey');
  const selectedId = selectedReportId(params);
  const [recentJob, setRecentJob] = useState<TransportReportJob | null>(null);
  const [previewRequest, setPreviewRequest] = useState<TransportReportRequest | null>(null);
  const [openingHistory, setOpeningHistory] = useState(false);
  const hasScope = Boolean(scope.academicYearId);
  const options = useGetTransportReportWorkspaceOptionsQuery(
    { owner, ...scope },
    {
      skip: !hasScope,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
    }
  );
  const catalogDenied = isReportAccessError(options.error);
  const catalog = options.isError ? undefined : options.currentData;
  const definitions = catalog?.reportTypes ?? [];
  const canPreview = definitions.length > 0;
  const canGenerate = Boolean(canAdd && catalog?.canGenerate);
  const activePreview =
    pickerOpen &&
    previewRequest &&
    definitions.some(({ id }) => id === previewRequest.reportType) &&
    previewRequest.reportType === selectedId
      ? previewRequest
      : null;
  const historyHref = reportHistoryHref(pathname, params.toString());
  const pickerHref = reportPickerHref(pathname, params.toString());
  const pickerTitle = canGenerate ? 'Generate Report' : 'Preview Report';

  useEffect(() => {
    if (!pickerOpen) {
      setOpeningHistory(false);
      setPreviewRequest(null);
    }
  }, [pickerOpen]);

  const { queueReport, isQueueing } = useReportQueue({
    owner,
    scope,
    enabled: pickerOpen && canGenerate,
    onQueued: (job) => {
      setRecentJob(job);
      setOpeningHistory(true);
      router.replace(reportHistoryHref(pathname, params.toString(), true), { scroll: false });
    },
  });
  const queueBusy = isQueueing || (pickerOpen && openingHistory);
  const closePicker = () => {
    if (!queueBusy) router.replace(historyHref, { scroll: false });
  };
  const saveFilters = (request: TransportReportRequest) => {
    router.replace(reportPickerHref(pathname, params.toString(), request), { scroll: false });
  };
  const onPreview = (request: TransportReportRequest) => {
    saveFilters(request);
    setPreviewRequest(request);
  };
  const onQueue = async (request: TransportReportRequest, previewed = false) => {
    saveFilters(request);
    await queueReport(request, previewed);
  };
  const activeDefinition = definitions.find(({ id }) => id === activePreview?.reportType);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        height: 1,
        minHeight: 0,
        minWidth: 0,
      }}
    >
      <CustomBreadcrumbs
        heading={pickerOpen ? pickerTitle : 'Reports'}
        headingComponent="h1"
        description={
          pickerOpen
            ? 'Choose a report and configure its filters to preview records or queue an export.'
            : 'View the PDF and Excel reports you’ve generated for Transport.'
        }
        links={[
          { name: 'Transport', href: transportPaths.dashboard },
          ...(pickerOpen
            ? [
                { name: 'Reports', href: queueBusy ? undefined : historyHref },
                { name: pickerTitle },
              ]
            : [{ name: 'Reports' }]),
        ]}
        isBack={pickerOpen}
        onBack={closePicker}
      />
      {options.isError && !catalogDenied && (
        <StudentFeedback
          notificationKey="transport-report-options-error"
          presentation="toast"
          severity="error"
          toastAction={
            <Button size="small" color="inherit" onClick={() => options.refetch()}>
              Retry
            </Button>
          }
        >
          Report configuration could not be loaded.
        </StudentFeedback>
      )}
      {!hasScope && (
        <StudentFeedback
          notificationKey="transport-report-academic-scope"
          presentation="inline"
          severity="info"
        >
          Select an academic year to open Transport Reports.
        </StudentFeedback>
      )}
      {!pickerOpen && (catalogDenied || (catalog && !canPreview)) && (
        <StudentFeedback
          notificationKey="transport-report-picker-access"
          presentation="inline"
          severity="warning"
        >
          There are no reports available with your access in the selected academic year.
        </StudentFeedback>
      )}
      {queueBusy && (
        <Stack role="status" direction="row" alignItems="center" spacing={1}>
          <CircularProgress size={16} aria-hidden="true" />
          <Typography variant="body2" color="text.secondary">
            {openingHistory ? 'Opening report history…' : 'Queueing report…'}
          </Typography>
        </Stack>
      )}
      {pickerOpen ? (
        <Box inert={queueBusy} sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
          {catalogDenied ||
          (selectedId && catalog && !definitions.some(({ id }) => id === selectedId)) ? (
            <EmptyContent title="This report is unavailable with your current access." />
          ) : options.isError && !catalog ? (
            <EmptyContent title="Report configuration unavailable." />
          ) : (
            <CommonReport
              fitConfiguration
              categories={reportCategories(definitions)}
              initialReportId={selectedId}
              synchronizeSelection
              isLoading={!catalog && options.isFetching}
              emptyText="No reports are available in this academic year."
              onReportChange={(report) => {
                setPreviewRequest(null);
                router.replace(
                  reportPickerHref(
                    pathname,
                    params.toString(),
                    report ? { ...scope, reportType: report.id, format: 'pdf' } : undefined
                  ),
                  { scroll: false }
                );
              }}
              subCategories={definitions.map((definition) => ({
                id: definition.id,
                categoryId: definition.category,
                name: definition.name,
                icon: definition.icon,
                description: definition.description,
                configurationHelp: definition.description,
                render: () =>
                  catalog && (
                    <TransportReportFilters
                      key={definition.id}
                      definition={definition}
                      catalog={catalog}
                      year={year}
                      initialRequest={
                        definition.id === selectedId
                          ? readPickerRequest(params, scope, definition)
                          : { ...scope, reportType: definition.id, format: 'pdf' }
                      }
                      scopeLabel={
                        scopeLabel || catalog.academicYearName || 'Selected academic year'
                      }
                      onPreview={onPreview}
                      onQueue={canGenerate ? onQueue : undefined}
                      isQueueing={queueBusy}
                    />
                  ),
              }))}
            />
          )}
        </Box>
      ) : (
        <TransportReportHistory
          actions={
            <Button
              component={RouterLink}
              href={pickerHref}
              scroll={false}
              variant="contained"
              size="small"
              disabled={!hasScope || options.isFetching || options.isError || !canPreview}
              startIcon={<Iconify icon={canGenerate ? 'mdi:plus' : 'mdi:eye-outline'} />}
            >
              {canGenerate ? 'Generate report' : 'Preview report'}
            </Button>
          }
          owner={owner}
          scope={scope}
          scopeLabel={scopeLabel}
          definitions={catalog?.reportTypes}
          catalogLoading={!catalog && options.isFetching}
          catalogError={catalogDenied ? undefined : options.error}
          onRetryCatalog={() => options.refetch()}
          canGenerate={canGenerate}
          recentJob={recentJob}
          onHistoryLoaded={() => setRecentJob(null)}
          onOpenFilters={(job) =>
            router.push(
              reportPickerHref(pathname, params.toString(), {
                ...job.request,
                ...scope,
                format: job.format ?? job.request.format ?? 'excel',
              }),
              { scroll: false }
            )
          }
        />
      )}
      {activePreview && activeDefinition && (
        <TransportReportPreview
          key={JSON.stringify(activePreview)}
          owner={owner}
          title={activeDefinition.name}
          scopeText={scopeLabel}
          request={activePreview}
          onQueue={canGenerate ? (request) => onQueue(request, true) : undefined}
          isQueueing={queueBusy}
          onClose={() => setPreviewRequest(null)}
        />
      )}
    </Box>
  );
}
