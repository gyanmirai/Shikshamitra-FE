import type { IColumn } from 'src/components/customizabaleTable/types';

import { useState } from 'react';
import { Chip, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { fDateTime } from 'src/utils/format-time';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import { reportError } from '../types';

import type { ReportJob, ReportHistoryRow } from '../types';
import type { ReportWorkspace } from '../hooks/use-report-workspace';

export function ReportHistory({ workspace }: { workspace: ReportWorkspace }) {
  const { history, canAdd, downloading, download, openSaved } = workspace;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = canAdd && history.data?.items.find((job) => job.id === selectedId && job.status === 'Completed');
  const columns: IColumn[] = [
    { id: 'reportType', label: 'Report Type', minWidth: 190 },
    { id: 'format', label: 'Format', minWidth: 85, render: (value: string) => value.toUpperCase() },
    { id: 'status', label: 'Status', minWidth: 120, render: (value: ReportJob['status']) => <Chip size="small" variant="soft" label={value}
      color={value === 'Completed' ? 'success' : value === 'Failed' ? 'error' : 'default'}
      sx={(theme) => value === 'Completed' ? { color: 'success.darker', ...theme.applyStyles('dark', { color: 'success.light' }) } : {}} /> },
    { id: 'fileName', label: 'File Name', minWidth: 240, render: (value: string | null) => value ?? 'Not available' },
    { id: 'creationTime', label: 'Created At', minWidth: 160, filterType: 'dateTime', render: (value: string) => fDateTime(value) },
    { id: 'completedAt', label: 'Completed At', minWidth: 160, filterType: 'dateTime', render: (value: string | null) => value ? fDateTime(value) : 'Pending' },
    { id: 'expiresAt', label: 'Expires At', minWidth: 160, filterType: 'dateTime', render: (value: string) => fDateTime(value) },
    { id: 'actions', label: 'Actions', width: 144, sticky: true, stickyPosition: 'right', excludeFromExport: true, isFilter: false, isSort: false,
      render: (_value: unknown, record) => {
        const job = record as ReportHistoryRow;
        return <AdaptiveThreeDotsActions moreLabel={`Actions for ${job.reportType}`} actions={[
          { id: 'preview', label: 'Preview current data', icon: GlobalIcons.eye, disabled: workspace.opening, onClick: () => { openSaved(job); } },
          ...(job.status === 'Completed' ? [{ id: 'download', label: 'Download report', icon: GlobalIcons.download,
            disabled: Boolean(downloading) || workspace.revoking, loading: downloading === job.id, onClick: () => { download(job); } }] : []),
          ...(canAdd && job.status === 'Completed' ? [{ id: 'revoke', label: 'Revoke download', icon: GlobalIcons.lockIcon,
            disabled: Boolean(downloading) || workspace.revoking, onClick: () => setSelectedId(job.id) }] : []),
          ...(canAdd && (job.status === 'Failed' || job.status === 'Expired') ? [{ id: 'regenerate', label: 'Generate again', icon: GlobalIcons.generateReport,
            disabled: workspace.exporting || workspace.opening, tooltip: job.errorMessage ?? 'The generated file has expired.', onClick: () => { openSaved(job, true); } }] : []),
        ]} />;
      } },
  ];
  return <><CustomizableTable tableId="institute-setup-reports" tableTitle="Institute Setup Reports" columns={columns}
    data={history.data?.items ?? []} totalCount={history.data?.totalCount ?? 0} isLoading={history.isFetching} error={history.isError ? reportError(history.error) : undefined}
    serverSidePagination page={workspace.page} rowsPerPage={workspace.size} rowsPerPageOptions={[10, 25, 50]}
    onServerPagination={(nextPage, rows) => workspace.setPagination(nextPage - 1, rows)}
    serverSideSearch serverSideSort serverSideFilter searchTerm={workspace.searchInput} onSearchInputChange={workspace.setSearchInput} sorts={workspace.sorts} filters={workspace.filters}
    onServerSearch={workspace.changeSearch} onServerSort={(_column, sorts) => workspace.changeSort(sorts)} onServerFilter={workspace.changeFilters}
    onClearCriteria={workspace.clearCriteria} onExport={workspace.exportHistory} paginationDisabled={history.isFetching}
    onRetry={() => { history.refetch(); }} defaultRowsPerPage={10}
    noDataText="No reports have been generated yet." wrapperProps={{ sx: { height: 1 } }} tableContainerProps={{ sx: { height: 1 } }} />
    {selected && <ConfirmDialog
      open
      title="Revoke download"
      onClose={() => setSelectedId(null)}
      content={<>Permanently disable the download for <strong>{selected.fileName ?? selected.reportType}</strong>? Previously downloaded copies remain accessible.</>}
      action={<Button
        size="small"
        variant="contained"
        color="error"
        loading={workspace.revoking}
        onClick={async () => {
          if (await workspace.revokeDownload(selected)) setSelectedId(null);
        }}
      >Revoke download</Button>}
    />}
  </>;
}
