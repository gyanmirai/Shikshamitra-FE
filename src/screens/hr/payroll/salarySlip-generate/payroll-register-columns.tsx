import type { PayrollRegisterLayouts } from 'src/redux/hr/payslip-api';

import { useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { usePopover, CustomPopover } from 'src/components/custom-popover';
import {
  Alert,
  Stack,
  Button,
  Checkbox,
  IconButton,
  Typography,
  FormControlLabel,
} from '@mui/material';

import { salaryDocumentFields, mandatorySalaryDocumentColumns } from './salary-document-fields';

type Props = {
  columns: string[];
  source: 'personal' | 'school';
  modified: boolean;
  layouts?: PayrollRegisterLayouts;
  loadFailed: boolean;
  onChange: (columns: string[]) => void;
  onApply: (source: 'personal' | 'school') => void;
  onSave: (source: 'personal' | 'school') => Promise<void>;
  onRetry: () => void;
};

export function PayrollRegisterColumns({
  columns,
  source,
  modified,
  layouts,
  loadFailed,
  onChange,
  onApply,
  onSave,
  onRetry,
}: Props) {
  const popover = usePopover();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const required = new Set(mandatorySalaryDocumentColumns);
  const selected = new Set(columns);
  const fields = new Map<string, string>(salaryDocumentFields);
  const optionalColumns = columns.filter((column) => !required.has(column));
  const displayOrder = [
    ...optionalColumns,
    ...salaryDocumentFields.map(([id]) => id).filter((id) => !required.has(id) && !selected.has(id)),
  ];

  const save = async (target: 'personal' | 'school') => {
    setSaving(true);
    setSaveError(false);
    try {
      await onSave(target);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  const move = (column: string, offset: number) => {
    const next = [...optionalColumns];
    const current = next.indexOf(column);
    const destination = current + offset;
    [next[current], next[destination]] = [next[destination], next[current]];
    onChange([...mandatorySalaryDocumentColumns, ...next]);
  };

  return (
    <>
      <Button
        size="small"
        color="inherit"
        variant="soft"
        startIcon={<Iconify icon="solar:eye-bold" width={18} />}
        aria-haspopup="dialog"
        aria-expanded={popover.open}
        onClick={popover.onOpen}
      >
        Columns
      </Button>
      <CustomPopover
        open={popover.open}
        anchorEl={popover.anchorEl}
        onClose={popover.onClose}
        slotProps={{
          arrow: { placement: 'top-right' },
          paper: {
            role: 'dialog',
            'aria-label': 'Payroll register columns',
            sx: { width: 360, maxWidth: '90vw' },
          },
        }}
      >
        <Stack spacing={1.5} sx={{ p: 2 }}>
          <Typography variant="subtitle2">
            {source === 'personal' ? 'Personal layout' : 'School layout'}
            {modified ? ' (unsaved changes)' : ''}
          </Typography>
          {loadFailed && (
            <Alert
              severity="error"
              action={
                <Button size="small" onClick={onRetry}>
                  Retry
                </Button>
              }
            >
              Saved layouts could not be loaded.
            </Alert>
          )}
          {saveError && (
            <Alert severity="error">
              Could not save the layout. Check for changes and try again.
            </Alert>
          )}
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            <Button size="small" disabled={!layouts || saving} onClick={() => onApply('school')}>
              Use school layout
            </Button>
            {layouts?.personal && (
              <Button size="small" disabled={saving} onClick={() => onApply('personal')}>
                Use personal layout
              </Button>
            )}
          </Stack>
          <Typography variant="caption" color="text.secondary">
            <strong>Always included</strong>{' '}
            {mandatorySalaryDocumentColumns.map((id) => fields.get(id)).join(', ')}
          </Typography>
          <Scrollbar autoHide={false} ariaLabel="Optional columns" sx={{ maxHeight: 288, pr: 1 }}>
            {displayOrder.map((id) => {
              const label = fields.get(id);
              const index = optionalColumns.indexOf(id);
              return (
                <Stack key={id} direction="row" alignItems="center" justifyContent="space-between">
                  <FormControlLabel
                    sx={{ ml: 0 }}
                    label={label}
                    control={
                      <Checkbox
                        size="small"
                        checked={selected.has(id)}
                        disabled={saving}
                        onChange={(_, checked) =>
                          onChange(
                            checked ? [...columns, id] : columns.filter((column) => column !== id)
                          )
                        }
                      />
                    }
                  />
                  {index >= 0 && (
                    <Stack direction="row">
                      <IconButton
                        size="small"
                        aria-label={`Move ${label} up`}
                        disabled={saving || index === 0}
                        onClick={() => move(id, -1)}
                      >
                        <Iconify icon="mdi:chevron-up" width={18} />
                      </IconButton>
                      <IconButton
                        size="small"
                        aria-label={`Move ${label} down`}
                        disabled={saving || index === optionalColumns.length - 1}
                        onClick={() => move(id, 1)}
                      >
                        <Iconify icon="mdi:chevron-down" width={18} />
                      </IconButton>
                    </Stack>
                  )}
                </Stack>
              );
            })}
          </Scrollbar>
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            <Button
              size="small"
              variant="contained"
              disabled={!layouts || saving || (source === 'personal' && !modified)}
              onClick={() => save('personal')}
            >
              Save personal layout
            </Button>
            {layouts?.canManageSchool && (
              <Button
                size="small"
                variant="outlined"
                disabled={saving || (source === 'school' && !modified)}
                onClick={() => save('school')}
              >
                Save school layout
              </Button>
            )}
          </Stack>
        </Stack>
      </CustomPopover>
    </>
  );
}
