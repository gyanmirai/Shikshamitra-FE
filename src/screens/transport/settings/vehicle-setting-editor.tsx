import { useFormik } from 'formik';
import { useRouter } from 'src/routes/hooks';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useId, useRef, useMemo, useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Box,
  Stack,
  Alert,
  Button,
  TextField,
  Typography,
  DialogActions,
  InputAdornment,
} from '@mui/material';

import {
  settingCopy,
  settingBody,
  settingDraft,
  settingValidation,
  isSettingConflict,
  hasLegacySeatRange,
  settingFieldErrors,
  settingErrorMessage,
} from './vehicle-settings-model';

import type {
  VehicleSettingRow,
  VehicleSettingBody,
  VehicleSettingKind,
  VehicleSettingDraft,
} from './vehicle-settings-model';

const intervalHelp = 'Suggests the next service date. Staff can change it.';

type Props = {
  kind: VehicleSettingKind;
  rows: VehicleSettingRow[];
  original?: VehicleSettingRow;
  onClose: () => void;
  onSave: (body: VehicleSettingBody, id?: string) => Promise<void>;
  onReload: (id: string) => Promise<VehicleSettingRow>;
};

export default function VehicleSettingEditor({
  kind,
  rows,
  original,
  onClose,
  onSave,
  onReload,
}: Props) {
  const router = useRouter();
  const fieldId = useId();
  const [row, setRow] = useState(original);
  const [conflict, setConflict] = useState(false);
  const [reloading, setReloading] = useState(false);
  const locked = useRef(false);
  const copy = settingCopy[kind];
  const validation = useMemo(() => settingValidation(kind, rows, row?.id), [kind, rows, row?.id]);

  const form = useFormik<VehicleSettingDraft>({
    initialValues: settingDraft(row),
    validationSchema: validation,
    onSubmit: async (values, helpers) => {
      if (locked.current || conflict) return;
      locked.current = true;
      try {
        await onSave(settingBody(kind, values, row), row?.id);
      } catch (saveError) {
        const fieldErrors = settingFieldErrors(kind, saveError);
        if (Object.keys(fieldErrors).length) {
          helpers.setErrors(fieldErrors);
        } else if (row && isSettingConflict(saveError)) {
          setConflict(true);
          shikshaMitraToast.warning({
            message: 'This record changed. Reload the record to replace your draft and continue.',
          });
        } else {
          shikshaMitraToast.error({
            message: settingErrorMessage(saveError, 'Could not save this record. Try again.'),
          });
        }
      } finally {
        locked.current = false;
      }
    },
  });

  useFormikErrorFocus(form);
  const busy = form.isSubmitting || reloading;
  const navigation = useUnsavedNavigation(form.dirty, {
    push: router.push,
    blockNavigation: busy,
    guardContextChanges: true,
    onNavigationApproved: onClose,
  });
  const requestClose = () => navigation.requestNavigation(() => {});

  const reload = async () => {
    if (!row || locked.current) return;
    locked.current = true;
    setReloading(true);
    try {
      const latest = await onReload(row.id);
      setRow(latest);
      form.resetForm({ values: settingDraft(latest) });
      setConflict(false);
    } catch (reloadError) {
      shikshaMitraToast.error({
        message: settingErrorMessage(reloadError, 'Could not reload the record. Try again.'),
      });
    } finally {
      locked.current = false;
      setReloading(false);
    }
  };

  const field = (name: Exclude<keyof VehicleSettingDraft, 'clearLegacyRange'>) => {
    const message = form.touched[name] ? form.errors[name] : undefined;
    return {
      id: `${fieldId}-${name}`,
      name,
      value: form.values[name],
      onChange: form.handleChange,
      onBlur: form.handleBlur,
      error: Boolean(message),
      helperText: message,
      disabled: busy,
      fullWidth: true,
      size: 'small' as const,
    };
  };
  const nameField = field('name');
  const numericField = (name: 'minSeats' | 'maxSeats' | 'defaultServiceIntervalDays') => ({
    ...field(name),
    onChange: undefined,
    valueIsNumericString: true,
    roundToWholeRupees: false,
    prefix: '',
    thousandSeparator: false,
    allowNegative: true,
    isAllowed: () => true,
    onValueChange: ({ value }: { value: string }, { source }: { source: string }) => {
      if (source === 'event') form.setFieldValue(name, value);
    },
  });
  const intervalField = numericField('defaultServiceIntervalDays');
  const legacyRange = hasLegacySeatRange(row);
  const handleSubmit = (event: React.FormEvent) => {
    if (busy || locked.current || conflict) {
      event.preventDefault();
      return;
    }
    form.handleSubmit(event as React.FormEvent<HTMLFormElement>);
  };

  return (
    <>
      <CustomDialog
        open
        title={`${row ? 'Edit' : 'Add'} ${copy.title}`}
        titleInfo={copy.dialogHelp}
        handleClose={requestClose}
        closeButtonLabel={`Close ${copy.nameLabel} editor`}
        disableClose={busy}
        guardUnsavedChanges={false}
        formProps={{ noValidate: true, onSubmit: handleSubmit }}
        paperProps={{ sx: { m: 2 } }}
      >
        <DialogScrollContent dividers={false}>
          <Stack spacing={2}>
            <FormSectionCard
              icon={GlobalIcons.documentIcon}
              title={`${copy.title} Details`}
              descriptionTooltip="Use a distinct name that staff can recognize when selecting this type."
            >
              <ShakingTextField error={nameField.error} animateOnError={false}>
                <TextField {...nameField} required label={`${copy.nameLabel} name`} />
              </ShakingTextField>
              {kind === 'vehicle' && (
                <Box component="fieldset" sx={{ m: 0, p: 0, minWidth: 0, border: 0 }}>
                  <Typography component="legend" variant="subtitle2" sx={{ p: 0, mb: 1 }}>
                    Approximate seat range (optional)
                  </Typography>
                  {legacyRange && (
                    <Alert
                      severity="info"
                      sx={{ mb: 2 }}
                      action={
                        <Button
                          size="small"
                          color="inherit"
                          disabled={busy}
                          onClick={() =>
                            form.setFieldValue('clearLegacyRange', !form.values.clearLegacyRange)
                          }
                        >
                          {form.values.clearLegacyRange ? 'Keep saved range' : 'Clear saved range'}
                        </Button>
                      }
                    >
                      {form.values.clearLegacyRange
                        ? 'The saved range will be cleared unless you enter a new one.'
                        : `Saved range: ${row?.approxSittingRange}. Leave both fields blank to keep it.`}
                    </Alert>
                  )}
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: 'minmax(0, 1fr)',
                        sm: 'repeat(2, minmax(0, 1fr))',
                      },
                      gap: 2,
                    }}
                  >
                    <NumericFormatCustom
                      {...numericField('minSeats')}
                      label="Min seats"
                      slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                    />
                    <NumericFormatCustom
                      {...numericField('maxSeats')}
                      label="Max seats"
                      slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                    />
                  </Box>
                </Box>
              )}
              {kind === 'servicing' && (
                <Box>
                  <NumericFormatCustom
                    {...intervalField}
                    label="Default service interval (optional)"
                    helperText={intervalField.helperText || intervalHelp}
                    slotProps={{
                      input: { endAdornment: <InputAdornment position="end">days</InputAdornment> },
                      htmlInput: {
                        inputMode: 'numeric',
                        ...(intervalField.error && {
                          'aria-describedby': `${intervalField.id}-helper-text ${fieldId}-interval-help`,
                        }),
                      },
                    }}
                  />
                  {intervalField.error && (
                    <Typography
                      id={`${fieldId}-interval-help`}
                      variant="caption"
                      color="text.secondary"
                      component="p"
                      sx={{ mt: 0.5, mx: 1.75 }}
                    >
                      {intervalHelp}
                    </Typography>
                  )}
                </Box>
              )}
              <TextField
                {...field('description')}
                multiline
                minRows={2}
                label="Description (optional)"
              />
            </FormSectionCard>
          </Stack>
        </DialogScrollContent>
        <DialogActions sx={{ borderTop: 1, borderColor: 'divider', flexWrap: 'wrap', rowGap: 1 }}>
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            disabled={busy}
            onClick={requestClose}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>
          {conflict && (
            <Button
              type="button"
              size="small"
              variant="outlined"
              color="inherit"
              loading={reloading}
              onClick={reload}
            >
              Reload record
            </Button>
          )}
          <Button
            type="submit"
            size="small"
            variant="contained"
            color="inherit"
            loading={form.isSubmitting}
            disabled={reloading || conflict}
            startIcon={<Iconify icon={GlobalIcons.submit} />}
          >
            Submit
          </Button>
        </DialogActions>
      </CustomDialog>
      {navigation.confirmation}
    </>
  );
}
