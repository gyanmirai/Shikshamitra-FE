import type { Dispatch, SetStateAction } from 'react';
import type { IdentityCardPhotoEdit } from 'src/components/identity-card-designer/types';

import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  validateIdentityCardLayout,
  getIdentityCardSheetLayout,
} from 'src/components/identity-card-designer';
import {
  useUploadEmployeeICardAssetMutation,
  useDownloadEmployeeICardsPdfMutation,
  useCreateEmployeeICardTemplateMutation,
  useUpdateEmployeeICardTemplateMutation,
} from 'src/redux/hr/employee-icard-template-api';

import { employeeCardFields } from '../employee-card-values';
import { extractDominantColor } from '../employee-card-logo-color';
import {
  isPdfBlob,
  updateICardBuilderPaletteColor,
  hasPersistedEmployeeICardTemplate,
} from '../i-card-builder-utils';
import {
  type BuilderState,
  getEmployeeCardDesignPayload,
  getEmployeeCardDraftSignature,
} from '../employee-builder-state';

interface TemplateActions {
  state: BuilderState;
  setState: Dispatch<SetStateAction<BuilderState>>;
  templateId?: string;
  academicYearId?: string;
  scopeChanged: boolean;
  photoEdits: IdentityCardPhotoEdit[];
  handleClose: () => void;
}

