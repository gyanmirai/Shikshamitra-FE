import type { ReactNode } from 'react';
import type { CustomSelectProps } from 'src/components/custom-select';

import { useId } from 'react';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import {
  Box,
  Stack,
  Table,
  Divider,
  TableRow,
  Checkbox,
  TableCell,
  TableHead,
  TableBody,
  Typography,
  TableContainer,
  FormHelperText,
} from '@mui/material';

type FeeStructureHead = { feeHeadId: string; isOptional: boolean };

export function FeeStructureEditor<Head extends FeeStructureHead>({
  heads,
  renderRow,
  renderGroup,
  optionalError,
  emptyRequired,
  selectionLocked,
  collapsibleGroups,
  comparisonTable,
}: {
  heads: Head[];
  renderRow: (head: Head) => ReactNode;
  renderGroup?: (optional: boolean, rows: ReactNode) => ReactNode;
  optionalError?: string;
  emptyRequired?: ReactNode;
  selectionLocked?: boolean;
  collapsibleGroups?: boolean;
  comparisonTable?: boolean;
}) {
  return (
    <Stack spacing={1.5}>
      {[false, true].map((optional) => {
        const group = heads.filter((head) => head.isOptional === optional);
        const rows = group.length ? group.map(renderRow) : !optional && emptyRequired;
        if (!rows) return null;
        return renderGroup ? (
          renderGroup(optional, rows)
        ) : (
          <FeeHeadSelectionGroup
            key={String(optional)}
            optional={optional}
            error={optional ? optionalError : undefined}
            selectionLocked={selectionLocked}
            collapsible={collapsibleGroups}
            comparisonTable={comparisonTable && group.length > 0}
          >
            {rows}
          </FeeHeadSelectionGroup>
        );
      })}
    </Stack>
  );
}

export function FeeStructureSelect({
  label = 'Fee structure',
  ...props
}: CustomSelectProps<'label' | 'value', false>) {
  const select = <CustomSelect size="small" isSearch label={label} {...props} />;
  return props.required ? (
    <ShakingTextField error={props.error}>{select}</ShakingTextField>
  ) : (
    select
  );
}

export function FeeHeadSelectionGroup({
  optional,
  children,
  error,
  selectionLocked,
  collapsible,
  comparisonTable,
}: {
  optional?: boolean;
  children: ReactNode;
  error?: string;
  selectionLocked?: boolean;
  collapsible?: boolean;
  comparisonTable?: boolean;
}) {
  const title = optional ? 'Optional Fee Heads' : 'Mandatory Fee Heads';
  const errorId = useId();
  return (
    <FormSectionCard
      aria-label={title}
      title={title}
      collapsible={collapsible}
      expandOnError={Boolean(error)}
      titleTypographyProps={{ component: 'h4' }}
      icon="mdi:layers-outline"
      iconSize={16}
      iconContainerSize={28}
      descriptionTooltip={
        optional
          ? selectionLocked
            ? 'These optional fees are included in the confirmed structure.'
            : 'Select the optional fees to include.'
          : 'These fees are included with the selected structure.'
      }
      contentSpacing={1}
      sx={{ minWidth: 0, boxShadow: 'none', containerType: 'inline-size' }}
    >
      <Stack
        role={error ? 'group' : undefined}
        aria-describedby={error ? errorId : undefined}
        divider={<Divider flexItem />}
      >
        {comparisonTable ? (
          <TableContainer>
            <Table
              size="small"
              aria-label={title}
              sx={{
                minWidth: 760,
                tableLayout: 'fixed',
                '& .MuiTableCell-root': { px: 1.5, py: 1, overflowWrap: 'anywhere' },
                '& .MuiTableBody-root .MuiTableCell-root': { verticalAlign: 'middle' },
              }}
            >
              <TableHead>
                <TableRow>
                  <TableCell scope="col" sx={{ width: '22%' }}>
                    Fee head
                  </TableCell>
                  <TableCell scope="col" sx={{ width: '33%' }}>
                    Service dates
                  </TableCell>
                  <TableCell scope="col" align="right" sx={{ width: '15%' }}>
                    Standard rate
                  </TableCell>
                  <TableCell scope="col" align="right" sx={{ width: '15%' }}>
                    Monthly rate
                  </TableCell>
                  <TableCell scope="col" align="right" sx={{ width: '15%' }}>
                    Assigned
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>{children}</TableBody>
            </Table>
          </TableContainer>
        ) : (
          children
        )}
      </Stack>
      {error && (
        <FormHelperText error id={errorId} role="alert">
          {error}
        </FormHelperText>
      )}
    </FormSectionCard>
  );
}

