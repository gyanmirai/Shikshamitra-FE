'use client';

import type { SelectChangeEvent } from '@mui/material/Select';
import type { IColumn } from 'src/components/customizabaleTable/types';

import React from 'react';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import CustomizableTable from 'src/components/customizabaleTable';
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
  Select,
  Switch,
  Tooltip,
  Divider,
  Backdrop,
  TableRow,
  TextField,
  TableCell,
  Typography,
  IconButton,
  FormControl,
  DialogTitle,
  CircularProgress,
  FormControlLabel,
} from '@mui/material';

import type { PolicyOperationState } from '../types/hr-policy-workspace.types';

// --- HolidayMetricCard --------------------------------------------------------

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

// --- StatusChip ---------------------------------------------------------------

/**
 * Memoization Justification:
 * Rendered once per row in policy tables with potentially 200+ rows. React.memo
 * ensures the chip does not re-render when table-level state (sort, page) changes
 * but row data remains the same.
 */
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

// --- EmptyRows ----------------------------------------------------------------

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

// --- PolicyName ---------------------------------------------------------------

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

// --- InfoTooltipIcon ----------------------------------------------------------

export function InfoTooltipIcon({ title, label }: { title: string; label?: string }) {
  return (
    <CustomTooltip subtleShadow arrow placement="right" sx={{ textAlign: 'justify' }} title={title}>
      <IconButton
        type="button"
        size="small"
        aria-label={label || `Help: ${title}`}
        sx={{ p: 0.5, color: 'info.main', flexShrink: 0 }}
      >
        <Iconify icon="lucide:info" width={16} height={16} aria-hidden />
      </IconButton>
    </CustomTooltip>
  );
}

// --- DrawerHeader -------------------------------------------------------------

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

// --- PolicyOperationOverlay ---------------------------------------------------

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

// --- PolicyDrawerLayout -------------------------------------------------------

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
  /** Shown as an info tooltip icon next to the drawer title. */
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

// --- PolicySection ------------------------------------------------------------

export function PolicySection({
  title,
  description,
  help,
  compact = false,
  children,
}: {
  title: string;
  description?: string;
  help?: string;
  compact?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: compact ? { xs: 2, sm: 2.25 } : { xs: 2, sm: 2.5 },
        bgcolor: 'background.paper',
        borderColor: (theme) =>
          theme.palette.mode === 'dark' ? 'rgba(145, 158, 171, 0.24)' : 'divider',
        borderRadius: 1,
      }}
    >
      <Stack spacing={compact ? 1.5 : 2}>
        <Box>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Typography variant="subtitle1" sx={{ lineHeight: 1.35 }}>
              {title}
            </Typography>
            {help ? <InfoTooltipIcon title={help} /> : null}
          </Stack>
          {description ? (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 720 }}>
              {description}
            </Typography>
          ) : null}
        </Box>
        {children}
      </Stack>
    </Paper>
  );
}

// --- DrawerFormGrid -----------------------------------------------------------

export function DrawerFormGrid({
  children,
  columns = 2,
  alignItems = 'flex-start',
  rowGap = 2,
}: {
  children: React.ReactNode;
  columns?: 2 | 3 | 4;
  alignItems?: 'center' | 'flex-start';
  rowGap?: number;
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          sm: `repeat(${columns}, minmax(0, 1fr))`,
        },
        columnGap: 2,
        rowGap,
        alignItems,
      }}
    >
      {children}
    </Box>
  );
}

// --- FieldLabel ---------------------------------------------------------------

export function FieldLabel({ label, help }: { label: React.ReactNode; help?: string }) {
  return (
    <Stack component="span" direction="row" spacing={0.5} alignItems="center">
      <Box component="span">{label}</Box>
      {help ? <InfoTooltipIcon title={help} /> : null}
    </Stack>
  );
}

// --- DrawerField --------------------------------------------------------------

export function DrawerField({
  label,
  help,
  helperText,
  children,
  inputId,
}: {
  label: React.ReactNode;
  help?: string;
  helperText?: React.ReactNode;
  children: React.ReactNode;
  inputId?: string;
}) {
  const generatedId = React.useId();
  const id = inputId || generatedId;
  const labelId = `${id}-label`;
  const descriptionId = helperText || help ? `${id}-description` : undefined;
  const fields = React.Children.map(children, (child) => {
    if (!React.isValidElement(child) || child.type !== TextField) return child;
    const field = child as React.ReactElement<React.ComponentProps<typeof TextField>>;
    return React.cloneElement(field, {
      id,
      inputProps: {
        ...field.props.inputProps,
        'aria-labelledby': labelId,
        'aria-describedby':
          [
            descriptionId,
            field.props.helperText ? `${id}-helper-text` : undefined,
            field.props.inputProps?.['aria-describedby'],
          ]
            .filter(Boolean)
            .join(' ') || undefined,
      },
    });
  });
  return (
    <Stack spacing={0.75} sx={{ minWidth: 0 }}>
      <Stack direction="row" spacing={0.5} alignItems="center">
        <Typography
          component="label"
          id={labelId}
          htmlFor={id}
          variant="caption"
          color="text.secondary"
          sx={{ lineHeight: 1.2 }}
        >
          {label}
        </Typography>
        {help ? <InfoTooltipIcon title={help} /> : null}
      </Stack>
      {fields}
      {helperText || help ? (
        <Typography
          id={descriptionId}
          variant="caption"
          color="text.secondary"
          sx={{ lineHeight: 1.35 }}
        >
          {helperText || help}
        </Typography>
      ) : null}
    </Stack>
  );
}

// --- DrawerSelectField --------------------------------------------------------

export function DrawerSelectField({
  label,
  help,
  value,
  onChange,
  children,
  disabled,
}: {
  label: React.ReactNode;
  help?: string;
  value: string;
  onChange: (event: SelectChangeEvent<string>) => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  const id = React.useId();
  return (
    <DrawerField label={label} help={help} inputId={id}>
      <FormControl fullWidth size="small" disabled={disabled}>
        <Select
          id={id}
          labelId={`${id}-label`}
          inputProps={{ 'aria-describedby': help ? `${id}-description` : undefined }}
          value={value}
          onChange={onChange}
        >
          {children}
        </Select>
      </FormControl>
    </DrawerField>
  );
}

// --- DrawerSwitchField --------------------------------------------------------

export function DrawerSwitchField({
  label,
  help,
  checked,
  onChange,
  disabled,
  compact = false,
}: {
  label: React.ReactNode;
  help?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <Box
      sx={{
        minHeight: compact ? 40 : 65,
        display: 'flex',
        alignItems: compact ? 'center' : 'flex-end',
      }}
    >
      <FormControlLabel
        sx={{ m: 0 }}
        control={
          <Switch
            checked={checked}
            disabled={disabled}
            onChange={(event) => onChange(event.target.checked)}
          />
        }
        label={label}
      />
      {help ? <InfoTooltipIcon title={help} /> : null}
    </Box>
  );
}

// --- SectionTable -------------------------------------------------------------

/** Existing read-only section composition, rendered by the shared table. */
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

// --- DrawerTitle (for dialogs) -------------------------------------------------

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
