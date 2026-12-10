'use client';

import type { FormikProps } from 'formik';

import { GlobalIcons } from 'src/utils/icons';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';

import { SectionCard } from './CollectionCommon';

import type { ICollectionPolicyFormValues } from '../../types/finance-policy.types';

export default function CollectionAllocationSection({
  formik,
  disabled = false,
}: {
  formik: FormikProps<ICollectionPolicyFormValues>;
  disabled?: boolean;
}) {
  const legacy = formik.values.allocationBasis === 'Legacy';
  const priorityHelp =
    'When no fees or charges are selected, the entered amount is allocated across outstanding fees in this priority. Selecting items limits the payment to those items. Ledger grouping does not change payment priority.';
  return (
    <SectionCard
      title="Automatic Payment Priority"
      icon={GlobalIcons.receiptIcon}
      subtitle={
        legacy
          ? `${priorityHelp} This policy retains its existing behavior until you select a new priority.`
          : priorityHelp
      }
    >
      <ShakingTextField
        error={Boolean(formik.touched.allocationBasis && formik.errors.allocationBasis)}
      >
        <CustomSelect
          fullWidth
          disabled={disabled}
          size="small"
          label="Prioritize automatic payments by"
          required
          name="allocationBasis"
          value={formik.values.allocationBasis ?? 'Legacy'}
          options={[
            ...(legacy ? [{ label: 'Existing selection order', value: 'Legacy' }] : []),
            { label: 'Installment first (earliest due)', value: 'Installment' },
            { label: 'Fee structure order', value: 'FeeHead' },
          ]}
          onChange={(value) => formik.setFieldValue('allocationBasis', value)}
          onBlur={() => formik.setFieldTouched('allocationBasis', true)}
          error={Boolean(formik.touched.allocationBasis && formik.errors.allocationBasis)}
          helperText={(formik.touched.allocationBasis && formik.errors.allocationBasis) || undefined}
        />
      </ShakingTextField>
    </SectionCard>
  );
}
