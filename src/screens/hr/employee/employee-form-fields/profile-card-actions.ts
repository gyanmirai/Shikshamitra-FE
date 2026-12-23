import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';

import { setNestedObjectValues } from 'formik';
import { hrPermissions } from 'src/constants/hr-menus';
import { hasGrantedPermission } from 'src/utils/permissions';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';

export const canEditStaffInformation = (state: RootState) =>
  hasGrantedPermission(state.auth?.permissions, `${hrPermissions.employee.list}.Edit`);

export type SaveProfileCard = (
  values: Record<string, unknown>
) => Promise<boolean | { familyRevision: string }>;

// Profile endpoints replace a whole tab. Send saved values for every other card
// and keep any unrelated edits in the local draft.
export function profileCardActions<T extends Record<string, unknown>>(
  formik: FormikProps<T>,
  fields: readonly (keyof T)[],
  save: SaveProfileCard
) {
  return {
    async onSave() {
      const next = { ...formik.initialValues };
      fields.forEach((key) => {
        next[key] = formik.values[key];
      });

      formik.setSubmitting(true);
      try {
        const errors = await formik.validateForm(next);
        if (Object.keys(errors).length > 0) {
          formik.setTouched(setNestedObjectValues(errors, true), false);
          focusFirstFormikError(errors);
          return false;
        }
        const saved = await save(next);
        if (!saved) return false;
        const revision = saved === true ? {} : saved;
        formik.resetForm({ values: { ...next, ...revision } });
        formik.setValues({ ...formik.values, ...revision }, false);
        return true;
      } finally {
        formik.setSubmitting(false);
      }
    },
    onCancel() {
      const restored = { ...formik.values };
      const touched = { ...formik.touched };
      const errors = { ...formik.errors };
      fields.forEach((key) => {
        restored[key] = formik.initialValues[key];
        delete touched[key];
        delete errors[key];
      });
      formik.setValues(restored, false);
      formik.setTouched(touched, false);
      formik.setErrors(errors);
    },
  };
}