export function useEmployeeCardActions({
  state,
  setState,
  templateId: initialId,
  academicYearId,
  scopeChanged,
  photoEdits,
  handleClose,
}: TemplateActions) {
  const [savedTemplateId, setSavedTemplateId] = useState<string | null>(initialId ?? null);
  const isUpdateMode = hasPersistedEmployeeICardTemplate(initialId, savedTemplateId);
  const [isSaving, setIsSaving] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [exportPending, setExportPending] = useState(false);
  const [uploadPending, setUploadPending] = useState(false);
  const [baseline, setBaseline] = useState(() => getEmployeeCardDraftSignature(state));
  const savingRef = useRef(false);
  const designErrors = [
    ...validateIdentityCardLayout(state.layout, employeeCardFields),
    ...getIdentityCardSheetLayout(state.layout, state.printSettings).errors,
    ...(!state.backSideEnabled && state.printSettings.sideMode === 'back'
      ? ['Enable the back side or choose front output before saving.']
      : []),
  ];
  const [createTemplate] = useCreateEmployeeICardTemplateMutation();
  const [updateTemplate] = useUpdateEmployeeICardTemplateMutation();
  const [uploadAsset] = useUploadEmployeeICardAssetMutation();
  const [downloadPdf, { isLoading: isExporting }] = useDownloadEmployeeICardsPdfMutation();
  const editingDisabled = isSaving || isExporting || exportPending || uploadPending || scopeChanged;

  useEffect(
    () => () => {
      if (state.logoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(state.logoPreview);
      }
    },
    [state.logoPreview]
  );

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;

    const preview = URL.createObjectURL(file);
    setUploadPending(true);
    try {
      const [result, dominantColor] = await Promise.all([
        uploadAsset(file).unwrap(),
        extractDominantColor(file),
      ]);
      setState((previous) => {
        const updated = dominantColor
          ? updateICardBuilderPaletteColor(previous, 'themeColor', dominantColor)
          : previous;

        return {
          ...updated,
          logoBlobName: result.blobName,
          logoMode: 1,
          logoPreview: preview,
        };
      });
      shikshaMitraToast.success({ message: 'School logo uploaded' });
    } catch {
      URL.revokeObjectURL(preview);
      shikshaMitraToast.error({ message: 'Could not upload logo' });
    } finally {
      input.value = '';
      setUploadPending(false);
    }
  };

  const handleSave = async () => {
    if (scopeChanged) {
      shikshaMitraToast.error({
        message: 'Restore the original academic year before saving this draft.',
      });
      return null;
    }
    if (savingRef.current) return null;
    savingRef.current = true;
    setAttempted(true);
    try {
      setIsSaving(true);
      if (!academicYearId) {
        shikshaMitraToast.error({ message: 'Academic year is required' });
        return null;
      }
      if (!state.name.trim()) {
        shikshaMitraToast.error({ message: 'Template name is required' });
        return null;
      }

      if (designErrors.length) {
        shikshaMitraToast.error({ message: designErrors[0] });
        return null;
      }
      const body = {
        academicYearId,
        mediumStageId: state.organization === 'all' ? null : state.organization,
        name: state.name.trim(),
        backgroundImageBlobName: null,
        logoBlobName: state.logoBlobName,
        logoMode: state.logoMode,
        schoolName: state.schoolName.trim(),
        schoolAddress: state.schoolAddress.trim(),
        qrCodeEnabled: state.qrCodeEnabled,
        barcodeEnabled: state.barcodeEnabled,
        backSideEnabled: state.backSideEnabled,
        ...getEmployeeCardDesignPayload(state),
        isActive: state.isActive,
      };

      if (savedTemplateId) {
        await updateTemplate({ id: savedTemplateId, body }).unwrap();
        setBaseline(getEmployeeCardDraftSignature(state));
        shikshaMitraToast.success({ message: 'Staff I-card template updated' });
        return savedTemplateId;
      }

      const created = await createTemplate(body).unwrap();
      setBaseline(getEmployeeCardDraftSignature(state));
      setSavedTemplateId(created.id);
      shikshaMitraToast.success({ message: 'Staff I-card template created' });
      return created.id;
    } catch (error: unknown) {
      const problem = parseApiProblemDetail(error);
      shikshaMitraToast.error({
        message:
          problem.errorCode === 'ShikshaMitra:IdentityCard:InvalidConfiguration'
            ? problem.detail
            : 'Could not save Staff I-card template',
      });
      return null;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleExport = async () => {
    if (exportPending || isSaving) return;
    if (state.selectedEmployeeIds.length === 0) {
      shikshaMitraToast.error({ message: 'Select at least one staff' });
      return;
    }

    setExportPending(true);
    try {
      const templateId = await handleSave();
      if (!templateId) return;

      const blob: Blob = await downloadPdf({
        templateId,
        body: {
          employeeIds: state.selectedEmployeeIds,
          ...(photoEdits.length ? { photoEdits } : {}),
          cardsPerPage: getIdentityCardSheetLayout(state.layout, state.printSettings)
            .effectiveCardsPerPage,
          excludeIncompleteEmployees: state.excludeIncompleteEmployees,
        },
      }).unwrap();
      if (!(await isPdfBlob(blob))) {
        shikshaMitraToast.error({ message: 'Could not export Staff I-card PDF' });
        return;
      }
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Employee-I-Cards-${new Date().toISOString().slice(0, 10)}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);
      shikshaMitraToast.success({ message: 'Staff I-card PDF downloaded' });
      handleClose();
    } catch (error: unknown) {
      const problem = parseApiProblemDetail(error);
      const { detail } = problem;
      if (problem.errorCode === 'ShikshaMitra:IdentityCard:InvalidConfiguration') {
        shikshaMitraToast.error({ message: detail });
      } else if (
        detail.toLowerCase().includes('required') &&
        detail.toLowerCase().includes('employee')
      ) {
        shikshaMitraToast.error({
          message:
            'No eligible staff after filtering. Uncheck "Exclude" or choose staff with complete data.',
        });
      } else {
        shikshaMitraToast.error({ message: 'Could not export Staff I-card PDF' });
      }
    } finally {
      setExportPending(false);
    }
  };

  return {
    isUpdateMode,
    attempted,
    setAttempted,
    designErrors,
    dirty: photoEdits.length > 0 || getEmployeeCardDraftSignature(state) !== baseline,
    blockNavigation: isSaving || exportPending || uploadPending,
    editingDisabled,
    handleLogoUpload,
    handleSave,
    handleExport,
  };
}