export function FeeHeadSelectionRow({
  name,
  amount,
  details,
  labelAdornment,
  selection,
  datesBeforeAmount = false,
  comparison,
}: {
  name: string;
  amount?: ReactNode;
  details?: ReactNode;
  labelAdornment?: ReactNode;
  selection?: { checked: boolean; disabled: boolean; onChange: (checked: boolean) => void };
  datesBeforeAmount?: boolean;
  comparison?: {
    standardRate?: string;
    monthlyRate?: string;
    assignedAmount?: string;
    breakdown?: ReactNode;
  };
}) {
  const id = useId();
  const nameContent = (
    <Stack direction="row" alignItems="center" spacing={1} useFlexGap sx={{ minWidth: 0 }}>
      {selection && (
        <Checkbox
          size="small"
          checked={selection.checked}
          disabled={selection.disabled}
          onChange={(_, checked) => selection.onChange(checked)}
          slotProps={{ input: { id } }}
          sx={{ flexShrink: 0 }}
        />
      )}
      <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
        <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
          {selection ? <label htmlFor={id}>{name}</label> : name}
        </Typography>
        {labelAdornment}
      </Stack>
    </Stack>
  );

  if (comparison) {
    return (
      <TableRow>
        <TableCell component="th" scope="row">
          {nameContent}
        </TableCell>
        <TableCell>{details ?? '—'}</TableCell>
        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {comparison.standardRate ?? '—'}
        </TableCell>
        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {comparison.monthlyRate ?? '—'}
        </TableCell>
        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) 28px',
              columnGap: 0.5,
              alignItems: 'center',
            }}
          >
            <Typography variant="subtitle2">{comparison.assignedAmount ?? '—'}</Typography>
            {comparison.breakdown}
          </Box>
        </TableCell>
      </TableRow>
    );
  }

  const hasAmount = amount != null;
  return (
    <Box
      component="section"
      aria-label={name}
      sx={{
        py: 1,
        display: 'grid',
        gap: 1,
        alignItems: 'start',
        gridTemplateAreas: details
          ? datesBeforeAmount
            ? '"name" "details" "amount"'
            : '"name" "amount" "details"'
          : hasAmount
            ? '"name" "amount"'
            : '"name"',
        gridTemplateColumns: 'minmax(0, 1fr)',
        '@container (min-width: 240px)': {
          gridTemplateAreas: details ? '"name amount" "details details"' : '"name amount"',
          gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 0.9fr)',
        },
        ...(details && {
          '@container (min-width: 460px)': {
            gridTemplateAreas: datesBeforeAmount
              ? '"name details amount"'
              : '"name amount details"',
            gridTemplateColumns: datesBeforeAmount
              ? 'minmax(0, 1fr) minmax(0, 1.4fr) minmax(0, 1fr)'
              : 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.4fr)',
          },
        }),
      }}
    >
      <Box sx={{ gridArea: 'name', minWidth: 0 }}>{nameContent}</Box>
      {hasAmount && <Box sx={{ gridArea: 'amount', minWidth: 0 }}>{amount}</Box>}
      {details && <Box sx={{ gridArea: 'details', minWidth: 0 }}>{details}</Box>}
    </Box>
  );
}

export function FeeHeadSelectionAmount({
  children,
  deferred = false,
}: {
  children: ReactNode;
  deferred?: boolean;
}) {
  return (
    <Typography
      variant="body2"
      color={deferred ? 'text.secondary' : 'text.primary'}
      sx={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}
    >
      {children}
    </Typography>
  );
}
