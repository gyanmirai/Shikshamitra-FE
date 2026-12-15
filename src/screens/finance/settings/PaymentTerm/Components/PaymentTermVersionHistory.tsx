'use client';

import type { ReactNode } from 'react';
import type { PolicyVersion } from 'src/screens/finance/policies/hooks/useFinancePolicyVersion';
import type {
  PaymentTermVersionResponse,
  PaymentTermVersionHistoryItem,
} from 'src/redux/finance/paymentTerm';

import { useMemo, useState } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import {
  Box,
  Alert,
  Stack,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { DetailGrid, DetailField } from 'src/screens/finance/components/detail-view';
import VersionSidebar from 'src/screens/finance/policies/components/version/VersionSidebar';
import VersionDiffTable from 'src/screens/finance/policies/components/version/VersionDiffTable';
import VersionHistorySection from 'src/screens/finance/policies/components/version/VersionHistorySection';
import {
  formatFinancePolicyVersionField,
  formatFinancePolicyVersionValue,
} from 'src/screens/finance/policies/components/version/finance-policy-version-formatters';

import { paymentTermVersionPresentation } from './paymentTermVersionPresentation';

interface Props {
  versions: PaymentTermVersionResponse[];
  audits?: PaymentTermVersionHistoryItem[];
  selectedVersionId: string;
  onSelect: (id: string) => void;
  auditError: boolean;
  onRetry: () => void;
  children: ReactNode;
}

type ChangedField = PolicyVersion['changedFields'][number];

const isTermSetting = (field: string) => field !== 'Version' && !field.startsWith('Installment ');
const displayValue = (field: string, value: unknown) =>
  value == null ? '—' : formatFinancePolicyVersionValue(field, value).text;

function ChangesTable({ label, fields }: { label: string; fields: ChangedField[] }) {
  return (
    <Table
      size="small"
      aria-label={label}
      sx={{
        tableLayout: 'fixed',
        overflowWrap: 'anywhere',
        '& th, & td': { px: 1, py: 0.75 },
      }}
    >
      <TableHead>
        <TableRow>
          <TableCell scope="col">Field</TableCell>
          <TableCell scope="col">Before</TableCell>
          <TableCell scope="col">After</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {fields.map(({ field, oldValue, newValue }) => (
          <TableRow key={field}>
            <TableCell component="th" scope="row">
              {formatFinancePolicyVersionField(field)}
            </TableCell>
            <TableCell>{displayValue(field, oldValue)}</TableCell>
            <TableCell>{displayValue(field, newValue)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function ScheduleChanges({
  selected,
  current,
  previous,
}: {
  selected: PolicyVersion;
  current: PaymentTermVersionResponse;
  previous?: PaymentTermVersionResponse;
}) {
  const summary = Object.entries(selected.snapshotAfter ?? {}).filter(
    ([name, value]) => isTermSetting(name) && value != null
  );
  const settingsChanges = selected.changedFields.filter(({ field }) => isTermSetting(field));
  const installments = new Map<number, string>();
  previous?.installments.forEach(({ sequence, name }) => installments.set(sequence, name));
  current.installments.forEach(({ sequence, name }) => installments.set(sequence, name));
  const sequences = Array.from(installments.keys()).sort((a, b) => a - b);

  return (
    <VersionHistorySection
      title={previous ? 'Changes' : 'Schedule Summary'}
      helpText={
        previous
          ? 'Compare changed settings and expand installments to review individual edits.'
          : 'Settings and installment count for this saved version. Expand Saved version details to review the schedule.'
      }
      compact
      defaultExpanded
    >
      {previous ? (
        <Stack spacing={1}>
          <Typography variant="subtitle2" component="h4">
            Schedule settings
          </Typography>
          {settingsChanges.length ? (
            <ChangesTable
              label={`Changes in version ${selected.versionNumber}`}
              fields={settingsChanges}
            />
          ) : (
            <Typography variant="body2" color="text.secondary">
              No changes
            </Typography>
          )}
          {sequences.map((sequence) => {
            const prefix = `Installment ${sequence} · `;
            const name = `Installment ${sequence} · ${installments.get(sequence)}`;
            const fields = selected.changedFields
              .filter(({ field }) => field.startsWith(prefix))
              .map((change) => ({ ...change, field: change.field.slice(prefix.length) }));
            return fields.length ? (
              <VersionHistorySection
                key={sequence}
                title={name}
                compact
              >
                <ChangesTable label={`${name} changes`} fields={fields} />
              </VersionHistorySection>
            ) : (
              <Typography
                key={sequence}
                variant="body2"
                color="text.secondary"
                sx={{ overflowWrap: 'anywhere' }}
              >
                {name} · No changes
              </Typography>
            );
          })}
        </Stack>
      ) : (
        <Box sx={{ containerType: 'inline-size' }}>
          <DetailGrid>
            {summary.map(([field, value]) => (
              <DetailField
                key={field}
                label={formatFinancePolicyVersionField(field)}
                value={displayValue(field, value)}
              />
            ))}
          </DetailGrid>
        </Box>
      )}
    </VersionHistorySection>
  );
}

export default function PaymentTermVersionHistory({
  versions,
  audits,
  selectedVersionId,
  onSelect,
  auditError,
  onRetry,
  children,
}: Props) {
  const [showSnapshot, setShowSnapshot] = useState(false);
  const items = useMemo(() => paymentTermVersionPresentation(versions, audits), [versions, audits]);
  const selected = items.find((item) => item.eventId === selectedVersionId);
  const current = versions.find((item) => item.id === selectedVersionId);
  const previous = versions.find(
    (item) => item.versionNumber === (current?.versionNumber ?? 0) - 1
  );
  const previousMissing = selected && selected.versionNumber > 1 && !previous;
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        flex: 1,
        minHeight: 0,
        overflow: 'hidden',
        p: 2,
        gap: 1,
      }}
    >
      <Box
        sx={{
          width: { xs: '100%', md: 240 },
          height: { xs: 208, md: '100%' },
          flexShrink: 0,
          minHeight: 0,
        }}
      >
        <VersionSidebar
          versions={items}
          selectedVersionId={selectedVersionId}
          onSelectVersion={(id) => {
            setShowSnapshot(false);
            onSelect(id);
          }}
        />
      </Box>
      <Scrollbar sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
        <Stack spacing={1} sx={{ pr: { xs: 0.5, sm: 1 }, pb: 1, minWidth: 0 }}>
          {auditError && (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={onRetry}>
                  Retry
                </Button>
              }
            >
              Version snapshots are available, but creator and action details could not be loaded.
            </Alert>
          )}
          {previousMissing && (
            <Alert severity="info">
              The previous version is unavailable. Review the selected schedule in Saved version
              details.
            </Alert>
          )}
          {selected && current && (
            <>
              <VersionDiffTable
                selectedVersion={selected}
                showChanges={false}
                showChangeReason={Boolean(selected.changeReason)}
                compact
              />
              <ScheduleChanges
                key={selectedVersionId}
                selected={selected}
                current={current}
                previous={previous}
              />
            </>
          )}
          <VersionHistorySection
            title="Saved version details"
            helpText="The selected version's saved settings, effective dates, and installment schedule."
            expanded={showSnapshot}
            onChange={() => setShowSnapshot((value) => !value)}
          >
            <Stack spacing={1}>{children}</Stack>
          </VersionHistorySection>
        </Stack>
      </Scrollbar>
    </Box>
  );
}
