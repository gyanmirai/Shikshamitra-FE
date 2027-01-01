'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';

import React from 'react';
import { Iconify } from 'src/components/iconify';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import { useHrSetupEmbedded } from 'src/screens/hr/setup/hr-setup-editor-context';
import { extractTextFromReactNode } from 'src/components/customizabaleTable/utils';
import {
  Box,
  Chip,
  Alert,
  Paper,
  Stack,
  Button,
  Portal,
  Tooltip,
  Divider,
  Backdrop,
  TableRow,
  TableCell,
  Typography,
  IconButton,
  DialogTitle,
  CircularProgress,
} from '@mui/material';

import { InfoTooltipIcon } from './PolicyFields';

import type { PolicyOperationState } from '../types/hr-policy-workspace.types';

export * from './PolicyFields';
/**
 * Memoization Justification:
 * Pure display card - receives only primitive props (label: string, value: number,
 * color: string). React.memo prevents unnecessary DOM reconciliation when the
 * parent holiday-review section re-renders due to filter state changes that do not
 * affect these metric values.
 */
export const HolidayMetricCard = React.memo(
  ({ label, value, color = 'text.primary' }: { label: string; value: number; color?: string }) => (
    <Paper
      variant="outlined"
      sx={{
        px: 1.5,
        py: 1.25,
        minWidth: 130,
        flex: { xs: '1 1 45%', sm: '0 0 auto' },
        bgcolor: 'background.default',
      }}
    >
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="subtitle1" sx={{ color }}>
        {value}
      </Typography>
    </Paper>
  )
);

export const StatusChip = React.memo(
  ({ status, isDefault }: { status: string; isDefault?: boolean }) => (
    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
      <Chip
        size="small"
        label={status}
        color={status === 'active' ? 'success' : status === 'archived' ? 'default' : 'warning'}
      />
      {isDefault ? <Chip size="small" label="Default" color="primary" variant="outlined" /> : null}
    </Stack>
  )
);

export function EmptyRows({ message, colSpan }: { message: string; colSpan: number }) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan}>
        <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 4 }}>
          {message}
        </Typography>
      </TableCell>
    </TableRow>
  );
}

export function PolicyName({
  id,
  items,
}: {
  id?: string | null;
  items: Array<{ id: string; name: string }>;
}) {
  if (!id) return <>-</>;
  return <>{items.find((item) => item.id === id)?.name || 'Unknown policy'}</>;
}

export function DrawerHeader({
  title,
  subtitle,
  helpText,
  onClose,
  closeDisabled = false,
}: {
  title: string;
  subtitle?: string;
  helpText?: string;
  onClose: () => void;
  closeDisabled?: boolean;
}) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 1,
        py: 1.5,
        px: 2,
      }}
    >
      <Stack spacing={0.5} sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {title}
          </Typography>
          {helpText ? <InfoTooltipIcon title={helpText} /> : null}
        </Stack>
        {subtitle ? (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        ) : null}
      </Stack>
      <IconButton
        aria-label="close"
        onClick={onClose}
        disabled={closeDisabled}
        sx={{
          mt: 0.25,
        }}
      >
        <Iconify icon="mdi:close" />
      </IconButton>
    </Box>
  );
}

export function PolicyOperationOverlay({ operation }: { operation: PolicyOperationState }) {
  if (!operation) return null;

  return (
    <Portal>
      <Backdrop
        open
        sx={{
          zIndex: (theme) => theme.zIndex.modal + 2,
          px: 2,
          color: 'text.primary',
          bgcolor: 'rgba(15, 23, 42, 0.44)',
          backdropFilter: 'blur(3px)',
        }}
      >
        <Paper
          elevation={8}
          role="status"
          aria-live="polite"
          sx={{
            width: 'min(360px, 100%)',
            p: 3,
            borderRadius: 1,
            textAlign: 'center',
          }}
        >
          <Stack spacing={2} alignItems="center">
            <CircularProgress size={42} thickness={4.5} />
            <Stack spacing={0.5}>
              <Typography variant="subtitle1">{operation.title}</Typography>
              <Typography variant="body2" color="text.secondary">
                {operation.message}
              </Typography>
            </Stack>
          </Stack>
        </Paper>
      </Backdrop>
    </Portal>
  );
}

