import { useFormik } from 'formik';
import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import {
  useUpdateSchoolIdentityMutation,
  useUploadSchoolIdentityAssetMutation,
} from 'src/redux/InstituteSetup/schoolIdentityApi';

import { identityError, identitySchema, isIdentityConflict } from '../identity-form';

import type {
  IdentityKind,
  IdentityAsset,
  IdentityContext,
  IdentityProfile,
  IdentitySelection,
} from '../types';

export function useIdentityEditor(
  profile: IdentityProfile,
  context: IdentityContext,
  onClose: () => void
) {
  const [openingProfile] = useState(profile);
  const [error, setError] = useState('');
  const [hasConflict, setHasConflict] = useState(false);
  const [uploadedAssets, setUploadedAssets] = useState<
    Partial<Record<IdentityKind, IdentityAsset>>
  >({});
  const bodyRef = useRef<HTMLDivElement>(null);
  const focusedSubmit = useRef(0);
  const customSelections = useRef<Partial<Record<IdentityKind, IdentitySelection>>>({});
  const [save, saving] = useUpdateSchoolIdentityMutation();
  const [upload, uploading] = useUploadSchoolIdentityAssetMutation();
  const formik = useFormik({
    initialValues: openingProfile.choices,
    validationSchema: identitySchema,
    onSubmit: async (choices) => {
      if (hasConflict) return;
      setError('');
      try {
        await save({
          ...context,
          concurrencyStamp: openingProfile.concurrencyStamp,
          choices,
        }).unwrap();
        shikshaMitraToast.success({ message: 'School Identity saved.' });
        onClose();
      } catch (failure) {
        setHasConflict(isIdentityConflict(failure));
        setError(identityError(failure));
      }
    },
  });
  const busy = saving.isLoading || uploading.isLoading || formik.isSubmitting;
  useEffect(() => {
    if (formik.isSubmitting || formik.submitCount === focusedSubmit.current) return;
    focusedSubmit.current = formik.submitCount;
    const kind = Object.keys(formik.errors)[0];
    if (!kind) return;
    const section = bodyRef.current?.querySelector(`[data-identity-kind="${kind}"]`);
    const control =
      section?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
      section?.querySelector<HTMLElement>('button');
    control?.focus();
    control?.scrollIntoView({ block: 'nearest' });
  }, [formik.errors, formik.isSubmitting, formik.submitCount]);
  const changeSelection = (kind: IdentityKind, next: IdentitySelection) => {
    const previous = formik.values[kind];
    if (previous?.mode === next.mode) {
      formik.setFieldValue(kind, next);
      return;
    }
    if (previous?.mode === 1) customSelections.current[kind] = previous;
    formik.setFieldTouched(kind, false, false);
    formik.setFieldValue(kind, next.mode === 1 ? customSelections.current[kind] ?? next : next);
  };
  const uploadFile = async (kind: IdentityKind, file: File) => {
    setError('');
    try {
      const asset = await upload({ ...context, kind, file }).unwrap();
      await formik.setFieldValue(kind, { ...formik.values[kind], mode: 1, assetId: asset.id });
      setUploadedAssets((current) => ({ ...current, [kind]: asset }));
    } catch (failure) {
      setError(identityError(failure, 'upload'));
    }
  };
  return {
    formik,
    error,
    hasConflict,
    openingProfile,
    busy,
    bodyRef,
    changeSelection,
    uploadFile,
    uploadedAssets,
    uploading: uploading.isLoading,
  };
}
