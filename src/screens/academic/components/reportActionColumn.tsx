import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AcademicReportExportJobResponse } from 'src/redux/academicAPI/AcademicReportApi';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Tooltip, IconButton } from '@mui/material';

export function reportActionColumn(
  canAdd: boolean,
  downloadingJobId: string | null | undefined,
  handleView: (row: AcademicReportExportJobResponse) => void,
  handleDownload: (id: string, status: string) => void
): IColumn {
  return {
    label: 'Action',
    id: 'id',
    minWidth: '80px',
    align: 'center',
    isFilter: false,
    isSort: false,
    sticky: true,
    stickyPosition: 'right',
    render(value, row) {
      if (!canAdd) return null;
      const isThisDownloading = downloadingJobId === value;
      const canDownload =
        row.status === 'Completed' || row.status === 'Queued' || row.status === 'Processing';
      return (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {!row.isDynamic && (
            <Tooltip title="View">
              <span>
                <IconButton
                  size="small"
                  onClick={() => handleView(row as AcademicReportExportJobResponse)}
                  sx={{ mr: 0.5 }}
                >
                  <Iconify icon={GlobalIcons.eye} />
                </IconButton>
              </span>
            </Tooltip>
          )}
          <Tooltip
            title={
              row.status === 'Failed'
                ? (row.errorMessage ?? 'Export failed')
                : isThisDownloading
                  ? 'Downloading...'
                  : 'Download'
            }
          >
            <span>
              <IconButton
                size="small"
                disabled={!canDownload || !!downloadingJobId}
                onClick={() => handleDownload(value, row.status)}
              >
                <Iconify
                  icon={
                    isThisDownloading
                      ? 'eos-icons:loading'
                      : row.status === 'Failed'
                        ? 'mdi:alert-circle-outline'
                        : GlobalIcons.report
                  }
                />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      );
    },
  };
}
