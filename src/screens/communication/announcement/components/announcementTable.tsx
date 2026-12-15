import type { LabelColor } from 'src/components/label';

import React from 'react';
import { Label } from 'src/components/label';
import { Tab, Box, Stack, Button } from '@mui/material';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomizableTable from 'src/components/customizabaleTable';

import { useAnnouncementTable } from '../hooks/useAnnouncementTable';

import type { ISchoolWiseAnnouncementTableProps } from '../type';

const AnnouncementTable: React.FC<ISchoolWiseAnnouncementTableProps> = ({
  data,
  isLoading,
  error,
  onRetry,
  setOpen,
  onEdit,
  onDelete,
  onRemove,
  onView,
  onPublish,
}) => {
  const { tabs, TABS, tableData, getColumns } = useAnnouncementTable({
    data,
    onRemove,
    onEdit,
    onDelete,
    onView,
    onPublish,
  });

  return (
    <Stack spacing={1.5} sx={{ flex: 1, minHeight: 0 }}>
      <CustomTabs
        aria-label="Announcement status"
        variant="scrollable"
        density="compact"
        guardUnsavedChanges={false}
        value={tabs.value}
        onChange={tabs.onChange}
        sx={{
          borderRadius: 1.5,
          border: 1,
          borderColor: 'divider',
        }}
      >
        {TABS.map((tab) => (
          <Tab
            key={tab.value}
            label={
              <Box display="flex" justifyContent="center" gap={1} alignItems="center">
                {tab.label}
                <Label color={(tab?.color as LabelColor) || 'default'}>{tab.count}</Label>
              </Box>
            }
            value={tab.value}
          />
        ))}
      </CustomTabs>

      <CustomizableTable
        tableId={`school-wise-announcement-table-${tabs.value}`}
        isLoading={isLoading}
        error={error}
        onRetry={onRetry}
        noDataText={
          tabs.value === 'All'
            ? 'No announcements for this academic year'
            : 'No announcements with this status'
        }
        emptyAction={
          tabs.value === 'All' && (
            <Button size="small" onClick={() => setOpen(true)}>
              Add announcement
            </Button>
          )
        }
        columns={getColumns(tabs.value)}
        data={tableData || []}
      />
    </Stack>
  );
};

export default AnnouncementTable;
