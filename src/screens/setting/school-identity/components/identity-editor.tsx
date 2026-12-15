import { useState } from 'react';
import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import { useRouter } from 'next/navigation';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import DialogActions from '@mui/material/DialogActions';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';

import { IDENTITY_KINDS } from '../types';
import { identitySchema } from '../identity-form';
import { IdentityPreviewButton } from './identity-preview';
import { IdentityAssetField } from './identity-asset-field';
import { useIdentityEditor } from '../hooks/use-identity-editor';
import { IdentityEditorContext } from './identity-editor-context';
import { IdentityEditorBusyState } from './identity-editor-busy-state';

import type { IdentityContext, IdentityProfile } from '../types';
import type { IdentityEditorScope } from './identity-editor-context';

export function IdentityEditor({
  profile,
  context,
  onClose,
  scope,
}: {
  profile: IdentityProfile;
  context: IdentityContext;
  onClose: () => void;
  scope?: IdentityEditorScope;
}) {
  const [preparingImage, setPreparingImage] = useState(false);
  const {
    formik,
    error,
    hasConflict,
    openingProfile,
    busy: saving,
    bodyRef,
    changeSelection,
    uploadFile,
    uploading,
    uploadedAssets,
  } = useIdentityEditor(profile, context, onClose);
  const busy = saving || preparingImage;
  const canSubmit = !busy && !hasConflict && formik.dirty && identitySchema.isValidSync(formik.values);
  const canPreviewDraft = Boolean(context.organizationId || context.boardId);
  const router = useRouter();
  const discardTitle = 'Discard School Identity Changes?';
  const navigation = useUnsavedNavigation(formik.dirty, {
    push: router.push,
    blockNavigation: busy,
    title: discardTitle,
    renderConfirmation: (keepEditing, discard) =>
      renderUnsavedConfirmation(keepEditing, discard, { title: discardTitle, busy }),
  });
  return (
    <>
      <CustomDialog
        open
        title={
          context.organizationId
            ? 'Edit Organization Images'
            : context.boardId
              ? 'Edit School Identity Override'
              : 'Edit School Defaults'
        }
        titleInfo={
          canPreviewDraft
            ? 'Upload school assets, review the draft PDF, then submit to apply these choices.'
            : 'Upload school assets and submit to apply these choices.'
        }
        handleClose={() => navigation.requestNavigation(onClose)}
        guardUnsavedChanges={false}
        maxWidth="md"
        disableClose={busy}
        hasUnsavedChanges={formik.dirty}
        formProps={{
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (!busy && !hasConflict) formik.submitForm();
          },
        }}
      >
        <DialogScrollContent>
          <Box ref={bodyRef} sx={{ position: 'relative' }}>
            <Stack spacing={2}>
              <IdentityEditorContext scope={scope} />
              {error && (
                <Alert severity="error" role="alert">
                  {error}
                </Alert>
              )}
              {IDENTITY_KINDS.map((kind) => {
                const value = formik.values[kind];
                if (!value) return null;
                const errors =
                  formik.submitCount > 0 && formik.touched[kind] ? formik.errors[kind] : undefined;
                return (
                  <IdentityAssetField
                    key={kind}
                    kind={kind}
                    enableFormatting
                    showResolutionAdvisory
                    value={value}
                    context={context}
                    asset={uploadedAssets[kind] ?? openingProfile.effective[kind]?.asset}
                    inheritLabel={context.boardId ? 'Use inherited asset' : 'No image configured'}
                    disabled={busy || hasConflict}
                    errors={typeof errors === 'object' ? errors : undefined}
                    onChange={(next) => changeSelection(kind, next)}
                    onUpload={(file) => {
                      uploadFile(kind, file);
                    }}
                    onPreparing={setPreparingImage}
                  />
                );
              })}
            </Stack>
            {busy && (
              <IdentityEditorBusyState preparingImage={preparingImage} uploading={uploading} />
            )}
          </Box>
        </DialogScrollContent>
        <DialogActions>
          {canPreviewDraft && (
            <IdentityPreviewButton
              context={context}
              choices={formik.values}
              disabled={busy || hasConflict}
            />
          )}
          <Button
            variant="outlined"
            disabled={busy}
            onClick={() => navigation.requestNavigation(onClose)}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!canSubmit}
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
