'use client';

import type { FormikProps } from 'formik';

import { getIn } from 'formik';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CustomSelect from 'src/components/custom-select';
import CustomTooltip from 'src/components/custom-tooltip';
import { usePopover } from 'src/components/custom-popover';
import ShakingTextField from 'src/components/shaking-text-field';
import { SearchNotFound } from 'src/components/search-not-found';
import { useId, useRef, useState, Fragment, useLayoutEffect } from 'react';
import {
  Box,
  Menu,
  Stack,
  Alert,
  Table,
  Button,
  Switch,
  Divider,
  MenuItem,
  TableRow,
  TextField,
  TableBody,
  TableCell,
  TableHead,
  Typography,
  IconButton,
  InputAdornment,
  FormControlLabel,
} from '@mui/material';

import { ConcessionSectionCard as SectionCard } from '../concession/ConcessionCommon';
import { isProratedRule, defaultConfiguration, applyAdmissionPreset } from './prorationRuleHelpers';

import type {
  ProrationRuleType,
  IProrationFeeHeadRule,
  IProrationPolicyFormValues,
} from '../../types/finance-policy.types';

const RULE_OPTIONS: { value: ProrationRuleType; label: string }[] = [
  { value: 'DailyProration', label: 'Daily proration' },
  { value: 'MonthlyProration', label: 'Monthly proration' },
];
type PolicyFormik = FormikProps<IProrationPolicyFormValues>;

function fieldError(formik: PolicyFormik, path: string): string | undefined {
  const error = getIn(formik.errors, path);
  return (formik.submitCount > 0 || getIn(formik.touched, path)) && typeof error === 'string'
    ? error
    : undefined;
}
function eventSummary(rule: IProrationFeeHeadRule, withdrawal = false) {
  const enabled = withdrawal ? rule.applyOnEarlyWithdrawal : rule.applyOnAdmission !== false;
  const model = withdrawal ? (rule.earlyWithdrawalRuleType ?? 'NoProration') : rule.ruleType;
  const config = withdrawal ? rule.earlyWithdrawalConfiguration : rule.configuration;
  if (!enabled) return { label: 'Off' };
  if (model === 'FullMonthCharge') return { label: 'Monthly', detail: 'Full month charge' };
  if (model === 'DailyProration')
    return {
      label: 'Daily',
      detail: config?.calculationBasis === 'CalendarDays' ? 'Calendar days' : undefined,
    };
  if (model === 'MonthlyProration')
    return {
      label: 'Monthly',
      detail: config?.cutOffDay != null ? `Cut-off day ${config.cutOffDay}` : undefined,
    };
  return { label: 'No proration' };
}

function EventSummary({ label, detail }: ReturnType<typeof eventSummary>) {
  return (
    <Stack>
      <Typography component="span" variant="body2">
        {label}
      </Typography>
      {detail && (
        <Typography component="span" variant="caption" color="text.secondary">
          {detail}
        </Typography>
      )}
    </Stack>
  );
}

