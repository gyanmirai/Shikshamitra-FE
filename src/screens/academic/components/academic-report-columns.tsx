import type { IColumn } from 'src/components/customizabaleTable/types';

import dayjs from 'dayjs';
import { Chip } from '@mui/material';

const STATUS_COLOR: Record<string, 'default' | 'primary' | 'success' | 'error' | 'warning'> = {
  Queued: 'default',
  Processing: 'warning',
  Completed: 'success',
  Failed: 'error',
};

export const academicReportColumns: IColumn[] = [
  {
    label: 'Report Type',
    id: 'reportType',
    minWidth: '180px',
    align: 'left',
    sticky: true,
  },
  {
    label: 'Format',
    id: 'format',
    minWidth: '80px',
    align: 'left',
  },
  {
    label: 'Status',
    id: 'status',
    minWidth: '110px',
    align: 'left',
    render(value) {
      const color = STATUS_COLOR[value] ?? 'default';
      return <Chip label={value ?? '—'} size="small" color={color} variant="soft" />;
    },
  },
  {
    label: 'File Name',
    id: 'fileName',
    minWidth: '200px',
    align: 'left',
    render(value) {
      return value ?? '—';
    },
  },
  {
    label: 'Created At',
    id: 'creationTime',
    minWidth: '150px',
    align: 'left',
    filterType: 'dateTime',
    render(value) {
      return value ? dayjs(value).format('DD/MM/YYYY HH:mm') : '—';
    },
  },
  {
    label: 'Completed At',
    id: 'completedAt',
    minWidth: '150px',
    align: 'left',
    filterType: 'dateTime',
    render(value) {
      return value ? dayjs(value).format('DD/MM/YYYY HH:mm') : '—';
    },
  },
  {
    label: 'Expires At',
    id: 'expiresAt',
    minWidth: '150px',
    align: 'left',
    filterType: 'dateTime',
    render(value) {
      return value ? dayjs(value).format('DD/MM/YYYY HH:mm') : '—';
    },
  },
];
