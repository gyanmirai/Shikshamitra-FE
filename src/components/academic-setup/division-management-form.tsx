'use client';

import { Stack, Button, TextField, DialogActions } from '@mui/material';

import { ConfirmDialog } from '../confirm-dialog';
import ShakingTextField from '../shaking-text-field';
import { DialogScrollContent } from '../customDialog';
import { useDivisionForm } from './use-division-form';
import { DivisionRoomField } from './division-room-field';
import { AcademicFormSection } from './academic-form-section';
import { academicValidationStyles } from './academic-form-styles';
import { useAcademicNamePreview } from './use-academic-name-preview';
import { useAcademicFormClose } from './academic-form-close-context';
import { AcademicFormActionIcon } from './academic-form-action-icon';

import type { DivisionFormProps } from './use-division-form';

export type { DivisionFormProps } from './use-division-form';

export function DivisionManagementForm({
  handleClose,
  editData,
  classId,
  classShiftId,
  showRoomSelection = true,
  existingDivisions,
}: DivisionFormProps) {
  const { formik, confirm, isSaving, saveDivision, nameInputRef } = useDivisionForm({
    handleClose,
    editData,
    classId,
    showRoomSelection,
    existingDivisions,
  });
  const namePreview = useAcademicNamePreview('division', formik.values.name, Boolean(editData));
  const requestClose = useAcademicFormClose(formik.dirty, isSaving, handleClose);
  return (
    <>
      <ConfirmDialog
        open={confirm.value}
        onClose={() => {
          if (!isSaving) confirm.onFalse();
        }}
        disableCancel={isSaving}
        disableEscapeKeyDown={isSaving}
        title={editData ? 'Update Division' : 'Create Division'}
        content={`Are you sure you want to ${editData ? 'update' : 'create'} Division ${formik.values.name}?`}
        action={
          <Button
            variant="contained"
            loading={isSaving}
            onClick={saveDivision}
            startIcon={<AcademicFormActionIcon action="confirm" />}
          >
            Confirm
          </Button>
        }
      />
      <DialogScrollContent>
        <AcademicFormSection kind="division">
          <Stack spacing={2} sx={academicValidationStyles}>
            <ShakingTextField error={formik.touched.name && Boolean(formik.errors.name)}>
              <TextField
                fullWidth
                required
                autoFocus
                size="small"
                name="name"
                inputRef={nameInputRef}
                label="Division name"
                value={formik.values.name}
                disabled={isSaving}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={formik.touched.name && Boolean(formik.errors.name)}
                helperText={
                  formik.touched.name && formik.errors.name ? formik.errors.name : namePreview
                }
              />
            </ShakingTextField>
            {showRoomSelection ? (
              <DivisionRoomField
                key={`${classId}:${classShiftId ?? ''}`}
                classId={classId}
                hasClassShift={Boolean(classShiftId)}
                divisionId={editData?.id}
                roomId={editData?.roomId}
                roomNumber={editData?.roomNumber}
                strength={formik.values.strength}
                onStrengthChange={(value) => formik.setFieldValue('strength', value)}
                onStrengthBlur={() => formik.setFieldTouched('strength', true)}
                strengthError={formik.touched.strength ? formik.errors.strength : undefined}
                disabled={isSaving}
                error={formik.touched.roomNumber ? formik.errors.roomNumber : undefined}
                onChange={(roomNumber, capacity) =>
                  formik.setValues({
                    ...formik.values,
                    roomNumber,
                    strength:
                      roomNumber === (editData?.roomId || editData?.roomNumber) || !roomNumber
                        ? formik.values.strength
                        : (capacity ?? ''),
                  })
                }
              />
            ) : (
              <ShakingTextField error={formik.touched.strength && Boolean(formik.errors.strength)}>
                <TextField
                  fullWidth
                  required
                  size="small"
                  name="strength"
                  label="Strength"
                  type="number"
                  value={formik.values.strength}
                  disabled={isSaving}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  error={formik.touched.strength && Boolean(formik.errors.strength)}
                  helperText={formik.touched.strength && formik.errors.strength}
                />
              </ShakingTextField>
            )}
          </Stack>
        </AcademicFormSection>
      </DialogScrollContent>
      <DialogActions>
        <Button
          variant="outlined"
          size="small"
          disabled={isSaving}
          onClick={requestClose}
          startIcon={<AcademicFormActionIcon action="cancel" />}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          size="small"
          loading={isSaving}
          disabled={showRoomSelection && !editData && !classShiftId}
          startIcon={<AcademicFormActionIcon action="submit" />}
          onClick={() => formik.handleSubmit()}
        >
          Submit
        </Button>
      </DialogActions>
    </>
  );
}
