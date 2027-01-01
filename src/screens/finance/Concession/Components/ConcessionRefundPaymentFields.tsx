'use client';

import type { ConcessionRefundImpact } from 'src/redux/finance/ConcessionManagement/types';

import { useState, useCallback } from 'react';
import CustomSelect from 'src/components/custom-select';
import { formatNumber } from 'src/utils/formate_number';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { DetailField } from 'src/screens/finance/components/detail-view';
import { Box, Alert, Stack, Divider, TextField, Typography } from '@mui/material';
import { sanitizeFinanceName, isFinancePaymentNameField } from 'src/utils/finance-name';

import {
  isValidConcessionRecipient,
  getConcessionRecipientFields,
  getConcessionRefundBlockerMessage,
  getConcessionRefundMethodOptions,
} from './concessionRefundPayment';

import type { ConcessionRefundPaymentDraft } from './concessionRefundPayment';

interface ConcessionRefundPaymentFieldsProps {
  impact: ConcessionRefundImpact;
  approvedAmount?: number;
  value: ConcessionRefundPaymentDraft;
  onChange: (value: ConcessionRefundPaymentDraft) => void;
  disabled?: boolean;
}

export default function ConcessionRefundPaymentFields({
  impact,
  approvedAmount,
  value,
  onChange,
  disabled,
}: ConcessionRefundPaymentFieldsProps) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const options = getConcessionRefundMethodOptions(impact);
  const fields = getConcessionRecipientFields(value.method);
  const amount = impact.refundRequestAmount ?? 0;
  const missingMethod = touched.concessionRefundMethod && !value.method;
  const markTouched = useCallback((name: string) => {
    setTouched((current) => ({ ...current, [name]: true }));
  }, []);

  return (
    <FormSectionCard title="Refund Payment" contentSpacing={1.5}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 1.5,
        }}
      >
        <DetailField
          label="Amount to refund"
          value={formatNumber(amount, 'INR', { fractionDigits: 2 })}
        />
        {approvedAmount !== undefined && (
          <DetailField
            label="Applied to outstanding fees"
            value={formatNumber(Math.max(0, approvedAmount - amount), 'INR', {
              fractionDigits: 2,
            })}
          />
        )}
      </Box>
      {impact.refundBlocker ? (
        <Alert severity="error">{getConcessionRefundBlockerMessage(impact.refundBlocker)}</Alert>
      ) : (
        <>
          {!options.length ? (
            <Alert severity="error">
              No refund payout methods are available for this approval.
            </Alert>
          ) : (
            <ShakingTextField error={Boolean(missingMethod)}>
              <CustomSelect
                options={options}
                name="concessionRefundMethod"
                label="Refund method"
                required
                fullWidth
                value={value.method}
                disabled={disabled}
                error={Boolean(missingMethod)}
                helperText={missingMethod ? 'Select a refund method.' : undefined}
                onBlur={() => markTouched('concessionRefundMethod')}
                onChange={(method) => {
                  setTouched({});
                  onChange({ method: String(method), paymentDetails: {} });
                }}
              />
            </ShakingTextField>
          )}
          <Alert severity="info">
            Another authorized person must approve the linked request in Refunds before payment.
            {value.method === 'Cash' && ' Do not hand over cash now.'}
          </Alert>
          {fields.map((field) => {
            const fieldValue = value.paymentDetails[field.name] ?? '';
            const invalid = touched[field.name] && !isValidConcessionRecipient(field, fieldValue);
            return (
              <TextField
                key={field.name}
                name={field.name}
                label={field.label}
                required={field.required}
                size="small"
                fullWidth
                disabled={disabled}
                error={Boolean(invalid)}
                helperText={
                  invalid
                    ? fieldValue.trim()
                      ? field.patternMessage || 'Enter a valid value.'
                      : 'This field is required.'
                    : undefined
                }
                value={fieldValue}
                slotProps={{
                  htmlInput: {
                    maxLength: field.maxLength,
                    ...(field.type === 'numbers' && { inputMode: 'numeric' }),
                  },
                }}
                onBlur={() => markTouched(field.name)}
                onChange={(event) => {
                  let next = event.target.value;
                  if (isFinancePaymentNameField(field.name)) next = sanitizeFinanceName(next);
                  if (field.type === 'numbers') next = next.replace(/\D/g, '');
                  if (field.type === 'uppercase')
                    next = next.toUpperCase().replace(/[^A-Z0-9]/g, '');
                  onChange({
                    ...value,
                    paymentDetails: { ...value.paymentDetails, [field.name]: next },
                  });
                }}
              />
            );
          })}
        </>
      )}
      {!!impact.refundSources?.length && (
        <>
          <Divider />
          <Stack spacing={0.75}>
            <Typography variant="subtitle2">Original receipts</Typography>
            {impact.refundSources.map((source) => (
              <DetailField
                key={source.receiptId}
                label={source.receiptNumber || 'Receipt number unavailable'}
                value={formatNumber(source.amount, 'INR', { fractionDigits: 2 })}
                layout="inline"
              />
            ))}
          </Stack>
        </>
      )}
    </FormSectionCard>
  );
}
