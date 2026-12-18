import type { ReactNode } from 'react';
import type { IColumn } from 'src/components/customizabaleTable/types';

import { useMemo } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { DocumentType } from 'src/enums/documnet-type';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import { settingsActionColumn } from '../../settings-action-column';
import {
  vehicleSetupStatusOptions,
  useVehicleSetupStatusFilter,
} from '../../vehicle-setup-status-filter';

import type { IVehicleDocument } from './type';

type Props = {
  data: IVehicleDocument[] | undefined;
  isLoading: boolean;
  isRefreshing: boolean;
  errorContent: ReactNode;
  onEdit?: (row: IVehicleDocument) => void;
  onDelete?: (row: IVehicleDocument) => void;
};

export default function VehicleDocumentTable({
  data,
  isLoading,
  isRefreshing,
  errorContent,
  onEdit,
  onDelete,
}: Props) {
  const { filters, onFiltersChange } = useVehicleSetupStatusFilter('status');
  const rows = useMemo(
    () =>
      (data ?? []).map((document) => ({
        ...document,
        name: document.name || document.documentName || '',
        size: document.maxSizeMb ?? document.documentSize,
        formats: (document.acceptedFormats ?? document.acceptedFormat ?? [])
          .map((value) => DocumentType[value]?.toUpperCase() ?? String(value))
          .join(', '),
        requirement: (document.isRequired ?? document.required) ? 'Required' : 'Optional',
        status: document.isActive === false ? 'inactive' : 'active',
      })),
    [data]
  );

  const columns = useMemo<IColumn[]>(() => {
    const items: IColumn[] = [
      { id: 'name', label: 'Document name', rowHeader: true, minWidth: 180 },
      {
        id: 'size',
        label: 'Maximum file size',
        minWidth: 135,
        render: (value) => (value ? `${value} MB` : '—'),
      },
      { id: 'formats', label: 'Accepted formats', minWidth: 140 },
      { id: 'requirement', label: 'Requirement', minWidth: 120 },
      {
        id: 'status',
        label: 'Status',
        minWidth: 90,
        sticky: true,
        stickyPosition: 'right',
        filterType: 'enum',
        enumOptions: vehicleSetupStatusOptions,
        render: (value) => (
          <Label color={value === 'active' ? 'success' : 'default'}>
            {value === 'active' ? 'Active' : 'Inactive'}
          </Label>
        ),
        exportValue: (value) => (value === 'active' ? 'Active' : 'Inactive'),
      },
    ];
    if (onEdit || onDelete) {
      items.push({
        id: 'action',
        label: 'Actions',
        ...settingsActionColumn(Number(Boolean(onEdit)) + Number(Boolean(onDelete))),
        sticky: true,
        stickyPosition: 'right',
        stickyOnMobile: true,
        render: (_value, row) => (
          <AdaptiveThreeDotsActions
            moreLabel={`More actions for ${row.name}`}
            sx={{ justifyContent: 'flex-end' }}
            actions={[
              ...(onEdit
                ? [
                    {
                      id: 'edit',
                      icon: GlobalIcons.edit,
                      label: 'Edit',
                      ariaLabel: `Edit ${row.name}`,
                      onClick: () => onEdit(row as IVehicleDocument),
                    },
                  ]
                : []),
              ...(onDelete
                ? [
                    {
                      id: 'delete',
                      icon: GlobalIcons.delete,
                      color: 'error.main',
                      label: 'Delete',
                      ariaLabel: `Delete ${row.name}`,
                      onClick: () => onDelete(row as IVehicleDocument),
                    },
                  ]
                : []),
            ]}
          />
        ),
      });
    }
    return items;
  }, [onEdit, onDelete]);

  return (
    <CustomizableTable
      tableId="vehicle-document-data-table"
      tableTitle="Vehicle documents"
      isLoading={isLoading}
      isRefreshing={isRefreshing}
      errorContent={errorContent}
      noDataText="No vehicle documents are configured for this academic year yet."
      columns={columns}
      data={rows}
      getRowKey={(row) => row.id}
      isSearch
      isFilter
      filters={filters}
      onFiltersChange={onFiltersChange}
      showColumns
      showExport
      showFullScreen
      isPagination
      searchFieldProps={{ placeholder: 'Search vehicle documents' }}
      wrapperProps={{
        sx: { flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' },
      }}
      tableContainerProps={{ sx: { height: '100%', minHeight: 0, overflow: 'auto' } }}
    />
  );
}
