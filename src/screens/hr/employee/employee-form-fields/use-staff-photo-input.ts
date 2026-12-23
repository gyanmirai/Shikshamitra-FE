import { useRef, useLayoutEffect } from 'react';
import { fileToBase64 } from 'src/utils/file-to-base64';

import { useEmployeePhoto } from '../use-employee-photo';

import type { StaffInformationForm } from './staff-information-inputs';

export function useStaffPhotoInput(
  formik: StaffInformationForm,
  employeeId: string,
  editable: boolean
) {
  const canUploadPhoto = editable && !formik.isSubmitting;
  const pendingPhoto = useRef<symbol | null>(null);
  const { registerField, unregisterField } = formik;
  const savedPhoto = useEmployeePhoto(employeeId, formik.values.hasProfilePicture);
  useLayoutEffect(() => {
    registerField('photo', {
      validate: () => (pendingPhoto.current ? 'Wait for the photo to finish loading.' : undefined),
    });
    return () => {
      // Discard late file reads on cancel, staff change or leaving the form.
      pendingPhoto.current = null;
      unregisterField('photo');
    };
  }, [employeeId, editable, registerField, unregisterField]);

  const selectPhoto = async ([file]: File[]) => {
    if (!file || !canUploadPhoto) return;
    const read = Symbol('staff photo read');
    pendingPhoto.current = read;
    formik.setFieldTouched('photo', true, false);
    let photo: string;
    try {
      photo = await fileToBase64(file);
    } catch {
      if (pendingPhoto.current === read) {
        pendingPhoto.current = null;
        formik.setFieldError('photo', 'Could not read the photo. Choose another file.');
      }
      return;
    }
    if (pendingPhoto.current !== read) return;
    pendingPhoto.current = null;
    await formik.setValues((current) => ({ ...current, photoFile: file, photo }), true);
  };
  return { savedPhoto, canUploadPhoto, selectPhoto };
}
