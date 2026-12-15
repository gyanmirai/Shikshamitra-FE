'use client';

import { useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { GlobalIcons } from 'src/utils/icons';
import NumericFormatCustom from 'src/components/custom-numeric-format';

import { allocateAdjustmentBulk } from '../utils/allocateAdjustmentBulk';

import type { AdjustmentBulkMode, AdjustmentLineCapacity } from '../utils/allocateAdjustmentBulk';

export default function AdjustmentBulkActions({ lines, selectedIds, entries, onApply, onClearAll }: {
  lines: AdjustmentLineCapacity[];
  selectedIds: string[];
  entries: Record<string, string>;
  onApply: (amounts: Record<string, string>, mode: AdjustmentBulkMode) => void;
  onClearAll: () => void;
}) {
  const [perInstallment, setPerInstallment] = useState('');
  const [total, setTotal] = useState('');
  const [error, setError] = useState('');

  const apply = (mode: AdjustmentBulkMode) => {
    const result = allocateAdjustmentBulk(
      lines, selectedIds, entries, mode === 'perInstallment' ? perInstallment : total, mode
    );
    setError(result.error ?? '');
    if (result.amounts) onApply(result.amounts, mode);
  };
  const clearAll = () => {
    onClearAll();
    setPerInstallment('');
    setTotal('');
    setError('');
  };

  return (
    <Box sx={{ minWidth: 0 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
        <Stack spacing={1} alignItems={{ xs: 'stretch', sm: 'flex-start' }} sx={{ minWidth: 0 }}>
          <NumericFormatCustom fullWidth size="small" name="adjustmentPerInstallment"
            label="Amount per installment" value={perInstallment} decimalScale={2}
            roundToWholeRupees={false}
            onValueChange={(value, source) => {
              if (source.source === 'event') { setPerInstallment(value.value); setError(''); }
            }} />
          <Button type="button" size="small" variant="contained" color="primary"
            startIcon={<Iconify icon="mdi:content-copy" width={18} />}
            disabled={!lines.length || !perInstallment.trim()}
            onClick={() => apply('perInstallment')} sx={{ width: { xs: '100%', sm: 'auto' } }}>
            Apply to all installments
          </Button>
        </Stack>
        <Stack spacing={1} alignItems={{ xs: 'stretch', sm: 'flex-start' }} sx={{ minWidth: 0 }}>
          <NumericFormatCustom fullWidth size="small" name="adjustmentTotalAmount"
            label="Total adjustment amount" value={total} decimalScale={2}
            roundToWholeRupees={false}
            onValueChange={(value, source) => {
              if (source.source === 'event') { setTotal(value.value); setError(''); }
            }} />
          <Button type="button" size="small" variant="contained" color="primary"
            startIcon={<Iconify icon="mdi:equal" width={18} />}
            disabled={!lines.length || !total.trim()}
            onClick={() => apply('equalTotal')} sx={{ width: { xs: '100%', sm: 'auto' } }}>
            Auto-distribute equal
          </Button>
        </Stack>
      </Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mt: 0.75 }}>
        {error && (
          <Typography variant="caption" color="error" component="p" role="alert" sx={{ m: 0 }}>
            {error || `${selectedIds.length} installments checked. Check the installments to adjust, or leave them unchecked to select eligible installments automatically.`}
          </Typography>
        )}
        <Button type="button" size="small" variant="outlined" color="inherit"
          startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
          disabled={!selectedIds.length && !perInstallment && !total && !error}
          onClick={clearAll} sx={{ flexShrink: 0, ml: error ? 0 : 'auto' }}>
          Clear All
        </Button>
      </Stack>
    </Box>
  );
}
