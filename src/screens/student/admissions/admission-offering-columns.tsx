import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdmissionOfferingListItem } from 'src/redux/student/admissions/admission-offerings-api';

import Box from '@mui/material/Box';
import { Label } from 'src/components/label';
import { fNumber } from 'src/utils/format-number';
import { formatDateOnly } from 'src/utils/date-only';
import CustomTooltip from 'src/components/custom-tooltip';

import { AdmissionTableText } from './admission-table-text';
import { ADMISSION_DATE_FORMAT } from './admission-date-formats';
import { offeringAvailability } from './admission-offering-model';
import { AdmissionOfferingRowActions } from './admission-offering-row-actions';

import type { AdmissionOfferingActionProps } from './admission-offering-row-actions';

export type OfferingColumnOptions = Partial<Record<string, { value: string; label: string }[]>>;

export const buildAdmissionOfferingColumns = (
  actions: AdmissionOfferingActionProps,
  options: OfferingColumnOptions = {}
): IColumn[] => [
  {
    id: 'name',
    label: 'Offering',
    sticky: true,
    rowHeader: true,
    isFilter: true,
    filterType: 'string',
    filterOperators: ['contains', 'equals', 'startsWith', 'endsWith'],
    minWidth: 210,
    render: (value, row) => <AdmissionTableText text={String(value || row.code)} strong />,
  },
  {
    id: 'applicationCount',
    label: 'Applications',
    align: 'left',
    isFilter: true,
    filterType: 'number',
    filterOperators: ['equals', 'greaterThan', 'lessThan', 'between'],
    filterStep: 1,
    render: (value) => fNumber(value),
    minWidth: 120,
  },
  {
    id: 'admissionCycleName',
    label: 'Admission Cycle',
    isFilter: false,
    isSort: false,
    minWidth: 170,
    render: (value) => <AdmissionTableText text={String(value ?? '—')} />,
  },
  {
    id: 'boardName',
    label: 'Board',
    isFilter: true,
    filterType: 'enum',
    filterOperators: ['equals'],
    enumOptions: options.boardName ?? [],
    isSort: false,
    minWidth: 120,
    render: (value) => <AdmissionTableText text={String(value ?? '—')} />,
  },
  {
    id: 'mediumName',
    label: 'Medium',
    isFilter: true,
    filterType: 'enum',
    filterOperators: ['equals'],
    enumOptions: options.mediumName ?? [],
    minWidth: 120,
    render: (value) => <AdmissionTableText text={String(value ?? '—')} />,
  },
  {
    id: 'standardName',
    label: 'Class',
    isFilter: true,
    filterType: 'enum',
    filterOperators: ['equals'],
    enumOptions: options.standardName ?? [],
    minWidth: 130,
    render: (value) => <AdmissionTableText text={String(value ?? '—')} />,
  },
  {
    id: 'workflowName',
    label: 'Workflow',
    isFilter: false,
    isSort: false,
    minWidth: 170,
    render: (_, row) => (
      <AdmissionTableText
        text={
          row.workflowName && row.workflowVersion != null
            ? `${row.workflowName} v${row.workflowVersion}`
            : 'Not Configured'
        }
      />
    ),
  },
  {
    id: 'effectiveOpenDate',
    label: 'Open',
    align: 'left',
    isFilter: true,
    filterType: 'date',
    filterOperators: ['equals', 'after', 'before'],
    minWidth: 120,
    render: (value) => <AdmissionTableText text={formatDateOnly(value, ADMISSION_DATE_FORMAT)} />,
  },
  {
    id: 'effectiveCloseDate',
    label: 'Close',
    isFilter: true,
    filterType: 'date',
    filterOperators: ['equals', 'after', 'before'],
    align: 'left',
    headerAlign: 'left',
    minWidth: 120,
    render: (value) => <AdmissionTableText text={formatDateOnly(value, ADMISSION_DATE_FORMAT)} />,
  },
  {
    id: 'availabilityStatus',
    label: 'Status',
    isFilter: true,
    filterType: 'enum',
    filterOperators: ['equals'],
    enumOptions: options.availabilityStatus ?? [],
    isSort: false,
    sticky: true,
    stickyPosition: 'right',
    stickyOnMobile: false,
    minWidth: 116,
    exportValue: (value) => offeringAvailability[value as number]?.label ?? null,
    render: (value) => {
      const status = offeringAvailability[value as number];
      if (!status) return '—';
      return (
        <CustomTooltip title={status.description} describeChild>
          <Label color={status.color} tabIndex={0}>{status.label}</Label>
        </CustomTooltip>
      );
    },
  },

  {
    id: 'actions',
    label: 'Actions',
    align: 'left',
    sticky: true,
    stickyPosition: 'right',
    stickyOnMobile: false,
    width: 160,
    minWidth: 150,
    headerSx: { width: { xs: 76, sm: 160 }, minWidth: { xs: 76, sm: 150 } },
    cellSx: { width: { xs: 76, sm: 160 }, minWidth: { xs: 76, sm: 150 } },
    isSort: false,
    isFilter: false,
    excludeFromExport: true,
    render: (_, data) => (
      <Box sx={{ display: 'flex' }}>
        <AdmissionOfferingRowActions
          row={data as unknown as AdmissionOfferingListItem}
          {...actions}
        />
      </Box>
    ),
  },
];
