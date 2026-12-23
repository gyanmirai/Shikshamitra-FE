'use client';

import React from 'react';
import { Iconify } from 'src/components/iconify';
import { GlobalIcons } from 'src/utils/icons';
import { formatNumber } from 'src/utils/formate_number';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { Box, Chip, Button, Tooltip, Checkbox, ButtonBase, Typography } from '@mui/material';

import type { IFeeHeadPayment } from '../types';

export interface FeeHeadGroupHeaderProps {
  feeHead: IFeeHeadPayment;
  selectedMonths: string[];
  isOpen: boolean;
  contentId?: string;
  headerId?: string;
  totalRefundInput: number;
  totalRefundable: number;
  mode?: 'refund' | 'adjustment';
  selectedReceiptId?: string;
  selectedPayerKey?: string;
  onCheckboxToggle: () => void;
  onExpandToggle: () => void;
  applyInAllState?: { amount: number | string };
  isFullRefund?: boolean;
  onApplyInAllAmountChange?: (amount: number | string) => void;
  onApplyInAll?: () => void;
  refundTotalAction?: React.ReactNode;
}

const FeeHeadGroupHeader: React.FC<FeeHeadGroupHeaderProps> = ({
  feeHead,
  selectedMonths,
  isOpen,
  contentId,
  headerId,
  totalRefundInput,
  totalRefundable,
  mode = 'refund',
  selectedReceiptId,
  selectedPayerKey,
  onCheckboxToggle,
  onExpandToggle,
  applyInAllState = { amount: '' },
  isFullRefund = false,
  onApplyInAllAmountChange,
  onApplyInAll,
  refundTotalAction,
}): React.ReactElement => {
  const isAdj = mode === 'adjustment';
  const summaryId = React.useId();
  const refundableItems = feeHead.items.filter((i) => i.refundable > 0);
  const selectableItems = refundableItems.filter(
    (item) =>
      isAdj ||
      ((!selectedReceiptId || item.sourceReceiptId === selectedReceiptId) &&
        (!selectedPayerKey || item.sourcePayerKey === selectedPayerKey))
  );
  const selectedCount = refundableItems.filter((i) => selectedMonths.includes(i.month)).length;
  const isAllSelected =
    selectableItems.length > 0 &&
    selectableItems.every((item) => selectedMonths.includes(item.month));
  const isPartialSelected = selectedCount > 0 && !isAllSelected;
  const hasSelectable = selectableItems.length > 0;
  const hasSelectedMonths = selectedMonths.length > 0;
  const showRefundSummary = !isAdj && hasSelectedMonths;
  const showGroupedSummary = isAdj || showRefundSummary;
  const showPerInstallment = !isAdj && !isFullRefund && (hasSelectedMonths || (isOpen && hasSelectable));
  const hasValidApplyAmount =
    String(applyInAllState.amount).trim() !== '' &&
    Number.isFinite(Number(applyInAllState.amount)) &&
    Number(applyInAllState.amount) > 0;

  return (
    <Box
      sx={{
        px: isAdj ? 2 : 1,
        py: isAdj ? 1 : 0,
        bgcolor: 'background.neutral',
        color: 'text.primary',
        minWidth: 0,
        borderBottom: isOpen ? 1 : 0,
        borderColor: 'divider',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: isAdj ? 1 : 0.5, minWidth: 0 }}>
        <Tooltip
          title={
            !hasSelectable && refundableItems.length > 0
              ? selectedPayerKey &&
                refundableItems.some((item) => item.sourcePayerKey !== selectedPayerKey)
                ? 'Clear selected installments to choose a different payment account.'
                : 'Clear the selected installments to choose this receipt.'
              : !hasSelectable
                ? isAdj
                  ? 'No adjustable months for this fee head'
                  : 'No refundable months for this fee head'
                : ''
          }
          placement="top"
        >
          <span>
            <Checkbox
              size="small"
              checked={isAllSelected}
              indeterminate={isPartialSelected}
              disabled={!hasSelectable}
              inputProps={{
                'aria-label': `Select ${isAdj ? 'adjustable' : 'refundable'} installments for ${feeHead.feeHeadName}`,
              }}
              onChange={onCheckboxToggle}
              onClick={(e) => e.stopPropagation()}
              sx={
                isAdj
                  ? undefined
                  : {
                      '&.Mui-focusVisible': { outlineOffset: -2 },
                      '@media (pointer: coarse)': { minWidth: 44, minHeight: 44 },
                    }
              }
            />
          </span>
        </Tooltip>

        <Box component="h3" sx={{ m: 0, flex: 1, minWidth: 0 }}>
          <ButtonBase
            type="button"
            aria-label={(isOpen ? 'Collapse ' : 'Expand ') + feeHead.feeHeadName}
            aria-describedby={summaryId}
            aria-expanded={isOpen}
            aria-controls={contentId}
            onClick={onExpandToggle}
            sx={{
              width: 1,
              minWidth: 0,
              minHeight: isAdj ? 44 : 40,
              py: 0.5,
              '@media (pointer: coarse)': { minHeight: 44 },
              display: showGroupedSummary ? 'grid' : 'flex',
              alignItems: 'center',
              gap: isAdj ? 2 : 1,
              ...(showGroupedSummary && {
                gridTemplateColumns: {
                  xs: 'minmax(0, 1fr) auto',
                  md: isAdj ? 'minmax(0, 1fr) minmax(0, auto) auto' : 'minmax(0, 1fr) auto auto',
                },
                columnGap: 2,
                rowGap: 0.5,
              }),
              textAlign: 'left',
              borderRadius: 1,
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'primary.main',
                outlineOffset: isAdj ? 2 : -2,
              },
            }}
          >
            <Typography
              id={headerId}
              component="span"
              variant={isAdj ? 'subtitle1' : 'body2'}
              sx={{ flex: 1, minWidth: 0, fontWeight: 600, overflowWrap: 'anywhere' }}
            >
              {feeHead.feeHeadName}
            </Typography>
            <Box
              component="span"
              id={showGroupedSummary ? summaryId : undefined}
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: isAdj ? 1 : 0.75,
                minWidth: 0,
                ...(showGroupedSummary && {
                  gridColumn: { xs: '1 / -1', md: 2 },
                  gridRow: { xs: 2, md: 1 },
                  justifyContent: { xs: 'flex-start', md: 'flex-end' },
                }),
              }}
            >
              {showRefundSummary ? (
                <>
                  <Typography component="span" variant="body2" color="text.secondary">
                    Selected: {selectedMonths.length} of {refundableItems.length} refundable
                  </Typography>
                  <Typography component="span" variant="body2" color="text.secondary">
                    Max refundable: {formatNumber(totalRefundable, 'INR', { fractionDigits: 2 })}
                  </Typography>
                  <Typography
                    component="span"
                    variant="body2"
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    Refund amount: {formatNumber(totalRefundInput, 'INR', { fractionDigits: 2 })}
                  </Typography>
                </>
              ) : (
                <Typography
                  id={showGroupedSummary ? undefined : summaryId}
                  component="span"
                  variant={isAdj ? 'body2' : 'caption'}
                  color="text.secondary"
                >
                  {refundableItems.length} {isAdj ? 'adjustable' : 'refundable'}
                  {isAdj && feeHead.totalAdjustable != null && ' · Adjustable balance '}
                  {isAdj && feeHead.totalAdjustable != null && (
                    <Box
                      component="span"
                      sx={{
                        color: 'text.primary',
                        fontWeight: 600,
                        fontVariantNumeric: 'tabular-nums',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {formatNumber(feeHead.totalAdjustable, 'INR', { fractionDigits: 2 })}
                    </Box>
                  )}
                </Typography>
              )}
              {refundableItems.length === 0 && (
                <Chip
                  component="span"
                  label={isAdj ? 'Fully adjusted' : 'Fully refunded'}
                  size="small"
                  color="default"
                  variant="soft"
                />
              )}
              {isAdj && hasSelectedMonths && (
                <>
                  {(selectedCount < refundableItems.length ||
                    feeHead.totalAdjustable == null ||
                    Math.round(totalRefundable * 100) !== Math.round(feeHead.totalAdjustable * 100)) && (
                    <Typography component="span" variant="body2" color="text.secondary">
                      Selected balance {formatNumber(totalRefundable, 'INR', { fractionDigits: 2 })}
                    </Typography>
                  )}
                  <Typography component="span" variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    Adjustment {formatNumber(totalRefundInput, 'INR', { fractionDigits: 2 })}
                  </Typography>
                </>
              )}
            </Box>
            <Iconify
              icon="mdi:chevron-down"
              width={isAdj ? 20 : 16}
              sx={{
                flexShrink: 0,
                ...(showGroupedSummary && { gridColumn: { xs: 2, md: 3 }, gridRow: 1 }),
                transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              }}
            />
          </ButtonBase>
        </Box>
      </Box>
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          flexWrap: 'wrap',
          justifyContent: 'flex-end',
          alignItems: { sm: 'flex-start' },
          gap: 2,
          '&:not(:empty)': { py: 1 },
        }}
      >
        {showPerInstallment && (
          <Box
            display="flex"
            alignItems="center"
            gap={2}
            sx={{
              width: { xs: 1, sm: 'auto' },
              order: { xs: 1, sm: 0 },
              justifyContent: 'flex-end',
              flexShrink: 0,
            }}
          >
            <NumericFormatCustom
              size="small"
              label="Amount per installment"
              fullWidth
              disabled={!hasSelectedMonths}
              name={`apply-amount-${feeHead.feeHeadId}`}
              roundToWholeRupees={false}
              decimalScale={2}
              value={applyInAllState.amount}
              onValueChange={(vals, source) => {
                if (source.source === 'event') onApplyInAllAmountChange?.(vals.value);
              }}
              onClick={(e: React.MouseEvent) => e.stopPropagation()}
              inputProps={{
                'aria-label': `Amount for selected installments in ${feeHead.feeHeadName}`,
                style: {
                  fontVariantNumeric: 'tabular-nums',
                },
              }}
              sx={{
                width: { xs: 'auto', sm: 180 },
                minWidth: 140,
                flex: { xs: 1, sm: 'initial' },
              }}
            />
            <Tooltip
              title={
                !hasSelectedMonths
                  ? 'Select installments first'
                  : hasValidApplyAmount
                    ? `Replace amounts for ${selectedMonths.length} selected installment${selectedMonths.length !== 1 ? 's' : ''}, up to each refundable balance`
                    : 'Enter an amount first'
              }
            >
              <span>
                <Button
                  type="button"
                  size="small"
                  variant="outlined"
                  color="inherit"
                  startIcon={<Iconify icon={GlobalIcons.approvedIcon} />}
                  disabled={!hasSelectedMonths || !hasValidApplyAmount}
                  onClick={(e) => {
                    e.stopPropagation();
                    onApplyInAll?.();
                  }}
                >
                  Apply
                </Button>
              </span>
            </Tooltip>
          </Box>
        )}
        {isOpen && hasSelectable && refundTotalAction}
      </Box>
    </Box>
  );
};

export default FeeHeadGroupHeader;
