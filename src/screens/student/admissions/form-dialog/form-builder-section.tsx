import type { FormikProps } from 'formik';
import type {
  AdmissionFormSection,
  CreateUpdateAdmissionForm,
} from 'src/redux/student/admissions/admission-forms-api';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import { CSS } from '@dnd-kit/utilities';
import { useRef, useEffect } from 'react';
import Collapse from '@mui/material/Collapse';
import TextField from '@mui/material/TextField';
import { useSortable } from '@dnd-kit/sortable';
import { useBoolean } from 'src/hooks/use-boolean';
import CustomAccordion from 'src/components/custom-accordian';

import { getAdmissionLanguageLabel } from './form-languages';
import { isSectionDeletionLocked } from './inquiry-default-fields';
import { FormBuilderSectionHeader } from './components/form-builder-section-header';
import { FormBuilderSectionFields } from './components/form-builder-section-fields';
import { removeEmptyInquirySectionFromRegistration } from './form-inheritance-arrangement';
import { isRegistrationStepSection, getAdmissionFormStepGroups } from './form-step-groups';
import { getFormDependencyMoveError, getFormBuilderMoveOrderError } from './reorder-form-builder';
import { removeRegistrationFormSection, removeCoveredRegistrationSection } from './form-inheritance-model';
import {
  changeBuilderFieldLocations,
  getCoreFieldDestinationError,
  getInquiryFieldPlacementTarget,
} from './form-builder-field-move';

import type { BuilderNavigationRequest } from './types/builder-navigation';

type Props = {
  formik: FormikProps<CreateUpdateAdmissionForm>;
  sectionIndex: number;
  selectedSectionId: string | null;
  selectedFieldId: string | null;
  sectionReorderEnabled?: boolean;
  displaySection?: AdmissionFormSection;
  readOnly?: boolean;
  navigationRequest?: BuilderNavigationRequest;
  linkedFieldLocks?: ReadonlyMap<string, string>;
  sectionFieldLocks?: ReadonlyMap<string, string>;
  onFieldAction?: (fieldId: string, type: 'move' | 'delete') => void;
  onMoveSection?: () => void;
  projectForm?: (form: CreateUpdateAdmissionForm) => CreateUpdateAdmissionForm;
  onSelectSection: (sectionId: string) => void;
  onSelectField: (fieldId: string) => void;
};

