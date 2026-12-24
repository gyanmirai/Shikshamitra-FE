import type { FormikErrors } from 'formik';

import { useId } from 'react';
import { Label } from 'src/components/label';
import ShakingTextField from 'src/components/shaking-text-field';
import {
  Grid,
  Stack,
  Paper,
  Select,
  MenuItem,
  Checkbox,
  TextField,
  InputLabel,
  Typography,
  FormControl,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import type { LeavePaidType } from '../leave-policy-types';
import type { EntitlementMode, LeavePolicyRuleFormValue } from './leave-policy-form-model';

const ruleCheckboxSx = {
  m: 0,
  width: '100%',
  minHeight: 40,
  alignItems: 'center',
  '& .MuiFormControlLabel-label': {
    fontSize: 14,
    lineHeight: 1.25,
    overflowWrap: 'anywhere',
  },
};

export function RuleSection({
  title,
  bucket,
  rule,
  errors = {},
  setRuleValue,
}: {
  title: LeavePaidType;
  bucket: 'paid' | 'unpaid';
  rule: LeavePolicyRuleFormValue;
  errors?: FormikErrors<LeavePolicyRuleFormValue>;
  setRuleValue: <K extends keyof LeavePolicyRuleFormValue>(
    bucket: 'paid' | 'unpaid',
    key: K,
    value: LeavePolicyRuleFormValue[K]
  ) => void;
}) {
  const isPaid = title === 'Paid';
  const fieldId = useId();
  const fieldProps = (key: keyof LeavePolicyRuleFormValue) => ({
    name: `${bucket}.${key}`,
    error: Boolean(errors[key]),
    helperText: errors[key],
  });

  return (
    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1 }}>
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="subtitle2">{title} leave rule</Typography>
          <Label color={isPaid ? 'success' : 'warning'} variant="soft">
            {title}
          </Label>
        </Stack>

        {isPaid && (
          <TextField
            select
            label="Payroll leave label"
            value={rule.payrollCategory}
            size="small"
            onChange={(event) =>
              setRuleValue(bucket, 'payrollCategory', event.target.value as 'PAID' | 'CL')
            }
            helperText="Use Casual leave only when this paid-leave rule represents CL."
          >
            <MenuItem value="PAID">Paid leave</MenuItem>
            <MenuItem value="CL">Casual leave (CL)</MenuItem>
          </TextField>
        )}
        <Grid container spacing={1.5} alignItems="stretch">
          {!isPaid ? (
            <Grid size={{ xs: 12, md: 3 }}>
              <FormControl fullWidth size="small">
                <InputLabel id={`${fieldId}-entitlement`}>Entitlement</InputLabel>
                <Select
                  label="Entitlement"
                  labelId={`${fieldId}-entitlement`}
                  value={rule.entitlementMode}
                  onChange={(event) =>
                    setRuleValue(bucket, 'entitlementMode', event.target.value as EntitlementMode)
                  }
                >
                  <MenuItem value="Limited">Limited</MenuItem>
                  <MenuItem value="Unlimited">Unlimited</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          ) : null}

          <Grid size={{ xs: 12, md: 3 }}>
            <ShakingTextField error={Boolean(errors.leaveCount)}>
              <TextField
                {...fieldProps('leaveCount')}
                label="Days"
                required={rule.entitlementMode === 'Limited'}
                type="number"
                size="small"
                fullWidth
                disabled={rule.entitlementMode === 'Unlimited'}
                value={rule.entitlementMode === 'Unlimited' ? '' : rule.leaveCount}
                onChange={(event) => setRuleValue(bucket, 'leaveCount', event.target.value)}
                inputProps={{ min: 0 }}
              />
            </ShakingTextField>
          </Grid>

          <Grid size={{ xs: 12, md: 3 }}>
            <FormControl fullWidth size="small">
              <InputLabel id={`${fieldId}-accrual`}>{title} Accrual</InputLabel>
              <Select
                label={`${title} Accrual`}
                labelId={`${fieldId}-accrual`}
                value={rule.accrualPolicyType}
                onChange={(event) =>
                  setRuleValue(
                    bucket,
                    'accrualPolicyType',
                    event.target.value as LeavePolicyRuleFormValue['accrualPolicyType']
                  )
                }
              >
                <MenuItem value="Yearly">Yearly</MenuItem>
                <MenuItem value="Monthly">Monthly</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, md: 3 }}>
            <ShakingTextField error={Boolean(errors.maxDaysPerRequest)}>
              <TextField
                {...fieldProps('maxDaysPerRequest')}
                required
                label="Max Per Request"
                type="number"
                size="small"
                fullWidth
                value={rule.maxDaysPerRequest}
                onChange={(event) => setRuleValue(bucket, 'maxDaysPerRequest', event.target.value)}
                inputProps={{ min: 1 }}
              />
            </ShakingTextField>
          </Grid>

          <Grid size={{ xs: 12, md: 3 }}>
            <TextField
              label="Min Notice"
              {...fieldProps('minNoticeDays')}
              type="number"
              size="small"
              fullWidth
              value={rule.minNoticeDays}
              onChange={(event) => setRuleValue(bucket, 'minNoticeDays', event.target.value)}
              inputProps={{ min: 0 }}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 3 }}>
            <TextField
              label="Attachment After"
              {...fieldProps('attachmentRequiredAfterDays')}
              type="number"
              size="small"
              fullWidth
              value={rule.attachmentRequiredAfterDays}
              onChange={(event) =>
                setRuleValue(bucket, 'attachmentRequiredAfterDays', event.target.value)
              }
              inputProps={{ min: 0 }}
            />
          </Grid>

          {isPaid ? (
            <Grid size={{ xs: 12, md: 3 }}>
              <TextField
                label="Carry Limit"
                {...fieldProps('carryForwardLimit')}
                type="number"
                size="small"
                fullWidth
                disabled={!rule.carryForward}
                value={rule.carryForwardLimit}
                onChange={(event) => setRuleValue(bucket, 'carryForwardLimit', event.target.value)}
                inputProps={{ min: 0 }}
              />
            </Grid>
          ) : null}

          {isPaid ? (
            <Grid size={{ xs: 12, md: 3 }}>
              <ShakingTextField error={Boolean(errors.encashmentTiming)}>
                <FormControl
                  fullWidth
                  size="small"
                  disabled={!rule.encashmentAllowed}
                  required={rule.encashmentAllowed}
                  error={Boolean(errors.encashmentTiming)}
                >
                  <InputLabel id={`${fieldId}-encashment-timing`}>Encashment Timing</InputLabel>
                  <Select
                    label="Encashment Timing"
                    name={`${bucket}.encashmentTiming`}
                    aria-describedby={errors.encashmentTiming ? `${fieldId}-error` : undefined}
                    labelId={`${fieldId}-encashment-timing`}
                    value={rule.encashmentTiming}
                    onChange={(event) =>
                      setRuleValue(
                        bucket,
                        'encashmentTiming',
                        event.target.value as LeavePolicyRuleFormValue['encashmentTiming']
                      )
                    }
                  >
                    <MenuItem value="next_payroll">Next payroll</MenuItem>
                    <MenuItem value="end_of_year">End of year</MenuItem>
                  </Select>
                  {errors.encashmentTiming && (
                    <FormHelperText id={`${fieldId}-error`}>
                      {errors.encashmentTiming}
                    </FormHelperText>
                  )}
                </FormControl>
              </ShakingTextField>
            </Grid>
          ) : null}

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FormControlLabel
              sx={ruleCheckboxSx}
              control={
                <Checkbox
                  checked={rule.requiresApproval}
                  onChange={(event) =>
                    setRuleValue(bucket, 'requiresApproval', event.target.checked)
                  }
                />
              }
              label="Approval"
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FormControlLabel
              sx={ruleCheckboxSx}
              control={
                <Checkbox
                  checked={rule.allowHalfDay}
                  onChange={(event) => setRuleValue(bucket, 'allowHalfDay', event.target.checked)}
                />
              }
              label="Half day"
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FormControlLabel
              sx={ruleCheckboxSx}
              control={
                <Checkbox
                  checked={rule.allowNegativeBalance}
                  onChange={(event) =>
                    setRuleValue(bucket, 'allowNegativeBalance', event.target.checked)
                  }
                />
              }
              label="Negative balance"
            />
          </Grid>

          {isPaid ? (
            <>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FormControlLabel
                  sx={ruleCheckboxSx}
                  control={
                    <Checkbox
                      checked={rule.carryForward}
                      onChange={(event) =>
                        setRuleValue(bucket, 'carryForward', event.target.checked)
                      }
                    />
                  }
                  label="Carry forward"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FormControlLabel
                  sx={ruleCheckboxSx}
                  control={
                    <Checkbox
                      checked={rule.encashmentAllowed}
                      onChange={(event) =>
                        setRuleValue(bucket, 'encashmentAllowed', event.target.checked)
                      }
                    />
                  }
                  label="Encashable"
                />
              </Grid>
            </>
          ) : null}
        </Grid>
      </Stack>
    </Paper>
  );
}