function EventSettings({
  formik,
  index,
  feeHeadLabel,
  disabled,
  withdrawal = false,
  update,
}: {
  formik: PolicyFormik;
  index: number;
  feeHeadLabel: string;
  disabled: boolean;
  withdrawal?: boolean;
  update: (index: number, changes: Partial<IProrationFeeHeadRule>) => void;
}) {
  const rule = formik.values.feeHeadRules[index];
  const eventId = useId();
  const eventName = withdrawal ? 'Early withdrawal' : 'Admission';
  const enabledKey = withdrawal ? 'applyOnEarlyWithdrawal' : 'applyOnAdmission';
  const modelKey = withdrawal ? 'earlyWithdrawalRuleType' : 'ruleType';
  const configKey = withdrawal ? 'earlyWithdrawalConfiguration' : 'configuration';
  const enabled = withdrawal
    ? Boolean(rule.applyOnEarlyWithdrawal)
    : rule.applyOnAdmission !== false;
  const model = withdrawal ? (rule.earlyWithdrawalRuleType ?? 'NoProration') : rule.ruleType;
  const config = (withdrawal ? rule.earlyWithdrawalConfiguration : rule.configuration) ?? {};
  const prefix = `feeHeadRules[${index}]`;
  const configPath = `${prefix}.${configKey}`;
  const modelPath = `${prefix}.${modelKey}`;
  const modelError = fieldError(formik, modelPath);
  const cutoffError = fieldError(formik, `${configPath}.cutOffDay`);
  const strategyError = fieldError(formik, `${configPath}.monthlyRule`);
  const basisError = fieldError(formik, `${configPath}.calculationBasis`);
  const setConfig = (field: string, value: string | number | null) =>
    update(index, { [configKey]: { ...config, [field]: value } });
  const monthlyOptions = [
    { value: 'ChargeNextMonth', label: withdrawal ? 'Waive exit month' : 'Charge from next month' },
    { value: 'HalfMonthRule', label: 'Half month charge' },
    { value: 'FullMonthCharge', label: 'Full month charge' },
  ];
  const description = !enabled
    ? `${eventName} does not reduce the scheduled coverage amount.`
    : model === 'DailyProration'
      ? 'Charge proportionally to active calendar days in the billing period.'
      : model === 'MonthlyProration'
        ? withdrawal
          ? 'Use the last chargeable date to determine the exit-month charge.'
          : 'Use the admission date to determine the first-month charge.'
        : model === 'FullMonthCharge'
          ? withdrawal
            ? 'Charge the exit month in full; exclude later months.'
            : 'Charge each touched calendar month in full.'
          : 'Keep the full scheduled coverage amount for this event.';

  return (
    <Stack
      component="section"
      aria-label={`${eventName} settings for ${feeHeadLabel}`}
      spacing={2}
      sx={{ minWidth: 0 }}
    >
      <Box>
        <FormControlLabel
          sx={{ m: 0, gap: 1, alignItems: 'center' }}
          label={<Typography variant="subtitle2">Apply on {eventName.toLowerCase()}</Typography>}
          control={
            <Switch
              size="small"
              disabled={disabled}
              name={`${prefix}.${enabledKey}`}
              checked={enabled}
              onChange={(_, checked) => update(index, { [enabledKey]: checked })}
            />
          }
        />
      </Box>
      {enabled && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
            alignItems: 'start',
            gap: 2,
          }}
        >
          <ShakingTextField error={Boolean(modelError)}>
            <CustomSelect
              label="Proration model"
              disabled={disabled}
              labelId={`${eventId}-model-label`}
              SelectDisplayProps={{
                'aria-labelledby': `${eventId}-model-label`,
                'aria-describedby':
                  modelError || model === 'NoProration' ? `${eventId}-model-helper` : undefined,
              }}
              helperTextProps={{ id: `${eventId}-model-helper` }}
              name={modelPath}
              options={RULE_OPTIONS.map((option) => ({
                ...option,
                description:
                  option.value === 'DailyProration'
                    ? 'Charge proportionally to active calendar days in the billing period.'
                    : model === 'FullMonthCharge'
                      ? description
                      : withdrawal
                        ? 'Use the last chargeable date to determine the exit-month charge.'
                        : 'Use the admission date to determine the first-month charge.',
              }))}
              labelKey="label"
              valueKey="value"
              optionDescriptionKey="description"
              value={
                model === 'NoProration'
                  ? ''
                  : model === 'FullMonthCharge'
                    ? 'MonthlyProration'
                    : model
              }
              onBlur={() => formik.setFieldTouched(modelPath, true)}
              onChange={(value) =>
                update(index, {
                  [modelKey]: value as ProrationRuleType,
                  [configKey]: {
                    ...defaultConfiguration(value as ProrationRuleType),
                    ...(!withdrawal && { roundOff: rule.configuration.roundOff ?? 'NoRoundOff' }),
                  },
                })
              }
              error={Boolean(modelError)}
              helperText={
                modelError ||
                (model === 'NoProration'
                  ? 'Choose daily or monthly proration, or turn off this event.'
                  : undefined)
              }
            />
          </ShakingTextField>
          {model === 'DailyProration' && (
            <ShakingTextField error={Boolean(basisError)}>
                <CustomSelect
                  label="Calculation basis"
                  disabled={disabled}
                  labelId={`${eventId}-basis-label`}
                  SelectDisplayProps={{
                    'aria-labelledby': `${eventId}-basis-label`,
                    'aria-describedby': basisError ? `${eventId}-basis-helper` : undefined,
                  }}
                  helperTextProps={{ id: `${eventId}-basis-helper` }}
                  required
                  name={`${configPath}.calculationBasis`}
                  options={[{ value: 'CalendarDays', label: 'Calendar days' }]}
                  labelKey="label"
                  valueKey="value"
                  value={config.calculationBasis ?? ''}
                  onChange={(value) => setConfig('calculationBasis', String(value))}
                  onBlur={() => formik.setFieldTouched(`${configPath}.calculationBasis`, true)}
                  error={Boolean(basisError)}
                  helperText={basisError}
                />
              </ShakingTextField>
          )}
          {(model === 'MonthlyProration' || model === 'FullMonthCharge') && (
            <>
              <ShakingTextField error={Boolean(strategyError)}>
                <CustomSelect
                  label="Cut-off behavior"
                  disabled={disabled}
                  labelId={`${eventId}-strategy-label`}
                  SelectDisplayProps={{
                    'aria-labelledby': `${eventId}-strategy-label`,
                    'aria-describedby': strategyError ? `${eventId}-strategy-helper` : undefined,
                  }}
                  helperTextProps={{ id: `${eventId}-strategy-helper` }}
                  required
                  name={`${configPath}.monthlyRule`}
                  options={monthlyOptions}
                  labelKey="label"
                  valueKey="value"
                  value={
                    model === 'FullMonthCharge' ? 'FullMonthCharge' : (config.monthlyRule ?? '')
                  }
                  onChange={(value) => {
                    if (value === 'FullMonthCharge') {
                      update(index, {
                        [modelKey]: 'FullMonthCharge',
                        [configKey]: {
                          ...(!withdrawal && {
                            roundOff: rule.configuration.roundOff ?? 'NoRoundOff',
                          }),
                        },
                      });
                    } else if (model === 'FullMonthCharge') {
                      update(index, {
                        [modelKey]: 'MonthlyProration',
                        [configKey]: {
                          ...defaultConfiguration('MonthlyProration'),
                          ...config,
                          monthlyRule: value,
                        },
                      });
                    } else {
                      setConfig('monthlyRule', String(value));
                    }
                  }}
                  onBlur={() => formik.setFieldTouched(`${configPath}.monthlyRule`, true)}
                  error={Boolean(strategyError)}
                  helperText={strategyError}
                />
              </ShakingTextField>
              {model !== 'FullMonthCharge' && (
                <ShakingTextField error={Boolean(cutoffError)}>
                  <TextField
                    fullWidth
                    disabled={disabled}
                    required
                    size="small"
                    type="number"
                    label="Monthly cut-off day"
                    name={`${configPath}.cutOffDay`}
                    value={config.cutOffDay ?? ''}
                    onChange={(event) =>
                      setConfig(
                        'cutOffDay',
                        event.target.value === '' ? null : Number(event.target.value)
                      )
                    }
                    onBlur={formik.handleBlur}
                    error={Boolean(cutoffError)}
                    helperText={cutoffError}
                    inputProps={{ min: 1, max: 31, step: 1 }}
                  />
                </ShakingTextField>
              )}
              {model !== 'FullMonthCharge' &&
                Number.isInteger(config.cutOffDay) &&
                config.cutOffDay! >= 1 &&
                config.cutOffDay! <= 31 && (
                  <Typography variant="caption" color="text.secondary" sx={{ gridColumn: '1 / -1' }}>
                    {withdrawal
                      ? `Exit on/before day ${config.cutOffDay}: ${config.monthlyRule === 'HalfMonthRule' ? '50%' : '0%'} of exit month. After: full exit month. Later months excluded.`
                      : `Admission on/before day ${config.cutOffDay}: full current month. After: ${config.monthlyRule === 'HalfMonthRule' ? '50% of current month' : 'charge from next month'}.`}
                  </Typography>
                )}
            </>
          )}
        </Box>
      )}
    </Stack>
  );
}