export function FormBuilderSection({
  formik,
  sectionIndex,
  selectedSectionId,
  selectedFieldId,
  sectionReorderEnabled = true,
  displaySection,
  readOnly = false,
  navigationRequest,
  linkedFieldLocks,
  sectionFieldLocks = linkedFieldLocks,
  onFieldAction,
  onMoveSection,
  projectForm,
  onSelectSection,
  onSelectField,
}: Props) {
  const section = displaySection ?? formik.values.sections[sectionIndex];
  const path = `sections[${sectionIndex}]`;
  const nameMeta = formik.getFieldMeta<string>(`${path}.name`);
  const nameError = !readOnly && nameMeta.touched ? nameMeta.error : undefined;
  const selected = selectedSectionId === section.id;
  const settings = useBoolean();
  const expansion = useBoolean(true);
  const { onTrue: expand } = expansion;
  const { onTrue: openSettings } = settings;
  const settingsOpen = settings.value || Boolean(nameError);
  const expanded =
    expansion.value ||
    settingsOpen ||
    (formik.submitCount > 0 && Boolean(formik.errors.sections?.[sectionIndex]));
  const previousFieldCount = useRef(section.fields.length);
  useEffect(() => {
    if (section.fields.length > previousFieldCount.current) expand();
    previousFieldCount.current = section.fields.length;
  }, [expand, section.fields.length]);
  useEffect(() => {
    const target = navigationRequest?.target;
    if (!target || target.kind === 'form' || target.sectionId !== section.id) return undefined;
    expand();
    const editHeading =
      target.kind === 'section' && target.settingPath?.endsWith('.name') && !readOnly;
    if (editHeading) openSettings();
    const frame = requestAnimationFrame(() => {
      const element = document.getElementById(
        target.kind === 'field'
          ? `field-select-${target.fieldId}`
          : editHeading
            ? `section-heading-${section.id}`
            : `section-select-${section.id}`
      );
      element?.scrollIntoView?.({ block: 'nearest' });
      // Field issues focus their actual repair control in the settings drawer.
      if (target.kind === 'section') element?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [navigationRequest, section.id, expand, openSettings, readOnly]);
  const contentId = `section-content-${section.id}`;
  const hasLockedFields = isSectionDeletionLocked(
    formik.values.purpose,
    formik.values.sections,
    section,
    formik.values.coreFieldPolicyVersion
  );
  const approvedInquirySection = Boolean(getInquiryFieldPlacementTarget(formik.values, section));
  const canRemoveFromRegistration = readOnly && approvedInquirySection && !section.fields.length && !formik.isSubmitting;
  const canReorder = (!readOnly || approvedInquirySection) && sectionReorderEnabled && !formik.isSubmitting;
  const sortable = useSortable({
    id: `section:${section.id}`,
    disabled: { draggable: !canReorder, droppable: formik.isSubmitting },
  });
  const linkedFieldReason = [section, formik.values.sections[sectionIndex]]
    .flatMap((item) => item.fields)
    .map((field) => sectionFieldLocks?.get(field.id))
    .find(Boolean);
  const authored = formik.values.sections[sectionIndex];
  const preserveFieldsOnDelete = !readOnly && formik.values.purpose === 1 &&
    Boolean(formik.values.inheritance?.enabled) && !section.fields.length &&
    authored.fields.length > 0 && !authored.isRepeatable;
  const removeCoveredCard = preserveFieldsOnDelete && projectForm
    ? removeCoveredRegistrationSection(formik.values, authored, projectForm(formik.values))
    : undefined;
  const getSectionsAfterDelete = () => removeRegistrationFormSection(
    formik.values, sectionIndex, projectForm?.(formik.values).sections
  );
  const removeSection = () => {
    if (formik.isSubmitting) return;
    if (readOnly) {
      if (!canRemoveFromRegistration) return;
      const next = removeEmptyInquirySectionFromRegistration(formik.values, section);
      if (next) formik.setFieldValue('inheritance', next.inheritance);
      return;
    }
    if (removeCoveredCard) {
      formik.setFieldValue('inheritance', removeCoveredCard.inheritance);
      return;
    }
    if (!preserveFieldsOnDelete && !hasLockedFields && !linkedFieldReason)
      formik.setFieldValue('sections', getSectionsAfterDelete());
  };
  const getRelocation = (target: AdmissionFormSection, withoutSection: AdmissionFormSection[]) => {
    const form = formik.values;
    const sections = changeBuilderFieldLocations(withoutSection, authored.fields, target.id);
    const next = { ...form, sections };
    const reason = getCoreFieldDestinationError(target, withoutSection) ??
      getFormDependencyMoveError(form, next) ?? getFormBuilderMoveOrderError(form, next, projectForm);
    return { reason, sections };
  };
  const isDestination = (item: AdmissionFormSection) =>
    item.id !== authored.id && !isRegistrationStepSection(item) && !item.sourceSectionCode;
  const moveAndDelete = preserveFieldsOnDelete && !removeCoveredCard ? {
    getDestinations: () => {
      const withoutSection = getSectionsAfterDelete();
      return getAdmissionFormStepGroups(formik.values.sections).flatMap((step, index) =>
        step.sections.filter(({ section: target }) => isDestination(target)).map(({ section: target }) => ({
          value: target.id,
          label: target.name,
          group: formik.values.layoutType === 1 ? `Step ${index + 1} · ${step.name}` : '',
          reason: getRelocation(target, withoutSection).reason ?? '',
        }))
      );
    },
    move: (id: string) => {
      const target = formik.values.sections.find((item) => item.id === id && isDestination(item));
      if (formik.isSubmitting || !target) return 'Choose an available destination section.';
      const { sections, reason } = getRelocation(target, getSectionsAfterDelete());
      if (reason) return reason;
      formik.setFieldValue('sections', sections);
      onSelectSection(target.id);
      return undefined;
    },
  } : undefined;

  return (
    <Card
      ref={sortable.setNodeRef}
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
        opacity: sortable.isDragging ? 0.65 : 1,
      }}
      variant="outlined"
      sx={{
        borderRadius: 2,
        overflow: 'hidden',
        borderColor: 'divider',
        '& > .MuiAccordion-root, & > .MuiAccordion-root.Mui-expanded': {
          m: 0,
          borderRadius: 'inherit',
          color: 'text.primary',
          boxShadow: 'none',
        },
        '& .MuiAccordionDetails-root': { p: 0 },
      }}
    >
      <CustomAccordion
        title={section.name || `Section ${sectionIndex + 1}`}
        expanded={expanded}
        summary={
          <Box
            id={`section-header-${section.id}`}
            aria-controls={contentId}
            sx={{ borderRadius: 'inherit' }}
          >
            <FormBuilderSectionHeader
              section={section}
              sectionIndex={sectionIndex}
              selected={selected}
              settingsOpen={settingsOpen}
              expanded={expanded}
              contentId={contentId}
              readOnly={readOnly}
              canRemoveFromRegistration={canRemoveFromRegistration}
              removeCoveredCard={Boolean(removeCoveredCard)}
              deleteDisabled={hasLockedFields && !preserveFieldsOnDelete}
              deleteBlockedReason={preserveFieldsOnDelete ? undefined : linkedFieldReason}
              moveAndDelete={moveAndDelete}
              onToggleExpanded={() => {
                if (settingsOpen) settings.onFalse();
                expansion.setValue(!expanded);
              }}
              reorderEnabled={canReorder}
              sortable={sortable}
              onSelect={() => {
                expand();
                onSelectSection(section.id);
              }}
              onToggleSettings={() => {
                expand();
                settings.onToggle();
              }}
              nameError={nameError}
              onNameBlur={() => formik.setFieldTouched(`${path}.name`, true)}
              onNameChange={(value) => {
                settings.onTrue();
                formik.setFieldValue(`${path}.name`, value);
              }}
              onDelete={removeSection}
              onMove={formik.isSubmitting ? undefined : onMoveSection}
            />
          </Box>
        }
        content={
          <Box>
            <Collapse in={settingsOpen}>
              <Stack spacing={1} sx={{ px: 2, pb: 1 }}>
                {formik.values.supportedLanguages
                  .filter((language) => language !== formik.values.defaultLanguage)
                  .map((language) => (
                    <TextField
                      key={language}
                      fullWidth
                      size="small"
                      label={`${getAdmissionLanguageLabel(language)} Section Heading`}
                      value={section.translations?.[language]?.label ?? ''}
                      onChange={(event) =>
                        formik.setFieldValue(
                          `${path}.translations.${language}.label`,
                          event.target.value
                        )
                      }
                    />
                  ))}
              </Stack>
            </Collapse>
            <FormBuilderSectionFields
              formik={formik}
              sectionIndex={sectionIndex}
              displaySection={section}
              linkedFieldLocks={linkedFieldLocks}
              onFieldAction={onFieldAction}
              selectedFieldId={selectedFieldId}
              onSelectField={onSelectField}
            />
          </Box>
        }
      />
    </Card>
  );
}
