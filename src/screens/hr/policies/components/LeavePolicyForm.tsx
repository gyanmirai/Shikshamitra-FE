'use client';

import type { RootState } from 'src/redux/store';

import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { useId, useRef, useMemo, useEffect } from 'react';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import {
  useGetLeavePoliciesQuery,
  useCreateLeavePolicyMutation,
  useUpdateLeavePolicyMutation,
} from 'src/redux/hr/leaveApi';
import {
  SetupEditorBody,
  SetupEditorGuard,
  SetupEditorActions,
  useHrSetupEditorState,
} from 'src/screens/hr/setup/hr-setup-editor-context';
import {
  Box,
  Grid,
  Chip,
  Alert,
  Stack,
  Button,
  Switch,
  Select,
  MenuItem,
  TextField,
  InputLabel,
  Typography,
  FormControl,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import { RuleSection } from './LeaveRuleSection';
import { leaveImpactScope } from '../leave-impact.types';
import { getErrorMessage } from '../hr-policy-workspace-utils';
import { getCurrentLeavePolicyTitleSet } from '../leave-policy-workspace-utils';
import { useLeavePolicyImpactReview } from '../hooks/useLeavePolicyImpactReview';
import {
  toDateInput,
  toRulePayload,
  buildRuleValue,
  validatePolicy,
  getRuleFromPolicy,
  toLeavePolicyFormStatus,
  type LeavePolicyFormValues,
  type LeavePolicyRuleFormValue,
  LEAVE_POLICY_FORM_STATUS_OPTIONS,
} from './leave-policy-form-model';

import type { ILeavePolicy } from '../leave-policy-types';
import type { LeaveReviewApproval } from '../leave-impact.types';

export { toLeavePolicyFormStatus, LEAVE_POLICY_FORM_STATUS_OPTIONS };
export function LeavePolicyForm({
  handleClose,
  editData,
  onCloseStateChange,
}: {
  handleClose: (e?: unknown, isSubmit?: boolean) => void;
  editData?: ILeavePolicy | null;
  onCloseStateChange?: (state: { dirty: boolean; busy: boolean }) => void;
}) {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const impactReview = useLeavePolicyImpactReview(currentYear?.id);
  const statusId = useId();

  const [createLeavePolicy, { isLoading: isCreateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreateLeavePolicyMutation,
  });

  const [updateLeavePolicy, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateLeavePolicyMutation,
  });

  const { data: leavePoliciesData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetLeavePoliciesQuery,
    params: {
      academicYearId: currentYear?.id,
      page: 1,
      pageSize: 500,
      archivedOnly: false,
    },
    options: { skip: !currentYear?.id },
  });

  const existingTitles = useMemo<Set<string>>(
    () => getCurrentLeavePolicyTitleSet(leavePoliciesData?.items),
    [leavePoliciesData]
  );
  const existingTitlesRef = useRef<Set<string>>(new Set());
  existingTitlesRef.current = existingTitles;

  const initialValues = useMemo<LeavePolicyFormValues>(
    () => ({
      policyTitle: editData?.policyTitle || editData?.title || '',
      status: toLeavePolicyFormStatus(editData?.status),
      effectiveFrom: toDateInput(editData?.effectiveFrom || currentYear?.startDate),
      effectiveTo: toDateInput(editData?.effectiveTo || currentYear?.endDate),
      isDefault: Boolean(editData?.isDefault),
      description: editData?.description || '',
      paid: buildRuleValue('Paid', getRuleFromPolicy(editData, 'Paid')),
      unpaid: buildRuleValue('Unpaid', getRuleFromPolicy(editData, 'Unpaid')),
    }),
    [currentYear, editData]
  );

  const formik = useFormik<LeavePolicyFormValues>({
    enableReinitialize: true,
    initialValues,
    validate: (values) => {
      const errors = validatePolicy(values);
      const titleTrimmed = values.policyTitle.trim().toLowerCase();
      const editTitle = (editData?.policyTitle || editData?.title || '').trim().toLowerCase();
      if (
        titleTrimmed &&
        titleTrimmed !== editTitle &&
        existingTitlesRef.current.has(titleTrimmed)
      ) {
        errors.policyTitle = 'This policy name already exists';
      }
      return errors;
    },
    onSubmit: async (values) => {
      if (!currentYear?.id) return;

      const payload = {
        policyTitle: values.policyTitle.trim(),
        status: values.status,
        effectiveFrom: values.effectiveFrom,
        effectiveTo: values.effectiveTo || null,
        description: values.description?.trim() || null,
        isDefault: values.isDefault,
        rules: [toRulePayload(values.paid), toRulePayload(values.unpaid)],
      };

      const reportFailure = (error: unknown) => {
        const fallback = editData?.id
          ? 'Failed to update leave policy'
          : 'Failed to add leave policy';
        shikshaMitraToast.error({ message: getErrorMessage(error, fallback) });
      };
      try {
        const needsReview = Boolean(
          (editData?.id &&
            (editData.status === 'Active' || payload.status === 'Active' || payload.isDefault)) ||
          (payload.isDefault &&
            leavePoliciesData?.items?.some((policy: ILeavePolicy) => policy.isDefault))
        );
        const reviewProposal = () =>
          impactReview.requestReview({
            academicYearId: currentYear!.id,
            policyId: editData?.id,
            action: editData?.id ? 'update' : 'create',
            ...leaveImpactScope(currentYear!, editData?.id ? editData.version : undefined),
            proposal: payload,
          });
        let approval = needsReview ? await reviewProposal() : undefined;
        if (needsReview && !approval) return;
        const save = (reviewed?: LeaveReviewApproval | null) => {
          const body = {
            ...payload,
            expectedVersion: editData?.id ? editData.version : undefined,
            impactScope: reviewed?.impactScope,
          };
          return editData?.id
            ? updateLeavePolicy({ id: editData.id, body, impactToken: reviewed?.impactToken })
            : createLeavePolicy({
                academicYearId: currentYear?.id,
                body,
                impactToken: reviewed?.impactToken,
              });
        };
        let result: { error?: { data?: { code?: string; error?: { code?: string } } } } =
          await save(approval);
        // A default can appear while the initial list is loading. Obtain a review
        // after the server rejects the unreviewed write; never retry a stale token.
        const code = result?.error?.data?.error?.code || result?.error?.data?.code;
        if (!approval && code === 'ShikshaMitra:HrPolicyImpactConfirmationRequired') {
          approval = await reviewProposal();
          if (!approval) return;
          result = await save(approval);
        }

        if (result?.error) {
          reportFailure(result.error);
          return;
        }

        shikshaMitraToast.success({
          message: editData?.id
            ? 'Leave policy updated successfully'
            : 'Leave policy added successfully',
        });
        handleClose(null, true);
        formik.resetForm();
      } catch (error: unknown) {
        reportFailure(error);
      }
    },
  });

  useFormikErrorFocus(formik);
  const fieldError = (name: Exclude<keyof LeavePolicyFormValues, 'paid' | 'unpaid'>) =>
    formik.touched[name] || formik.submitCount ? formik.errors[name] : undefined;

  const setRuleValue = <K extends keyof LeavePolicyRuleFormValue>(
    bucket: 'paid' | 'unpaid',
    key: K,
    value: LeavePolicyRuleFormValue[K]
  ) => {
    formik.setFieldValue(bucket, { ...formik.values[bucket], [key]: value });
  };

  useEffect(() => {
    onCloseStateChange?.({
      dirty: formik.dirty,
      busy: isCreateLoading || isUpdateLoading || formik.isSubmitting,
    });
  }, [formik.dirty, formik.isSubmitting, isCreateLoading, isUpdateLoading, onCloseStateChange]);

  const busy = isCreateLoading || isUpdateLoading || formik.isSubmitting;
  useHrSetupEditorState({ dirty: formik.dirty, busy, save: formik.submitForm });

  return (
    <SetupEditorGuard initialValues={formik.initialValues} currentValues={formik.values}>
      {impactReview.drawer}
      <Box
        component="form"
        noValidate
        onSubmit={formik.handleSubmit}
        sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
      >
        <SetupEditorBody>
          <Box
            component="fieldset"
            aria-label="Leave policy fields"
            aria-busy={busy}
            disabled={busy}
            inert={busy}
            sx={{ minWidth: 0, border: 0, m: 0, p: 0 }}
          >
            <Stack spacing={2}>
              {!currentYear?.id && (
                <Alert severity="warning">
                  Select an academic year before saving a leave policy.
                </Alert>
              )}
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField error={Boolean(fieldError('policyTitle'))}>
                    <TextField
                      name="policyTitle"
                      label="Policy Name"
                      required
                      value={formik.values.policyTitle}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      size="small"
                      fullWidth
                      error={Boolean(fieldError('policyTitle'))}
                      helperText={fieldError('policyTitle')}
                    />
                  </ShakingTextField>
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <ShakingTextField error={Boolean(fieldError('effectiveFrom'))}>
                    <TextField
                      name="effectiveFrom"
                      label="Effective From"
                      required
                      onBlur={formik.handleBlur}
                      error={Boolean(fieldError('effectiveFrom'))}
                      helperText={fieldError('effectiveFrom')}
                      value={formik.values.effectiveFrom}
                      onChange={formik.handleChange}
                      type="date"
                      size="small"
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                    />
                  </ShakingTextField>
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    name="effectiveTo"
                    onBlur={formik.handleBlur}
                    error={Boolean(fieldError('effectiveTo'))}
                    helperText={fieldError('effectiveTo')}
                    label="Effective To"
                    value={formik.values.effectiveTo}
                    onChange={formik.handleChange}
                    type="date"
                    size="small"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <FormControl fullWidth size="small" error={Boolean(fieldError('status'))}>
                    <InputLabel id={statusId}>Status</InputLabel>
                    <Select
                      name="status"
                      labelId={statusId}
                      aria-describedby={fieldError('status') ? `${statusId}-error` : undefined}
                      label="Status"
                      value={formik.values.status}
                      onChange={(event) => formik.setFieldValue('status', event.target.value)}
                    >
                      {LEAVE_POLICY_FORM_STATUS_OPTIONS.map((status) => (
                        <MenuItem key={status} value={status}>
                          {status}
                        </MenuItem>
                      ))}
                    </Select>
                    {fieldError('status') && (
                      <FormHelperText id={`${statusId}-error`}>
                        {fieldError('status')}
                      </FormHelperText>
                    )}
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={formik.values.isDefault}
                        onChange={(event) =>
                          formik.setFieldValue('isDefault', event.target.checked)
                        }
                      />
                    }
                    label="Default policy"
                  />
                </Grid>
                <Grid size={12}>
                  <TextField
                    name="description"
                    onBlur={formik.handleBlur}
                    error={Boolean(fieldError('description'))}
                    helperText={fieldError('description')}
                    label="Description"
                    value={formik.values.description}
                    onChange={formik.handleChange}
                    size="small"
                    multiline
                    rows={2}
                    fullWidth
                  />
                </Grid>
              </Grid>

              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="subtitle2">Rule Buckets</Typography>
                <Chip size="small" label="Paid" color="success" variant="outlined" />
                <Chip size="small" label="Unpaid" color="warning" variant="outlined" />
              </Stack>

              <RuleSection
                title="Paid"
                bucket="paid"
                rule={formik.values.paid}
                errors={formik.submitCount ? formik.errors.paid : undefined}
                setRuleValue={setRuleValue}
              />
              <RuleSection
                title="Unpaid"
                bucket="unpaid"
                rule={formik.values.unpaid}
                errors={formik.submitCount ? formik.errors.unpaid : undefined}
                setRuleValue={setRuleValue}
              />
            </Stack>
          </Box>
        </SetupEditorBody>

        <SetupEditorActions>
          <Stack
            direction="row"
            spacing={1.5}
            justifyContent="flex-end"
            sx={{
              px: { xs: 2, sm: 3 },
              py: 1.5,
              flexShrink: 0,
              borderTop: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
            }}
          >
            <Button
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              onClick={() => handleClose()}
              variant="outlined"
              size="small"
              type="button"
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              startIcon={<Iconify icon={GlobalIcons.submit} />}
              type="submit"
              disabled={!currentYear?.id}
              variant="contained"
              size="small"
              loading={busy}
            >
              Submit
            </Button>
          </Stack>
        </SetupEditorActions>
      </Box>
    </SetupEditorGuard>
  );
}
