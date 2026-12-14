import * as Yup from 'yup';

import type { IdentityKind, IdentityChoices, IdentitySelection } from './types';

export const selectionSchema = (signature = false, assetRequired = 'Upload an image.') =>
  Yup.object({
    mode: Yup.number().oneOf([0, 1, 2]).required(),
    assetId: Yup.string()
      .nullable()
      .when('mode', { is: 1, then: (schema) => schema.required(assetRequired) }),
    principalName: Yup.string()
      .nullable()
      .max(128)
      .when('mode', {
        is: (mode: number) => signature && mode === 1,
        then: (schema) => schema.trim().required('Enter the principal’s name.'),
      }),
    designation: Yup.string()
      .nullable()
      .max(128)
      .when('mode', {
        is: (mode: number) => signature && mode === 1,
        then: (schema) => schema.trim().required('Enter the designation.'),
      }),
  });
export const identitySchema = Yup.object({
  logo: selectionSchema(false, 'Upload the school logo.'),
  banner: selectionSchema(false, 'Upload the school banner or letterhead.'),
  signature: selectionSchema(true, 'Upload the principal’s signature.').nullable().default(null),
});
export const templateIdentitySchema = Yup.object({
  logo: selectionSchema().optional().default(undefined),
  banner: selectionSchema().optional().default(undefined),
  signature: selectionSchema(true).nullable().optional().default(undefined),
})
  .nullable()
  .default(undefined);
export function changedSelection(mode: 0 | 1 | 2, kind: IdentityKind): IdentitySelection {
  return mode === 1
    ? {
        mode,
        assetId: null,
        ...(kind === 'signature' ? { principalName: '', designation: 'Principal' } : {}),
      }
    : { mode };
}
export function inheritedChoices(signature: boolean): IdentityChoices {
  return { logo: { mode: 0 }, banner: { mode: 0 }, signature: signature ? { mode: 0 } : null };
}
type IdentityFailure = { status?: number; data?: { error?: { code?: string } } };

export function isIdentityConflict(error: unknown): boolean {
  const failure = error as IdentityFailure | null | undefined;
  return failure?.status === 409 || Boolean(failure?.data?.error?.code?.includes('Concurrency'));
}

export function identityError(error: unknown, operation: 'save' | 'upload' = 'save') {
  if (isIdentityConflict(error))
    return 'These settings changed since you opened them. Close the editor, refresh, and review the latest settings.';
  const code = (error as IdentityFailure | null | undefined)?.data?.error?.code;
  if (code?.includes('DraftExpired'))
    return 'This draft image expired. Upload the image again before submitting.';
  if (code === 'SchoolIdentity:ImageTooSmall')
    return 'The image is too small. Use at least 32 × 32 px for a logo or signature, or 1400 × 300 px for a letterhead.';
  if (operation === 'upload')
    return 'The image could not be uploaded. Use a valid PNG or JPG within the stated size limit and try again.';
  return 'School Identity could not be saved. Your draft is preserved; check the images and try again.';
}
