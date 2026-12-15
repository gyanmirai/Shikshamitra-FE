'use client';

import type { IdCardTemplate } from 'src/redux/student/records/student-record-documents-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import CustomStepper from 'src/components/custom-stepper';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Grid, Stack, Button, Typography } from '@mui/material';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  useCreateRecordIdTemplateMutation,
  useUpdateRecordIdTemplateMutation,
} from 'src/redux/student/records/student-record-documents-api';

import { readStudentICardLayout } from './student-icard-json';
import { useStudentICardTextFit } from './use-student-icard-text-fit';
import { StudentCardPreview } from './components/student-card-preview';
import { StudentICardDesigner } from './components/student-icard-designer';
import { StudentICardTemplateStep } from './components/student-icard-template-step';
import {
  STUDENT_ICARD_TOKENS,
  getStudentICardLayout,
  applyStudentICardDesign,
  createStudentICardTemplate,
  getStudentICardDesignErrors,
  getStudentICardPrintSettings,
} from './student-icard-design';

const steps = ['Template', 'Designer'];

type Props = {
  initialTemplate: IdCardTemplate | null;
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
  onBusyChange: (busy: boolean) => void;
  onDirtyChange: (dirty: boolean) => void;
};

export default function StudentICardTemplateEditor({
  initialTemplate,
  canEdit,
  onClose,
  onSaved,
  onBusyChange,
  onDirtyChange,
}: Props) {
  const [initialDraft] = useState(() => initialTemplate ?? createStudentICardTemplate());
  const [draft, setDraft] = useState(initialDraft);
  const [nameTouched, setNameTouched] = useState(false);
  const [designerOpen, setDesignerOpen] = useState(false);
  const [brandingBusy, setBrandingBusy] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const [create, createState] = useCreateRecordIdTemplateMutation();
  const [update, updateState] = useUpdateRecordIdTemplateMutation();
  const textFit = useStudentICardTextFit(draft, canEdit && designerOpen);
  const saveBusy = createState.isLoading || updateState.isLoading;
  const busy = brandingBusy || saveBusy;
  const nameError = nameTouched && !draft.name.trim();
  const dirty = JSON.stringify(draft) !== JSON.stringify(initialDraft);
  const layout = designerOpen ? null : readStudentICardLayout(draft);
  const portrait = (layout?.orientation ?? draft.orientation) === 'Vertical';
  // The legacy PDF renderer uses 54 mm for the card's short edge.
  const size =
    draft.schemaVersion === 2
      ? layout
      : { widthMm: portrait ? 54 : 85.6, heightMm: portrait ? 85.6 : 54 };
  const finishedSize =
    size && [size.widthMm, size.heightMm].every((value) => Number.isFinite(value) && value > 0)
      ? `${size.widthMm} × ${size.heightMm} mm`
      : 'Finished size unavailable';
  const hasBack = Boolean(layout?.back && draft.backSideEnabled);
  const visibleElements = [
    ...(layout?.front.elements ?? []),
    ...(hasBack ? (layout?.back?.elements ?? []) : []),
  ].filter((element) => element.visible && element.opacity !== 0);
  const legacy = draft.schemaVersion !== 2;
  const visibleFieldKeys = new Set(visibleElements.map((element) => element.fieldKey));
  const includedFields = Object.entries(STUDENT_ICARD_TOKENS)
    .filter(([key]) => draft.fields.includes(key) && (legacy || visibleFieldKeys.has(key)))
    .map(([, label]) => label);
  if (draft.showPhoto && (legacy || visibleElements.some((element) => element.type === 'photo')))
    includedFields.push('Student photo');
  if (draft.showQrCode && (legacy || visibleElements.some((element) => element.type === 'qr')))
    includedFields.push('QR code');

  useEffect(() => {
    onBusyChange(busy);
  }, [busy, onBusyChange]);
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const patchDraft = (patch: Partial<IdCardTemplate>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setError('');
  };

  const openDesigner = () => {
    const name = draft.name.trim();
    setNameTouched(true);
    if (!name) return;
    if (draft.schemaVersion !== 2) {
      patchDraft(
        applyStudentICardDesign(
          draft,
          getStudentICardLayout(draft),
          getStudentICardPrintSettings(draft)
        )
      );
    }
    setDesignerOpen(true);
  };

  const save = async () => {
    if (!canEdit || busy || saving.current) return;
    const name = draft.name.trim();
    if (!name) {
      setNameTouched(true);
      setDesignerOpen(false);
      return;
    }
    const designErrors = getStudentICardDesignErrors(draft);
    const validationError = !draft.schoolName.trim()
      ? 'Enter a school name.'
      : !draft.fields.length
        ? 'Choose at least one card field.'
        : designErrors[0];
    if (validationError) {
      openDesigner();
      setError(validationError);
      return;
    }
    if (textFit.issues?.length) {
      openDesigner();
      setError('');
      return;
    }

    const body = { ...draft, name };
    delete body.selection;
    delete body.selectionRestricted;
    saving.current = true;
    onBusyChange(true);
    try {
      if (draft.id) await update({ id: draft.id, body }).unwrap();
      else await create(body).unwrap();
      shikshaMitraToast.success({ message: 'I-Card template saved.' });
      onSaved();
    } catch (failure: unknown) {
      const problem = parseApiProblemDetail(failure);
      if (problem.errorCode === 'ShikshaMitra:IdentityCard:InvalidConfiguration') {
        openDesigner();
        setError(problem.detail);
        return;
      }
      shikshaMitraToast.error({
        message: 'The template could not be saved. Try again or reopen the template if it has changed.',
      });
    } finally {
      saving.current = false;
      onBusyChange(false);
    }
  };

  return (
    <Stack spacing={designerOpen ? 1 : 1.5} sx={{ height: 1, minHeight: 0, minWidth: 0 }}>
      <Box sx={{ display: { xs: 'none', sm: 'block' }, flexShrink: 0 }}>
        <CustomStepper
          steps={steps}
          activeStep={designerOpen ? 1 : 0}
          ariaLabel="I-Card template steps"
          density="compact"
        />
      </Box>
      <Typography variant="subtitle2" sx={{ display: { sm: 'none' } }} aria-live="polite">
        {designerOpen ? 'Step 2 of 2: Designer' : 'Step 1 of 2: Template'}
      </Typography>
      {error && !textFit.issues?.some((issue) => issue.message === error) && (
        <StudentFeedback
          notificationKey="STUDENT-ICARD-TEMPLATE-VALIDATION"
          presentation="persistent"
          severity="error"
        >
          {error}
        </StudentFeedback>
      )}
      {designerOpen && textFit.unavailable && (
        <StudentFeedback
          notificationKey="STUDENT-ICARD-TEMPLATE-TEXT-FIT"
          presentation="persistent"
          severity="warning"
        >
          Could not check text fit while editing. Save will check the template again.
        </StudentFeedback>
      )}
      <Box
        component="fieldset"
        disabled={!canEdit || busy}
        sx={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          overflowY: designerOpen ? 'hidden' : 'auto',
          border: 0,
          m: 0,
          p: 0,
        }}
      >
        {designerOpen ? (
          <StudentICardDesigner
            template={draft}
            disabled={!canEdit || busy}
            onBusyChange={setBrandingBusy}
            onChange={patchDraft}
            textFitIssues={textFit.issues}
          />
        ) : (
          <Grid container spacing={1.5} alignItems="start">
            <Grid size={{ xs: 12, md: 7 }} sx={{ minWidth: 0 }}>
              <Stack spacing={1.5}>
                <StudentICardTemplateStep
                  template={draft}
                  nameError={nameError}
                  onNameBlur={() => setNameTouched(true)}
                  onChange={patchDraft}
                />
                <FormSectionCard
                  title="Included Fields"
                  aria-label="Included Fields"
                  icon={GlobalIcons.studentProfile}
                  descriptionTooltip="Shows the student fields, photo and QR code included on the enabled card sides. Edit them in Designer."
                  contentSpacing={1.5}
                >
                  <Typography variant="body2">
                    {includedFields.length > 0
                      ? includedFields.join(', ')
                      : layout || legacy
                        ? 'No fields included'
                        : 'Included fields unavailable'}
                  </Typography>
                </FormSectionCard>
              </Stack>
            </Grid>
            <Grid size={{ xs: 12, md: 5 }} sx={{ minWidth: 0 }}>
              <FormSectionCard
                title="Template Preview"
                aria-label="Template Preview"
                icon={GlobalIcons.fullPreview}
                descriptionTooltip="The preview uses sample fields. The size and sides reflect the current template."
                contentSpacing={1.5}
              >
                <Stack spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
                  <Box sx={{ width: 1, maxWidth: portrait ? 208 : 384 }}>
                    <StudentCardPreview template={draft} previewLegacyBack />
                  </Box>
                  <Stack
                    direction="row"
                    gap={1}
                    alignItems="center"
                    justifyContent="center"
                    flexWrap="wrap"
                    aria-live="polite"
                  >
                    <Typography variant="body2" color="text.secondary">
                      {finishedSize}
                    </Typography>
                    <Label>{portrait ? 'Portrait' : 'Landscape'}</Label>
                    {(layout || legacy) && (
                      <Typography variant="body2" color="text.secondary">
                        {hasBack ? 'Front and back' : 'Front only'}
                      </Typography>
                    )}
                  </Stack>
                </Stack>
              </FormSectionCard>
            </Grid>
          </Grid>
        )}
      </Box>
      <Stack
        direction="row"
        justifyContent="space-between"
        spacing={1}
        sx={{ flexShrink: 0, pt: 1, borderTop: 1, borderColor: 'divider' }}
      >
        <Button
          variant="outlined"
          disabled={busy}
          onClick={designerOpen ? () => setDesignerOpen(false) : onClose}
        >
          {designerOpen ? 'Back' : 'Cancel'}
        </Button>
        <Stack direction="row" spacing={1}>
          <Button
            variant={designerOpen ? 'contained' : 'outlined'}
            disabled={!canEdit || busy || (designerOpen && Boolean(textFit.issues?.length))}
            loading={saveBusy}
            onClick={save}
          >
            Save
          </Button>
          {!designerOpen && (
            <Button variant="contained" disabled={!canEdit || busy} onClick={openDesigner}>
              Next
            </Button>
          )}
        </Stack>
      </Stack>
    </Stack>
  );
}
