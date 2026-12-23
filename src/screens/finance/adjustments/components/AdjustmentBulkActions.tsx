'use client';

import { useId, useState } from 'react';
import { Box, Button, Stack } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { GlobalIcons } from 'src/utils/icons';
import NumericFormatCustom from 'src/components/custom-numeric-format';

import { allocateAdjustmentBulk } from '../utils/allocateAdjustmentBulk';

import type { AdjustmentBulkMode, AdjustmentLineCapacity } from '../utils/allocateAdjustmentBulk';

export default function AdjustmentBulkActions({
  lines,
  selectedIds,
  entries,
  onApply,
  onClearAll,
}: {
  lines: AdjustmentLineCapacity[];
  selectedIds: string[];
  entries: Record<string, string>;
  onApply: (amounts: Record<string, string>, mode: AdjustmentBulkMode) => void;
  onClearAll: () => void;
}) {
  const id = useId();
  const [perInstallment, setPerInstallment] = useState('');
  const [total, setTotal] = useState('');
  const [error, setError] = useState<{ mode: AdjustmentBulkMode; message: string }>();

  const apply = (mode: AdjustmentBulkMode) => {
    const result = allocateAdjustmentBulk(
      lines,
      selectedIds,
      entries,
      mode === 'perInstallment' ? perInstallment : total,
      mode
    );
    setError(result.error ? { mode, message: result.error } : undefined);
    if (result.amounts) onApply(result.amounts, mode);
  };
  const clearAll = () => {
    onClearAll();
    setPerInstallment('');
    setTotal('');
    setError(undefined);
  };

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          md: 'repeat(2, minmax(0, 1fr))',
          lg: 'repeat(2, minmax(0, 1fr)) auto',
        },
        gap: 2,
        alignItems: 'start',
        minWidth: 0,
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row', md: 'column', lg: 'row' }}
        spacing={1}
        alignItems={{ xs: 'stretch', sm: 'flex-start', md: 'stretch', lg: 'flex-start' }}
        sx={{ minWidth: 0 }}
      >
        <NumericFormatCustom
          id={`${id}-per-installment`}
          fullWidth
          size="small"
          name="adjustmentPerInstallment"
          label="Amount per installment"
          value={perInstallment}
          decimalScale={2}
          roundToWholeRupees={false}
          error={error?.mode === 'perInstallment'}
          helperText={error?.mode === 'perInstallment' ? error.message : undefined}
          slotProps={{
            formHelperText: { role: error?.mode === 'perInstallment' ? 'alert' : undefined },
          }}
          onValueChange={(value, source) => {
            if (source.source === 'event') {
              setPerInstallment(value.value);
              setError((current) => (current?.mode === 'perInstallment' ? undefined : current));
            }
          }}
        />
        <Button
          type="button"
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.copy} width={18} />}
          disabled={!lines.length || !perInstallment.trim()}
          onClick={() => apply('perInstallment')}
          sx={{ flexShrink: 0, mt: { sm: 0.5, md: 0, lg: 0.5 } }}
        >
          Apply amount
        </Button>
      </Stack>
      <Stack
        direction={{ xs: 'column', sm: 'row', md: 'column', lg: 'row' }}
        spacing={1}
        alignItems={{ xs: 'stretch', sm: 'flex-start', md: 'stretch', lg: 'flex-start' }}
        sx={{ minWidth: 0 }}
      >
        <NumericFormatCustom
          id={`${id}-distribution-amount`}
          fullWidth
          size="small"
          name="adjustmentTotalAmount"
          label="Amount to distribute"
          value={total}
          decimalScale={2}
          roundToWholeRupees={false}
          error={error?.mode === 'equalTotal'}
          helperText={error?.mode === 'equalTotal' ? error.message : undefined}
          slotProps={{
            formHelperText: { role: error?.mode === 'equalTotal' ? 'alert' : undefined },
          }}
          onValueChange={(value, source) => {
            if (source.source === 'event') {
              setTotal(value.value);
              setError((current) => (current?.mode === 'equalTotal' ? undefined : current));
            }
          }}
        />
        <Button
          type="button"
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.distributeAmount} width={18} />}
          disabled={!lines.length || !total.trim()}
          onClick={() => apply('equalTotal')}
          sx={{ flexShrink: 0, mt: { sm: 0.5, md: 0, lg: 0.5 } }}
        >
          Distribute total
        </Button>
      </Stack>
      <Button
        type="button"
        size="small"
        variant="outlined"
        color="inherit"
        startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
        disabled={!selectedIds.length && !perInstallment && !total && !error}
        onClick={clearAll}
        sx={{ justifySelf: 'end', gridColumn: { md: '1 / -1', lg: 'auto' }, mt: { lg: 0.5 } }}
      >
        Clear all
      </Button>
    </Box>
  );
}