export default function ProrationFeeHeadsSection({
  formik,
  feeHeads = [],
  disabled = false,
}: {
  formik: PolicyFormik;
  feeHeads?: { id: string; feeCategoryName?: string }[];
  disabled?: boolean;
}) {
  const rules = formik.values.feeHeadRules;
  const id = useId();
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const presets = usePopover();
  const query = search.trim().toLocaleLowerCase();
  const categories = new Map(feeHeads.map((head) => [head.id, head.feeCategoryName]));
  const filteredRules = rules
    .map((rule, index) => ({ rule, index, category: categories.get(rule.feeHeadId) }))
    .filter(({ rule, category }) =>
      [rule.feeHeadName || rule.feeHeadId, category].some((value) =>
        value?.toLocaleLowerCase().includes(query)
      )
    );
  const recurringCount = rules.filter((rule) => rule.feeType !== 'OneTime').length;
  const presetsDisabled = disabled || formik.isSubmitting || recurringCount === 0;
  const lastSubmit = useRef(0);
  const proratedCount = rules.filter(isProratedRule).length;
  const showSectionError = formik.submitCount > 0 && !proratedCount;

  useLayoutEffect(() => {
    if (!formik.submitCount) {
      lastSubmit.current = 0;
      return;
    }
    if (
      !formik.submitCount ||
      formik.isValidating ||
      formik.isSubmitting ||
      lastSubmit.current === formik.submitCount
    )
      return;
    lastSubmit.current = formik.submitCount;
    const invalidRows =
      typeof formik.errors.feeHeadRules === 'string'
        ? []
        : rules.filter((rule, index) => getIn(formik.errors, `feeHeadRules[${index}]`));
    if (invalidRows.length) {
      setSearch('');
      setExpandedRows(
        (previous) => new Set([...previous, ...invalidRows.map((rule) => rule.feeHeadId)])
      );
    }
  }, [formik.submitCount, formik.isValidating, formik.isSubmitting, formik.errors, rules]);

  const update = (index: number, changes: Partial<IProrationFeeHeadRule>) => {
    formik.setValues((values) => ({
      ...values,
      feeHeadRules: values.feeHeadRules.map((rule, i) =>
        i === index ? { ...rule, ...changes } : rule
      ),
    }));
  };
  const applyBulkRule = (model: ProrationRuleType) => {
    presets.onClose();
    formik.setValues((values) => ({
      ...values,
      feeHeadRules: applyAdmissionPreset(values.feeHeadRules, model),
    }));
  };

  return (
    <SectionCard
      subtitle={
        disabled
          ? 'Review the saved admission and early withdrawal rules for each fee head.'
          : 'Choose when each recurring fee should be prorated.'
      }
      title="Fee Head Configuration"
      icon="solar:widget-bold-duotone"
      action={
        <Label
          color={proratedCount ? 'success' : 'default'}
          aria-live="polite"
          sx={{ flexShrink: 0 }}
        >
          {proratedCount} / {recurringCount} prorated
        </Label>
      }
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ sm: 'center' }}
        spacing={1}
        sx={{ mb: 1.5 }}
      >
        <TextField
          name="feeHeadSearch"
          label="Search fee heads"
          placeholder="Search by fee head or category…"
          size="small"
          fullWidth
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.preventDefault();
          }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Iconify icon={GlobalIcons.search} width={18} sx={{ color: 'text.secondary' }} />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <CustomTooltip title="Clear fee head search">
                    <IconButton
                      type="button"
                      size="small"
                      aria-label="Clear fee head search"
                      onClick={() => setSearch('')}
                    >
                      <Iconify icon={GlobalIcons.cancel} width={18} />
                    </IconButton>
                  </CustomTooltip>
                </InputAdornment>
              ) : undefined,
            },
          }}
        />
        <Button
          id={`${id}-presets`}
          type="button"
          size="small"
          variant="outlined"
          color="inherit"
          aria-haspopup="menu"
          aria-expanded={presets.open}
          aria-controls={presets.open ? `${id}-preset-menu` : undefined}
          disabled={presetsDisabled}
          endIcon={<Iconify icon="solar:alt-arrow-down-bold" width={16} />}
          onClick={presets.onOpen}
          sx={{
            alignSelf: { xs: 'flex-start', sm: 'center' },
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          Admission presets
        </Button>
        <Menu
          anchorEl={presets.anchorEl}
          open={presets.open && !presetsDisabled}
          onClose={presets.onClose}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{ list: { id: `${id}-preset-menu`, 'aria-labelledby': `${id}-presets` } }}
        >
          <MenuItem onClick={() => applyBulkRule('DailyProration')}>All daily</MenuItem>
          <MenuItem onClick={() => applyBulkRule('MonthlyProration')}>All monthly</MenuItem>
          <MenuItem onClick={() => applyBulkRule('NoProration')}>Reset admission</MenuItem>
        </Menu>
      </Stack>
      {showSectionError && (
        <Alert severity="error" tabIndex={-1} data-validation-error sx={{ mb: 2 }}>
          Enable Daily or Monthly proration for admission or early withdrawal on at least one
          recurring fee head.
        </Alert>
      )}
      {!rules.length ? (
        <Typography color="text.secondary">
          No active fee heads found. Configure fee heads first.
        </Typography>
      ) : !filteredRules.length ? (
        <Stack alignItems="center" spacing={1.5} sx={{ py: 2 }}>
          <SearchNotFound query={search.trim()} sx={{ overflowWrap: 'anywhere' }} />
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.resetFilter} width={18} />}
            onClick={() => setSearch('')}
          >
            Clear Search
          </Button>
        </Stack>
      ) : (
        <Scrollbar
          autoHide={false}
          ariaLabel="Configured fee heads"
          slotProps={{
            contentWrapper: { overscrollBehaviorY: 'contain', overflowX: 'hidden' },
          }}
          sx={{
            // Bound repeated rows independently so the section controls stay accessible.
            maxHeight: { xs: '35dvh', sm: '45dvh' },
            flexGrow: 0,
            border: 1,
            borderColor: 'divider',
            borderRadius: 1.5,
          }}
        >
          <Table
            size="small"
            stickyHeader
            aria-label="Fee Head Configuration"
            sx={{
              tableLayout: 'fixed',
              '& .MuiTableCell-root': {
                px: { xs: 0.75, sm: 1.5 },
                py: 1,
                overflowWrap: 'anywhere',
              },
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell scope="col" sx={{ width: { xs: '35%', sm: '40%' } }}>
                  Fee head
                </TableCell>
                <TableCell scope="col">Admission</TableCell>
                <TableCell scope="col">Early withdrawal</TableCell>
                <TableCell scope="col" align="right" sx={{ width: { xs: 71, sm: 102 } }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredRules.map(({ rule, index, category }) => {
                const oneTime = rule.feeType === 'OneTime';
                const expanded = expandedRows.has(rule.feeHeadId);
                const rowError =
                  typeof formik.errors.feeHeadRules === 'string'
                    ? undefined
                    : getIn(formik.errors, `feeHeadRules[${index}]`);
                const showRowError = formik.submitCount > 0 && Boolean(rowError);
                const toggleId = `${id}-${rule.feeHeadId}`;
                const feeHeadName = rule.feeHeadName || rule.feeHeadId;
                const feeHeadLabel = [feeHeadName, category].filter(Boolean).join(', ');
                const actionLabel = expanded ? 'Collapse' : disabled ? 'View' : 'Edit';
                return (
                  <Fragment key={rule.feeHeadId}>
                    <TableRow>
                      <TableCell component="th" scope="row">
                        <Typography variant="subtitle2" component="span" display="block">
                          {feeHeadName}
                        </Typography>
                        {category && (
                          <Typography variant="caption" color="text.secondary" display="block">
                            {category}
                          </Typography>
                        )}
                        {showRowError && (
                          <Label
                            color="error"
                            sx={{ mt: 0.5, maxWidth: '100%', height: 'auto', whiteSpace: 'normal' }}
                          >
                            Check settings
                          </Label>
                        )}
                      </TableCell>
                      {oneTime ? (
                        <TableCell colSpan={2}>
                          <Typography variant="caption" color="text.secondary">
                            One-time fees cannot be prorated.
                          </Typography>
                        </TableCell>
                      ) : (
                        <>
                          <TableCell>
                            <EventSummary {...eventSummary(rule)} />
                          </TableCell>
                          <TableCell>
                            <EventSummary {...eventSummary(rule, true)} />
                          </TableCell>
                        </>
                      )}
                      <TableCell align="right">
                        {!oneTime && (
                          <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            color="inherit"
                            aria-label={`${actionLabel} ${feeHeadLabel}`}
                            aria-expanded={expanded}
                            aria-controls={expanded ? toggleId : undefined}
                            sx={{ minWidth: 0, px: { xs: 0.5, sm: 1 } }}
                            onClick={() =>
                              setExpandedRows((previous) => {
                                const next = new Set(previous);
                                if (next.has(rule.feeHeadId)) next.delete(rule.feeHeadId);
                                else next.add(rule.feeHeadId);
                                return next;
                              })
                            }
                          >
                            {actionLabel}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                    {oneTime && showRowError && typeof rowError === 'string' && (
                      <TableRow>
                        <TableCell colSpan={4}>
                          <Alert severity="error" tabIndex={-1} data-validation-error>
                            {rowError}
                          </Alert>
                        </TableCell>
                      </TableRow>
                    )}
                    {expanded && !oneTime && (
                      <TableRow id={toggleId}>
                        <TableCell colSpan={4}>
                          <Stack spacing={1.5}>
                            {showRowError && typeof rowError === 'string' && (
                              <Alert severity="error" tabIndex={-1} data-validation-error>
                                {rowError}
                              </Alert>
                            )}
                            <Stack
                              spacing={2}
                              divider={<Divider />}
                              sx={{
                                p: 1.5,
                                borderRadius: 1,
                                bgcolor: 'background.neutral',
                              }}
                            >
                              <EventSettings
                                formik={formik}
                                index={index}
                                feeHeadLabel={feeHeadLabel}
                                disabled={disabled}
                                update={update}
                              />
                              <EventSettings
                                formik={formik}
                                index={index}
                                feeHeadLabel={feeHeadLabel}
                                disabled={disabled}
                                update={update}
                                withdrawal
                              />
                            </Stack>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </Scrollbar>
      )}
    </SectionCard>
  );
}
