import type { ReactNode } from 'react';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { ConcessionEligibleDueFee } from 'src/redux/finance/ConcessionManagement/types';

import { useId, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import CustomAccordion from 'src/components/custom-accordian';
import CustomizableTable from 'src/components/customizabaleTable';
import { roundUpWithinAmount } from 'src/utils/whole-rupee-amount';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import {
  Box,
  Stack,
  Button,
  Checkbox,
  Typography,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';

import ConcessionBulkActions from './ConcessionBulkActions';
import { allocateConcessionBulk } from './concessionBulkAllocation';
import { concessionInstallmentLabel } from '../concessionInstallmentLabel';

import type { ConcessionBulkMode } from './concessionBulkAllocation';

const entryMethods: { value: ConcessionBulkMode | 'manual'; label: string; icon: string }[] = [
  { value: 'equalTotal', label: 'Split a total', icon: GlobalIcons.distributeAmount },
  { value: 'perInstallment', label: 'Same per installment', icon: GlobalIcons.copy },
  { value: 'manual', label: 'Enter by installment', icon: GlobalIcons.edit },
];
type Coverage = 'partial' | 'total';

export default function RequestEnteredInstallmentTable({
  formik,
  lines,
  allLines,
  validationErrors,
  percentage,
  maximum,
  enteredTotal,
  tableKey,
  guided = false,
  breakdownFooter,
}: {
  formik: any;
  lines: ConcessionEligibleDueFee[];
  allLines: ConcessionEligibleDueFee[];
  validationErrors: Record<string, string>;
  percentage: boolean;
  maximum: number;
  enteredTotal: number;
  tableKey: string;
  guided?: boolean;
  breakdownFooter?: ReactNode;
}) {
  const descriptionPrefix = useId();
  const [coverage, setCoverage] = useState<Coverage>('partial');
  const [method, setMethod] = useState<ConcessionBulkMode | 'manual'>('equalTotal');
  const [breakdownOpen, setBreakdownOpen] = useState(() =>
    lines.some((line) => Boolean(validationErrors[line.dueFeeId]))
  );
  const [targetIds, setTargetIds] = useState(() => lines.map((line) => line.dueFeeId));
  const targets = lines
    .filter((line) => targetIds.includes(line.dueFeeId))
    .map((line) => line.dueFeeId);
  const allChecked = lines.length > 0 && targets.length === lines.length;
  const disabled = Boolean(formik.isSubmitting);
  const entries: Record<string, number | string> = formik.values.dueFeeEntries || {};
  const money = (amount: number) => formatNumber(amount, 'INR');
  const totalMode = guided && coverage === 'total';
  const installmentFieldsDisabled = disabled || totalMode;
  const eligibleTotal = totalMode
    ? lines.reduce((sum, line) => sum + line.eligibleConcessionAmount, 0)
    : 0;
  const fullAllocation = totalMode
    ? allocateConcessionBulk({
        lines: allLines,
        targetIds: lines.map((line) => line.dueFeeId),
        entries,
        maximum,
        percentage,
        decimalPlaces: percentage ? 2 : 0,
        mode: percentage ? 'perInstallment' : 'equalTotal',
        value: percentage ? '100' : String(eligibleTotal),
      })
    : undefined;
  const fullAllocationError = fullAllocation?.error?.startsWith(
    'Total concession exceeds the request allowance.'
  )
    ? 'The remaining policy allowance cannot cover the full eligible amount for this fee.'
    : fullAllocation?.error;
  const errorFor = (line: ConcessionEligibleDueFee) =>
    validationErrors[line.dueFeeId] ||
    (formik.touched.dueFeeEntries?.[line.dueFeeId] && formik.errors.dueFeeEntries?.[line.dueFeeId]);
  const columns: IColumn[] = [
    {
      id: 'bulkTarget',
      label: (
        <Checkbox
          size="small"
          checked={allChecked}
          indeterminate={targets.length > 0 && !allChecked}
          disabled={installmentFieldsDisabled || !lines.length}
          slotProps={{ input: { 'aria-label': 'Select all installments for bulk actions' } }}
          onChange={() => setTargetIds(allChecked ? [] : lines.map((line) => line.dueFeeId))}
        />
      ),
      width: 56,
      minWidth: 56,
      maxWidth: 56,
      excludeFromExport: true,
      render: (_, row) => (
        <Checkbox
          size="small"
          checked={targets.includes(row.dueFeeId)}
          disabled={installmentFieldsDisabled}
          slotProps={{
            input: {
              'aria-label': `Select ${concessionInstallmentLabel(row.installmentLabel, row.year)} ${row.feeHeadName} for bulk actions`,
            },
          }}
          onChange={() =>
            setTargetIds((previous) =>
              previous.includes(row.dueFeeId)
                ? previous.filter((id) => id !== row.dueFeeId)
                : [...previous, row.dueFeeId]
            )
          }
        />
      ),
    },
    {
      id: 'installmentLabel',
      label: 'Installment / fee',
      minWidth: 140,
      rowHeader: true,
      render: (_, row) => (
        <>
          <Typography variant="body2">
            {concessionInstallmentLabel(row.installmentLabel, row.year)}
          </Typography>
          {tableKey === 'all' && (
            <Typography variant="caption" color="text.secondary">
              {row.feeHeadName}
            </Typography>
          )}
        </>
      ),
    },
    {
      id: 'eligibleConcessionAmount',
      label: 'Eligible',
      minWidth: 90,
      align: 'right',
      render: (value) => money(value),
    },
    {
      cellSx: { textAlign: 'right' as const },
      id: 'concessionValue',
      label: percentage ? 'Concession %' : 'Concession amount',
      minWidth: 156,
      render: (_, row) => {
        const line = row as ConcessionEligibleDueFee;
        const value = Number(entries[line.dueFeeId] || 0);
        const available = Math.min(
          percentage ? maximum : line.eligibleConcessionAmount,
          Math.max(0, Number((maximum - enteredTotal + value).toFixed(2)))
        );
        const error = errorFor(line);
        const description = percentage
          ? `Maximum: ${maximum}% per request. Available for this installment: ${available}%`
          : `Available for this installment: ${money(available)}`;
        const descriptionId = `${descriptionPrefix}-${line.dueFeeId}-allowance`;
        return (
          <>
            <NumericFormatCustom
              fullWidth
              size="small"
              name={`dueFeeEntries.${line.dueFeeId}`}
              label={percentage ? 'Concession %' : 'Concession amount'}
              value={entries[line.dueFeeId] ?? ''}
              disabled={installmentFieldsDisabled}
              roundToWholeRupees={false}
              decimalScale={2}
              prefix={percentage ? '' : '₹ '}
              suffix={percentage ? '%' : ''}
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: {
                  'aria-label': `${line.installmentLabel} ${line.feeHeadName} ${percentage ? 'concession percentage' : 'concession amount'}`,
                  ...(!error && { 'aria-describedby': descriptionId }),
                },
              }}
              isAllowed={({ floatValue }) =>
                floatValue === undefined || (floatValue >= 0 && floatValue <= available)
              }
              onValueChange={(input, source) => {
                if (source.source === 'event')
                  formik.setFieldValue('dueFeeEntries', {
                    ...entries,
                    [line.dueFeeId]: input.value,
                  });
              }}
              onBlur={formik.handleBlur}
              error={Boolean(error)}
              helperText={error || undefined}
              FormHelperTextProps={{ sx: { mt: 0.5, mx: 0 } }}
            />
            <Box component="span" id={descriptionId} hidden>
              {description}
            </Box>
          </>
        );
      },
    },
    ...(percentage
      ? [
          {
            id: 'reduction',
            label: 'Reduction',
            minWidth: 100,
            align: 'right',
            render: (_, row) => {
              const line = row as ConcessionEligibleDueFee;
              const value = Number(entries[line.dueFeeId] || 0);
              const estimate = percentage
                ? roundUpWithinAmount(
                    (line.eligibleConcessionAmount * value) / 100,
                    line.eligibleConcessionAmount
                  )
                : Math.min(value, line.eligibleConcessionAmount);
              return errorFor(line) ? '—' : `−${money(estimate)}`;
            },
          } satisfies IColumn,
        ]
      : []),
  ];

  if (!lines.length)
    return (
      <Typography color="text.secondary" sx={{ py: 1 }}>
        Select eligible fee heads to enter installment amounts.
      </Typography>
    );

  const installmentBreakdown = (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      <CustomizableTable
        tableId={`concession-request-installments-${tableKey}`}
        tableTitle="Installment concessions"
        variant="embedded"
        columnVisibility={{ concessionValue: !totalMode }}
        columns={columns.map((column) => ({
          ...column,
          isFilter: false,
          isSort: false,
          headerSx: {
            px: 1,
            py: 0.5,
            // Outlined input labels use layer 1 and must scroll underneath these headers.
            zIndex: 2,
            bgcolor: 'background.neutral',
            backgroundImage: 'none',
          },
        }))}
        data={lines.map((line) => ({ ...line, id: line.dueFeeId }))}
        showToolbar={false}
        showColumns={false}
        showExport={false}
        showFullScreen={false}
        isSearch={false}
        isFilter={false}
        isPagination={false}
        isShowedDense={false}
        wrapperProps={{ sx: { flex: '0 0 auto', minWidth: 0 } }}
        tableContainerProps={{
          sx: {
            height: 'auto',
            maxHeight: 360,
            '& .MuiTableCell-body': { px: 1, py: 0.75 },
          },
        }}
      />
      {breakdownFooter}
    </Stack>
  );

  return (
    <>
      {guided && (
        <ToggleButtonGroup
          exclusive
          size="small"
          value={coverage}
          disabled={disabled}
          aria-label="Concession coverage"
          onChange={(_, next: Coverage | null) => {
            if (next) setCoverage(next);
          }}
          sx={{ mb: 1.5, '& .MuiToggleButton-root': { textTransform: 'none' } }}
        >
          <ToggleButton value="partial">Partial concession</ToggleButton>
          <ToggleButton value="total">Total concession</ToggleButton>
        </ToggleButtonGroup>
      )}
      {totalMode && (
        <Stack spacing={0.75} sx={{ mb: 1.5 }}>
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
            <Typography variant="body2">
              Full eligible amount <strong>{money(eligibleTotal)}</strong>
            </Typography>
            <Button
              type="button"
              size="small"
              color="inherit"
              variant="outlined"
              aria-label="Apply total concession"
              aria-describedby={`${descriptionPrefix}-coverage`}
              disabled={disabled || !fullAllocation?.entries}
              onClick={() => {
                if (!disabled && fullAllocation?.entries) {
                  formik.setFieldValue('dueFeeEntries', fullAllocation.entries);
                }
              }}
            >
              Apply
            </Button>
          </Stack>
          <Typography
            id={`${descriptionPrefix}-coverage`}
            variant="caption"
            color={fullAllocationError ? 'text.primary' : 'text.secondary'}
            role={fullAllocationError ? 'status' : undefined}
          >
            {fullAllocationError || 'Apply covers all eligible installments for this fee.'}
          </Typography>
        </Stack>
      )}
      <Box hidden={totalMode}>
        <ConcessionBulkActions
          lines={allLines}
          targetIds={targets}
          entries={entries}
          maximum={maximum}
          percentage={percentage}
          decimalPlaces={percentage ? 2 : 0}
          disabled={disabled}
          visibleMode={guided ? method : undefined}
          methodControls={
            guided && (
              <Stack
                role="group"
                aria-label="Concession entry method"
                direction="row"
                alignItems="center"
                flexWrap="wrap"
                gap={1}
              >
                {entryMethods.map(({ value, label, icon }) => (
                  <Button
                    key={value}
                    type="button"
                    size="small"
                    color="inherit"
                    variant={method === value ? 'contained' : 'outlined'}
                    aria-pressed={method === value}
                    disabled={disabled}
                    startIcon={<Iconify icon={icon} width={18} aria-hidden />}
                    onClick={() => setMethod(value)}
                  >
                    {label}
                  </Button>
                ))}
              </Stack>
            )
          }
          onApply={(nextEntries) => formik.setFieldValue('dueFeeEntries', nextEntries)}
        />
      </Box>
      {guided && (totalMode || method !== 'manual') ? (
        <Box
          sx={{
            border: 1,
            borderColor: 'divider',
            borderRadius: 2,
            overflow: 'hidden',
            '& .MuiAccordionSummary-root': { border: 0 },
            '& .MuiAccordionSummary-root.Mui-expanded': {
              borderBottom: 1,
              borderColor: 'divider',
            },
          }}
        >
          <CustomAccordion
            title="View installment breakdown"
            expanded={breakdownOpen}
            onChange={() => setBreakdownOpen(!breakdownOpen)}
            content={installmentBreakdown}
          />
        </Box>
      ) : (
        installmentBreakdown
      )}
    </>
  );
}