export function PolicyDrawerLayout({
  title,
  helpText,
  error,
  onClose,
  onSave,
  loading,
  disabled,
  disabledReason,
  operation,
  children,
}: {
  title: string;
  helpText?: string;
  error?: string;
  onClose: () => void;
  onSave: () => void;
  loading: boolean;
  disabled: boolean;
  disabledReason?: string;
  operation?: PolicyOperationState;
  children: React.ReactNode;
}) {
  const embedded = useHrSetupEmbedded();
  if (embedded)
    return (
      <Stack spacing={2.5}>
        {error && <Alert severity="error">{error}</Alert>}
        {children}
      </Stack>
    );
  return (
    <Box
      sx={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        height: 1,
        bgcolor: 'background.default',
      }}
    >
      <DrawerHeader
        title={title}
        helpText={helpText}
        onClose={onClose}
        closeDisabled={Boolean(operation)}
      />
      <Divider />
      <Box sx={{ flex: 1, overflow: 'auto', p: 1 }}>
        <Stack spacing={2.5} sx={{ width: 1 }}>
          {children}
        </Stack>
      </Box>
      <Divider />
      <Box
        sx={{
          px: { xs: 2, sm: 3 },
          py: 1.5,
          bgcolor: 'background.paper',
          position: 'sticky',
          bottom: 0,
          zIndex: 1,
        }}
      >
        {error ? (
          <Alert severity="error" sx={{ mb: 1.25 }}>
            {error}
          </Alert>
        ) : null}
        <Stack direction="row" justifyContent="flex-end" spacing={1.5}>
          <Button
            variant="outlined"
            startIcon={<Iconify icon="basil:cross-solid" />}
            onClick={onClose}
            disabled={Boolean(operation)}
            size="small"
          >
            Cancel
          </Button>
          <Tooltip title={disabled && disabledReason ? disabledReason : ''}>
            <span>
              <Button
                variant="contained"
                disabled={disabled || Boolean(operation)}
                loading={loading && !operation}
                startIcon={<Iconify icon="material-symbols-light:save" width={20} height={20} />}
                onClick={onSave}
                size="small"
              >
                {operation ? 'Saving...' : 'Submit'}
              </Button>
            </span>
          </Tooltip>
        </Stack>
      </Box>
    </Box>
  );
}

export function SectionTable({
  children,
  columns,
  tableId,
  tableTitle = 'Policy details',
  columnIds,
  columnDefinitions,
  ...tableProps
}: {
  children: React.ReactNode;
  columns: string[];
  tableId?: string;
  tableTitle?: string;
  columnIds?: string[];
  columnDefinitions?: Partial<IColumn>[];
} & Partial<Omit<React.ComponentProps<typeof CustomizableTable>, 'columns' | 'data' | 'tableId'>>) {
  const instance = React.useId();
  const rows: Array<{ id: string; selected?: boolean; [column: string]: React.ReactNode }> =
    React.Children.toArray(children).flatMap((child, index) => {
      if (!React.isValidElement<{ children?: React.ReactNode; selected?: boolean }>(child))
        return [];
      const cells = React.Children.toArray(child.props.children).filter(
        (cell): cell is React.ReactElement<{ children?: React.ReactNode; colSpan?: number }> =>
          React.isValidElement(cell)
      );
      if (
        cells.length !== columns.length ||
        cells.some((cell) => Number(cell.props.colSpan || 1) > 1)
      )
        return [];
      return [
        {
          id: String(child.key || index),
          selected: child.props.selected,
          ...Object.fromEntries(
            cells.map((cell, cellIndex) => [
              columnIds?.[cellIndex] || `column${cellIndex}`,
              cell.props.children,
            ])
          ),
        },
      ];
    });
  return (
    <CustomizableTable
      tableId={tableId || `hr-policy-section-${instance}`}
      tableTitle={tableTitle}
      variant="embedded"
      showColumns
      showExport
      showFullScreen
      exportScope="all"
      isSearch
      isFilter={false}
      isPagination={rows.length > 10}
      data={rows}
      {...tableProps}
      rowProps={(row) => ({ selected: row.selected })}
      columns={columns.map((label, index) => {
        const categorical =
          !tableProps.serverSidePagination &&
          ['Status', 'Type', 'Scope', 'Source', 'Action'].includes(label);
        const id = columnIds?.[index] || `column${index}`;
        return {
          id,
          label,
          minWidth: 130,
          filterType: categorical ? ('enum' as const) : ('string' as const),
          enumOptions: categorical
            ? [...new Set(rows.map((row) => extractTextFromReactNode(row[id])))]
                .filter(Boolean)
                .map((value) => ({ value, label: value }))
            : undefined,
          filterValue: categorical
            ? (value: unknown) => extractTextFromReactNode(value)
            : undefined,
          isSort: label !== 'Actions',
          isFilter: label !== 'Actions',
          excludeFromExport: label === 'Actions',
          sticky: label === 'Actions',
          stickyPosition: label === 'Actions' ? ('right' as const) : undefined,
          render: (value: React.ReactNode) => value,
          sortValue: (value: unknown) =>
            typeof value === 'number' ? value : extractTextFromReactNode(value).toLowerCase(),
          exportValue: (value: unknown) =>
            typeof value === 'number' ? value : extractTextFromReactNode(value),
          ...columnDefinitions?.[index],
        };
      })}
      noDataText={tableProps.noDataText ?? 'No records available.'}
    />
  );
}

export function DrawerDialogTitle({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <DialogTitle sx={{ pr: 6 }}>
      {children}
      <IconButton
        aria-label="Close dialog"
        onClick={onClose}
        sx={{ position: 'absolute', top: 12, right: 12 }}
      >
        <Iconify icon="mdi:close" />
      </IconButton>
    </DialogTitle>
  );
}

export function ArchiveToggle({
  current,
  onCurrent,
  onArchived,
}: {
  current: boolean;
  onCurrent: () => void;
  onArchived: () => void;
}) {
  return (
    <Stack direction="row" spacing={1}>
      <Button
        size="small"
        aria-pressed={current}
        variant={current ? 'contained' : 'outlined'}
        onClick={onCurrent}
      >
        Current
      </Button>
      <Button
        size="small"
        aria-pressed={!current}
        variant={!current ? 'contained' : 'outlined'}
        onClick={onArchived}
      >
        Archived
      </Button>
    </Stack>
  );
}
