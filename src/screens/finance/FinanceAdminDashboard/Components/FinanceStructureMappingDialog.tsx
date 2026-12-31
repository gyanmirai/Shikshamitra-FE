
import Link from 'next/link';
import { useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Alert, Button, Skeleton, Stack } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { EmptyContent } from 'src/components/empty-content';
import CustomizableTable from 'src/components/customizabaleTable';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { financePaths } from 'src/constants/finance-menu';
import {
  useGetStructureSummariesQuery,
  useGetStructureDetailQuery,
} from 'src/redux/finance/feeStructureWorkspace';
import type { IFeeStructure } from '../../settings/FeeStructure/type';

export function FinanceStructureMappingDialog({
  structure,
  onClose,
}: {
  structure: IFeeStructure;
  onClose: () => void;
}) {
  const classes = structure.classes ?? [];
  const [classId, setClassId] = useState(classes[0]?.id ?? '');
  const [recordId, setRecordId] = useState('');
  const summaries = useGetStructureSummariesQuery(classId ? { standardId: classId } : skipToken);
  const records = summaries.currentData ?? [];
  const activeRecord = records.find((item) => item.id === recordId)?.id ?? records[0]?.id;
  const detail = useGetStructureDetailQuery(activeRecord ?? skipToken);
  const record = detail.currentData;
  const policies = record
    ? [
        {
          id: 'collection',
          family: 'Collection',
          name: record.policyLabels?.collection,
          reference: record.collectionPolicyId,
        },
        {
          id: 'concession',
          family: 'Concession',
          name: record.policyLabels?.concession,
          reference: record.concessionPolicyId,
        },
        {
          id: 'refund',
          family: 'Refund',
          name: record.policyLabels?.refund,
          reference: record.refundPolicyId,
        },
        {
          id: 'proration',
          family: 'Proration',
          name: record.policyLabels?.proration,
          reference: record.prorationPolicyId,
        },
      ].map((policy) => ({
        ...policy,
        name: policy.name ?? (policy.reference ? 'Attached' : 'Not attached'),
      }))
    : [];

  return (
    <CustomDialog
      open
      handleClose={onClose}
      title="Fee Structure Policy Mapping"
      titleIcon={<Iconify icon="mdi:clipboard-list-outline" width={24} />}
      titleInfo={structure.name}
      maxWidth="md"
      hasForm={false}
      guardUnsavedChanges={false}
    >
      <DialogScrollContent scrollBarProps={{ ariaLabel: 'Attached fee structure policies' }}>
        <Stack spacing={2}>
          <CustomSelect
            name="classId"
            label="Class"
            size="small"
            isSearch
            options={classes.map((item) => ({ value: item.id, label: item.name }))}
            value={classId}
            onChange={(value) => {
              setClassId(String(value));
              setRecordId('');
            }}
          />
          <CustomSelect
            name="structureId"
            label="Fee structure"
            size="small"
            isSearch
            options={records.map((item) => ({ value: item.id, label: item.name }))}
            value={activeRecord ?? ''}
            onChange={(value) => setRecordId(String(value))}
          />
          {summaries.isError || detail.isError ? (
            <Alert severity="error">The fee structure policy mapping could not be loaded.</Alert>
          ) : summaries.isFetching || detail.isFetching ? (
            <Skeleton variant="rounded" height={160} />
          ) : policies.length ? (
            <CustomizableTable
              tableId="finance-dashboard-attached-policies"
              tableTitle="Attached policies"
              variant="embedded"
              columns={[
                { id: 'family', label: 'Policy type', rowHeader: true },
                { id: 'name', label: 'Attached policy' },
              ]}
              data={policies}
              showExport={false}
              searchableFields={['family', 'name']}
            />
          ) : (
            <EmptyContent title="No fee structure in this class" sx={{ py: 3 }} />
          )}
          <Button
            component={Link}
            href={financePaths.fees.settings.feeStructure}
            size="small"
            variant="outlined"
            color="inherit"
          >
            Open fee structure settings
          </Button>
        </Stack>
      </DialogScrollContent>
    </CustomDialog>
  );
}
