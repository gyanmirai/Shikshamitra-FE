'use client';

import React from 'react';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';

export type ReviewStatusFilter = 'pending' | 'approved' | 'changes' | 'rejected' | 'all';

type Props = {
  value: ReviewStatusFilter;
  counts: Record<ReviewStatusFilter, number>;
  isLoading?: boolean;
  onChange: (value: ReviewStatusFilter) => void;
  viewMode?: 'card' | 'table';
  onViewModeChange?: (mode: 'card' | 'table') => void;
};

const labels: Record<ReviewStatusFilter, string> = {
  pending: 'Pending',
  approved: 'Approved',
  changes: 'Changes Requested',
  rejected: 'Rejected',
  all: 'All Reviews',
};

const statusLabelColors: Record<
  ReviewStatusFilter,
  'warning' | 'success' | 'warning' | 'error' | 'default'
> = {
  pending: 'warning',
  approved: 'success',
  changes: 'warning',
  rejected: 'error',
  all: 'default',
};

export const ReviewStatusTabs = ({
  value,
  counts,
  isLoading = false,
  onChange,
  viewMode,
  onViewModeChange,
}: Props) => (
  <Stack
    direction={{ xs: 'column', sm: 'row' }}
    alignItems={{ xs: 'stretch', sm: 'center' }}
    justifyContent="space-between"
    sx={{ px: 1, minHeight: 48, width: 1 }}
  >
    <Tabs
      aria-label="Review status"
      value={value}
      onChange={(_, nextValue: ReviewStatusFilter) => onChange(nextValue)}
      variant="scrollable"
      scrollButtons="auto"
      sx={{
        flexGrow: 1,
        minWidth: 0,
        minHeight: 48,
        '& .MuiTabs-indicator': {
          height: 3,
          borderRadius: '3px 3px 0 0',
        },
        '& .MuiTab-root': {
          minHeight: 48,
          fontWeight: 600,
          fontSize: '0.875rem',
          borderRadius: '8px 8px 0 0',
          transition: 'all 0.2s ease',
        },
      }}
    >
      {(Object.keys(labels) as ReviewStatusFilter[]).map((status) => (
        <Tab
          key={status}
          value={status}
          label={
            <Stack direction="row" spacing={1} alignItems="center">
              <span>{labels[status]}</span>
              <Label
                color={statusLabelColors[status]}
                variant="soft"
                sx={{ height: 20, minWidth: 20, px: 0.75, fontSize: '0.75rem', fontWeight: 700 }}
              >
                {isLoading ? '–' : (counts[status] ?? 0)}
              </Label>
            </Stack>
          }
        />
      ))}
    </Tabs>

    {viewMode && onViewModeChange && (
      <ToggleButtonGroup
        value={viewMode}
        exclusive
        onChange={(_, val) => val && onViewModeChange(val)}
        size="small"
        aria-label="Review layout"
        sx={{ flexShrink: 0, ml: { sm: 1 }, my: { xs: 0.5, sm: 0 }, alignSelf: 'flex-end' }}
      >
        <Tooltip title="Card view">
          <ToggleButton value="card" aria-label="Card view">
            <Iconify icon="solar:widget-5-bold-duotone" width={18} />
          </ToggleButton>
        </Tooltip>
        <Tooltip title="Table view">
          <ToggleButton value="table" aria-label="Table view">
            <Iconify icon="solar:list-bold-duotone" width={18} />
          </ToggleButton>
        </Tooltip>
      </ToggleButtonGroup>
    )}
  </Stack>
);

export default ReviewStatusTabs;
