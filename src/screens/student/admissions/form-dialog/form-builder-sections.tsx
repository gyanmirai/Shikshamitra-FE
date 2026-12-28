import type { ReactNode } from 'react';
import type { FormikProps } from 'formik';
import type { DragStartEvent, CollisionDetection, KeyboardCoordinateGetter } from '@dnd-kit/core';
import type {
  AdmissionFormField,
  CreateUpdateAdmissionForm,
  AdmissionFormSystemFieldMetadata,
} from 'src/redux/student/admissions/admission-forms-api';

import Box from '@mui/material/Box';
import Menu from '@mui/material/Menu';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import { isEqual } from 'src/utils/helper';
import { GlobalIcons } from 'src/utils/icons';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useResponsive } from 'src/hooks/use-responsive';
import { shikshaMitraToast } from 'src/components/toast';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useRef, useState, useEffect, useCallback } from 'react';
import CustomTooltip from 'src/components/custom-tooltip';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { StudentFeedback } from 'src/components/student-feedback';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import {
  useSensor,
  DndContext,
  useSensors,
  DragOverlay,
  closestCenter,
  pointerWithin,
  PointerSensor,
  KeyboardSensor,
  defaultDropAnimationSideEffects,
} from '@dnd-kit/core';

import { getSectionStepId } from './form-step-groups';
import { reorderFormBuilder } from './reorder-form-builder';
import { FormBuilderPalette } from './form-builder-palette';
import { FormValidationPanel } from './form-validation-panel';
import { FormBuilderProperties } from './form-builder-properties';
import { useFormInheritance } from './hooks/use-form-inheritance';
import { useFormBuilderHistory } from './hooks/use-form-builder-history';
import { FormBuilderFieldDragPreview } from './form-builder-field';
import { FormBuilderCanvas } from './components/form-builder-canvas';
import { FormBuilderWorkspace } from './components/form-builder-workspace';
import { useFormBuilderCommands } from './hooks/use-form-builder-commands';
import {
  changeBuilderFieldLocations,
  getInquiryFieldPlacementTarget,
} from './form-builder-field-move';
import {
  getLinkedFieldDeletionReasons,
  getRemovableStudentGroupFields,
} from './form-builder-linked-fields';
import { useFormBuilderSelection } from './hooks/use-form-builder-selection';
import { FormBuilderLivePreview } from './components/form-builder-live-preview';
import { getBuilderIssueRecoveryGuidance } from './form-builder-issue-navigation';
import { FormBuilderValidationNotice } from './components/form-builder-validation-notice';
import {
  FormInheritancePanel,
  InheritedFieldDrawer,
  InheritedFieldSettings,
} from './components/form-inheritance-panel';
import {
  getInheritedFields,
  getInheritanceBuilderValues,
  getInheritancePreviewValues,
  markInheritedRegistrationFields,
} from './form-inheritance-model';

import type { BuilderIssueTarget } from './form-builder-issue-navigation';
import type { BuilderNavigationRequest } from './types/builder-navigation';

const fieldDropAnimation = {
  duration: 180,
  easing: 'cubic-bezier(0.2, 0, 0, 1)',
  sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0.2' } } }),
};

const sectionDragTarget = (id: string | number) => String(id).startsWith('section:');

const detectBuilderDrop: CollisionDetection = (args) => {
  if (!sectionDragTarget(args.active.id)) {
    if (!args.pointerCoordinates) return closestCenter(args);
    const hits = pointerWithin(args);
    return [
      ...hits.filter(({ id }) => !sectionDragTarget(id)),
      ...hits.filter(({ id }) => sectionDragTarget(id)),
    ];
  }
  const sectionArgs = {
    ...args,
    droppableContainers: args.droppableContainers.filter(({ id }) => sectionDragTarget(id)),
  };
  return args.pointerCoordinates ? pointerWithin(sectionArgs) : closestCenter(sectionArgs);
};

const getBuilderKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  const { active } = args.context;
  if (!active || !sectionDragTarget(active.id)) return sortableKeyboardCoordinates(event, args);
  // The sortable keyboard sensor ranks all measured targets, including nested fields.
  const droppableRects = new Map(
    [...args.context.droppableRects].filter(([id]) => sectionDragTarget(id))
  );
  return sortableKeyboardCoordinates(event, {
    ...args,
    context: { ...args.context, droppableRects },
  });
};

export function FormBuilderSections({
  formik,
  reservedFieldCodes,
  footer,
  publishIssueTarget,
  onPublishIssueHandled,
}: {
  formik: FormikProps<CreateUpdateAdmissionForm>;
  reservedFieldCodes?: { current: Set<string> };
  footer?: ReactNode;
  publishIssueTarget?: BuilderIssueTarget;
  onPublishIssueHandled?: () => void;
}) {
  const inheritance = useFormInheritance();
  const inheritedFields = getInheritedFields(
    getInheritancePreviewValues(
      formik.values,
      inheritance?.preview?.definition,
      inheritance?.preview?.inquiryContextSections
    )
  );
  const builderFormik = {
    ...formik,
    values: markInheritedRegistrationFields(formik.values, inheritance?.preview?.definition),
  };
  const projectForm = (form: CreateUpdateAdmissionForm) =>
    getInheritanceBuilderValues(
      form,
      inheritance?.preview?.definition,
      inheritance?.previewBaseSectionIds,
      inheritance?.preview?.inquiryContextSections,
      inheritance?.preview
    );
  const effectiveForm = projectForm(formik.values);
  const selection = useFormBuilderSelection(effectiveForm.sections);
  const selectSection = selection.select;
  const viewedSource = useRef<string | null>(null);
  const sourceId = inheritance?.sourceId;
  const firstSourceSectionId = effectiveForm.sections.find((section) =>
    section.fields.some((field) => field.inheritedFrom?.inquiryFormDefinitionId === sourceId)
  )?.id;
  useEffect(() => {
    if (!sourceId) viewedSource.current = null;
    else if (firstSourceSectionId && viewedSource.current !== sourceId) {
      selectSection(firstSourceSectionId, null);
      viewedSource.current = sourceId;
    }
  }, [sourceId, firstSourceSectionId, selectSection]);
  const selectedBaseSectionIndex = formik.values.sections.findIndex((section) =>
    section.fields.some((field) => field.id === selection.selectedFieldId)
  );
  const selectedBaseFieldIndex =
    selectedBaseSectionIndex >= 0
      ? formik.values.sections[selectedBaseSectionIndex].fields.findIndex(
          (field) => field.id === selection.selectedFieldId
        )
      : -1;
  const selectedBaseLocation =
    selectedBaseSectionIndex >= 0 && selectedBaseFieldIndex >= 0
      ? { sectionIndex: selectedBaseSectionIndex, fieldIndex: selectedBaseFieldIndex }
      : null;
  const theme = useTheme();
  const desktop = useResponsive('up', 'lg');
  const [canvasMode, setCanvasMode] = useState<'design' | 'preview'>('design');
  const [newStepId, setNewStepId] = useState<string | null>(null);
  const [mobilePanel, setMobilePanel] = useState<'fields' | 'form'>('form');
  const [sidePanel, setSidePanel] = useState<'settings' | null>(null);
  const history = useFormBuilderHistory(formik, sidePanel === 'settings');
  const [settingsBaseline, setSettingsBaseline] = useState<CreateUpdateAdmissionForm['sections']>();
  const [discardOpen, setDiscardOpen] = useState(false);
  const [removeGroup, setRemoveGroup] = useState<{
    name: string;
    fields: AdmissionFormSystemFieldMetadata[];
  }>();
  const removableGroupFields = (fields: AdmissionFormSystemFieldMetadata[]) =>
    getRemovableStudentGroupFields(builderFormik.values, effectiveForm, fields);
  const pendingGroupFields = removeGroup ? removableGroupFields(removeGroup.fields) : [];
  const [invalidLabelDraft, setInvalidLabelDraft] = useState<{
    fieldId: string | null;
    value: string;
  }>();
  const closeFieldSettings = () => {
    setDiscardOpen(false);
    setSettingsBaseline(undefined);
    setInvalidLabelDraft(undefined);
    setSidePanel(null);
  };
  const requestCloseFieldSettings = () => {
    if (
      settingsBaseline &&
      (invalidLabelDraft || !isEqual(settingsBaseline, formik.values.sections))
    ) {
      setDiscardOpen(true);
      return;
    }
    closeFieldSettings();
  };
  const discardFieldSettings = () => {
    if (settingsBaseline) formik.setFieldValue('sections', settingsBaseline);
    closeFieldSettings();
  };
  const [gridAnchor, setGridAnchor] = useState<HTMLElement | null>(null);
  const [navigationRequest, setNavigationRequest] = useState<BuilderNavigationRequest>();

  const [activeFieldDrag, setActiveFieldDrag] = useState<{
    field: AdmissionFormField;
    width?: number;
  } | null>(null);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const previewReady =
    !inheritance?.enabled ||
    Boolean(
      !inheritance.loading &&
      !inheritance.failed &&
      !inheritance.sourceFailed &&
      inheritance.preview?.isValid
    );
  const groupRemovalReady =
    !inheritance?.enabled ||
    Boolean(
      !inheritance.loading &&
      !inheritance.failed &&
      !inheritance.sourceFailed &&
      inheritance.preview?.definition
    );
  const selectedStepId = selection.selectedSection
    ? getSectionStepId(selection.selectedSection)
    : undefined;
  const authoredSection = formik.values.inheritance?.useRegistrationSteps
    ? (formik.values.sections.find((section) => section.id === selection.selectedSectionId) ??
      formik.values.sections.find((section) => getSectionStepId(section) === selectedStepId))
    : undefined;
  const inquiryFieldTarget =
    selection.selectedSection &&
    getInquiryFieldPlacementTarget(formik.values, selection.selectedSection)
      ? selection.selectedSection
      : undefined;
  const commands = useFormBuilderCommands(
    formik,
    authoredSection?.id ?? selection.selectedSectionId,
    selection.select,
    inheritedFields,
    (field) => inheritance?.selectField(field),
    inquiryFieldTarget,
    reservedFieldCodes
  );
  const addStep = (afterStepId?: string) => {
    const stepId = commands.addStep(afterStepId);
    setNewStepId(stepId ?? null);
    setCanvasMode('design');
    setMobilePanel('form');
  };
  const selectCanvasField = useCallback(
    (sectionId: string, fieldId: string | null) => {
      const selectedField = effectiveForm.sections
        .find((section) => section.id === sectionId)
        ?.fields.find((field) => field.id === fieldId);
      selectSection(sectionId, fieldId);
      if (selectedField?.inheritedFrom) {
        inheritance?.selectField(selectedField);
        setSidePanel(null);
        return;
      }
      inheritance?.selectField(null);
      if (fieldId) {
        // Choice edits can also repair related fields, so retain the full section draft.
        setSettingsBaseline(formik.values.sections);
        setSidePanel('settings');
      } else setSidePanel(null);
    },
    [effectiveForm.sections, formik.values.sections, inheritance, selectSection]
  );
  const selectIssue = useCallback(
    (target: BuilderIssueTarget) => {
      setCanvasMode('design');
      setMobilePanel('form');
      let resolved = target;
      if (target.kind === 'field') {
        const base = formik.values.sections
          .flatMap((section) => section.fields)
          .find((field) => field.id === target.fieldId);
        const section = effectiveForm.sections.find((item) =>
          item.fields.some(
            (field) =>
              field.id === target.fieldId ||
              Boolean(
                target.fieldIdentity && field.inheritedFrom?.fieldIdentity === target.fieldIdentity
              ) ||
              Boolean(base?.fieldIdentity && base.fieldIdentity === field.fieldIdentity) ||
              Boolean(
                base?.bindingType === 0 &&
                field.bindingType === 0 &&
                base.bindingKey &&
                field.bindingKey?.toLowerCase() === base.bindingKey.toLowerCase()
              )
          )
        );
        const field = section?.fields.find(
          (item) =>
            item.id === target.fieldId ||
            Boolean(
              target.fieldIdentity && item.inheritedFrom?.fieldIdentity === target.fieldIdentity
            ) ||
            Boolean(base?.fieldIdentity && base.fieldIdentity === item.fieldIdentity) ||
            Boolean(
              base?.bindingType === 0 &&
              item.bindingType === 0 &&
              base.bindingKey &&
              item.bindingKey?.toLowerCase() === base.bindingKey.toLowerCase()
            )
        );
        if (section && field) {
          resolved = {
            ...target,
            sectionId: section.id,
            stepId: getSectionStepId(section),
            fieldId: field.id,
            owner: field.inheritedFrom ? 'inquiry' : 'registration',
          };
          selectCanvasField(section.id, field.id);
        }
      } else if (target.kind !== 'form') {
        selectCanvasField(target.sectionId, null);
      }
      const guidance = getBuilderIssueRecoveryGuidance(resolved);
      if (guidance) shikshaMitraToast.warning({ message: guidance });
      setNavigationRequest((previous) => ({
        target: resolved,
        sequence: (previous?.sequence ?? 0) + 1,
      }));
    },
    [effectiveForm.sections, formik.values.sections, selectCanvasField]
  );
  const handledPublishIssue = useRef<BuilderIssueTarget>(undefined);
  useEffect(() => {
    if (!publishIssueTarget || handledPublishIssue.current === publishIssueTarget) return;
    handledPublishIssue.current = publishIssueTarget;
    selectIssue(publishIssueTarget);
    onPublishIssueHandled?.();
  }, [publishIssueTarget, onPublishIssueHandled, selectIssue]);
  const { selectedSection } = selection;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: getBuilderKeyboardCoordinates })
  );
  const handleDragStart = ({ active }: DragStartEvent) => {
    const activeId = String(active.id);
    if (!activeId.startsWith('field:')) {
      setActiveFieldDrag(null);
      return;
    }
    const fieldId = activeId.slice(activeId.lastIndexOf(':') + 1);
    const field = effectiveForm.sections
      .flatMap((section) => section.fields)
      .find((item) => item.id === fieldId);
    setActiveFieldDrag(field ? { field, width: active.rect.current.initial?.width } : null);
  };
  const selectedBaseField =
    selectedBaseLocation &&
    builderFormik.values.sections[selectedBaseLocation.sectionIndex]?.fields[
      selectedBaseLocation.fieldIndex
    ];
  const labelDraft =
    invalidLabelDraft?.fieldId === selection.selectedFieldId ? invalidLabelDraft?.value : undefined;
  const invalidFieldLabel = Boolean(
    selectedBaseField &&
    !selectedBaseField.inheritedFrom &&
    !(labelDraft ?? selectedBaseField.label).trim()
  );
  const settingsContent = (
    <Stack sx={{ height: 1, minHeight: 0 }}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ px: 2, py: 1.5 }}
      >
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Typography id="admission-form-field-settings-title" component="h2" variant="h6">
            Field Settings
          </Typography>
          <InfoTooltipIcon
            label="About Field Settings"
            keepSidePlacement
            title={
              <Box component="span" sx={{ display: 'block', maxWidth: '10rem' }}>
                Configure the field, answer options and visibility. Changes stay in this draft until
                you save.
              </Box>
            }
          />
        </Stack>
        <IconButton aria-label="Close Field Settings" onClick={requestCloseFieldSettings}>
          <Iconify icon="mdi:close" />
        </IconButton>
      </Stack>
      <Divider />
      <Box sx={{ flex: 1, minHeight: 0 }}>
        {selectedBaseLocation &&
        builderFormik.values.sections[selectedBaseLocation.sectionIndex]?.fields[
          selectedBaseLocation.fieldIndex
        ]?.inheritedFrom ? (
          <Box sx={{ p: 1.5 }}>
            <InheritedFieldSettings
              formik={formik}
              field={
                builderFormik.values.sections[selectedBaseLocation.sectionIndex].fields[
                  selectedBaseLocation.fieldIndex
                ]
              }
              sourceName={inheritance?.source?.name ?? 'Source Inquiry'}
            />
          </Box>
        ) : (
          <FormBuilderProperties
            formik={builderFormik}
            selectedLocation={selectedBaseLocation}
            navigationRequest={navigationRequest}
            labelDraft={labelDraft}
            onLabelDraftChange={(value) =>
              setInvalidLabelDraft(
                value === undefined
                  ? undefined
                  : {
                      fieldId: selection.selectedFieldId,
                      value,
                    }
              )
            }
            linkedFieldReason={
              selection.selectedFieldId
                ? getLinkedFieldDeletionReasons(
                    effectiveForm.sections.flatMap((section) => section.fields)
                  ).get(selection.selectedFieldId)
                : undefined
            }
          />
        )}
      </Box>
      <Stack
        direction="row"
        spacing={1}
        justifyContent="flex-end"
        sx={{ p: 1.5, borderTop: 1, borderColor: 'divider' }}
      >
        <Button
          type="button"
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={requestCloseFieldSettings}
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="small"
          variant="contained"
          startIcon={<Iconify icon={GlobalIcons.approvedIcon} width={18} aria-hidden />}
          disabled={invalidFieldLabel}
          onClick={closeFieldSettings}
        >
          Done
        </Button>
      </Stack>
    </Stack>
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={detectBuilderDrop}
      onDragStart={handleDragStart}
      onDragEnd={(event) => {
        reorderFormBuilder(event, formik, selection.selectForReorder, projectForm);
        setActiveFieldDrag(null);
      }}
      onDragCancel={() => setActiveFieldDrag(null)}
    >
      <>
        <FormBuilderWorkspace
          panel={mobilePanel}
          onPanelChange={setMobilePanel}
          fieldsNeedAttention={Boolean(
            commands.systemFieldsQuery.isError ||
            inheritance?.failed ||
            inheritance?.sourceFailed ||
            inheritance?.connectionsFailed ||
            (inheritance?.preview && !inheritance.preview.isValid)
          )}
          fields={
            <Stack sx={{ flex: 1, minHeight: 0 }}>
              <FormInheritancePanel />
              {commands.systemFieldsQuery.isError && (
                <StudentFeedback
                  notificationKey="STU-0368"
                  presentation="persistent"
                  severity="warning"
                  action={
                    <Button size="small" onClick={() => commands.systemFieldsQuery.refetch()}>
                      Retry
                    </Button>
                  }
                >
                  Student fields could not load. Custom fields are still available.
                </StudentFeedback>
              )}
              <FormBuilderPalette
                purpose={formik.values.purpose}
                systemFields={commands.selectableSystemFields}
                usedBindings={[
                  ...inheritedFields
                    .filter((field) => field.bindingType === 0 && field.bindingKey)
                    .map((field) => field.bindingKey!),
                  ...formik.values.sections.flatMap((section) =>
                    section.fields
                      .filter((field) => field.bindingType === 0 && field.bindingKey)
                      .map((field) => field.bindingKey!)
                  ),
                ]}
                targetLabel={
                  inquiryFieldTarget?.name ?? authoredSection?.name ?? selectedSection?.name
                }
                loading={commands.systemFieldsQuery.isLoading}
                error={commands.systemFieldsQuery.isError}
                onAddField={commands.addField}
                canRemoveGroupSection={(fields) =>
                  !formik.isSubmitting &&
                  groupRemovalReady &&
                  removableGroupFields(fields).length > 0
                }
                onRemoveGroupSection={(name, fields) => setRemoveGroup({ name, fields })}
                onViewExisting={(binding) => {
                  const section = effectiveForm.sections.find((item) =>
                    item.fields.some(
                      (field) =>
                        field.bindingType === 0 &&
                        field.bindingKey?.toLowerCase() === binding.toLowerCase()
                    )
                  );
                  const field = section?.fields.find(
                    (item) =>
                      item.bindingType === 0 &&
                      item.bindingKey?.toLowerCase() === binding.toLowerCase()
                  );
                  if (!section || !field) return;
                  setCanvasMode('design');
                  setMobilePanel('form');
                  selectCanvasField(section.id, field.id);
                  setNavigationRequest((previous) => ({
                    sequence: (previous?.sequence ?? 0) + 1,
                    target: {
                      kind: 'field',
                      sectionId: section.id,
                      stepId: getSectionStepId(section),
                      fieldId: field.id,
                      owner: field.inheritedFrom ? 'inquiry' : 'registration',
                    },
                  }));
                }}
                onAddGroupSection={(name, fields) => {
                  if (!commands.addGroupSection(name, fields)) return;
                  setCanvasMode('design');
                  setSidePanel(null);
                  setMobilePanel('form');
                }}
              />
            </Stack>
          }
          form={
            <Box sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0 }}>
              <Stack
                direction={{ xs: 'column', lg: 'row' }}
                spacing={1.5}
                alignItems={{ xs: 'stretch', lg: 'center' }}
                justifyContent="space-between"
                sx={{ p: 1.5, flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}
              >
                <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
                  <FormValidationPanel
                    form={getInheritanceBuilderValues(
                      formik.values,
                      inheritance?.preview?.definition,
                      inheritance?.previewBaseSectionIds
                    )}
                    onSelectIssue={selectIssue}
                  />
                </Stack>
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  flexWrap="wrap"
                  alignItems="center"
                  justifyContent="flex-end"
                >
                  {formik.values.layoutType === 1 && (
                    <Button
                      aria-label="Add Step"
                      size="small"
                      variant="outlined"
                      startIcon={<Iconify icon="mdi:plus" width={18} />}
                      disabled={formik.isSubmitting}
                      onClick={() => addStep()}
                    >
                      Step
                    </Button>
                  )}
                  <Stack role="group" aria-label="Form edit history" direction="row" spacing={0.5}>
                    <CustomTooltip title="Undo">
                      <span>
                        <IconButton
                          aria-label="Undo"
                          size="small"
                          disabled={!history.canUndo || formik.isSubmitting}
                          onClick={() => {
                            history.undo();
                            setNewStepId(null);
                          }}
                          sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}
                        >
                          <Iconify icon="mdi:undo" width={20} />
                        </IconButton>
                      </span>
                    </CustomTooltip>
                    <CustomTooltip title="Redo">
                      <span>
                        <IconButton
                          aria-label="Redo"
                          size="small"
                          disabled={!history.canRedo || formik.isSubmitting}
                          onClick={() => {
                            history.redo();
                            setNewStepId(null);
                          }}
                          sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}
                        >
                          <Iconify icon="mdi:redo" width={20} />
                        </IconButton>
                      </span>
                    </CustomTooltip>
                  </Stack>
                  <Button
                    aria-label="Add Section"
                    size="small"
                    variant="outlined"
                    startIcon={<Iconify icon="mdi:plus" width={18} />}
                    onClick={() => {
                      commands.addSection();
                      setCanvasMode('design');
                      setMobilePanel('form');
                    }}
                  >
                    Section
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Iconify icon="mdi:view-grid-outline" width={18} />}
                    endIcon={<Iconify icon="mdi:chevron-down" width={18} />}
                    aria-expanded={Boolean(gridAnchor)}
                    aria-controls={gridAnchor ? 'admission-form-grid-menu' : undefined}
                    onClick={(event) => setGridAnchor(event.currentTarget)}
                  >
                    Grid Layout
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={
                      <Iconify
                        icon={canvasMode === 'preview' ? 'mdi:pencil-outline' : 'mdi:eye-outline'}
                        width={18}
                      />
                    }
                    disabled={canvasMode !== 'preview' && !previewReady}
                    onClick={() => setCanvasMode(canvasMode === 'preview' ? 'design' : 'preview')}
                  >
                    {canvasMode === 'preview' ? 'Back to Builder' : 'Preview'}
                  </Button>
                </Stack>
              </Stack>
              <Menu
                id="admission-form-grid-menu"
                anchorEl={gridAnchor}
                open={Boolean(gridAnchor)}
                onClose={() => setGridAnchor(null)}
              >
                {[1, 2, 3, 4].map((count) => (
                  <MenuItem
                    key={count}
                    selected={formik.values.fieldsPerRow === count}
                    onClick={() => {
                      formik.setFieldValue('fieldsPerRow', count);
                      setGridAnchor(null);
                    }}
                  >
                    {count === 1 ? '1 Column' : `${count} columns`}
                  </MenuItem>
                ))}
              </Menu>
              <Box sx={{ flex: 1, minHeight: 0 }}>
                {canvasMode === 'design' ? (
                  <FormBuilderCanvas
                    formik={formik}
                    effectiveForm={effectiveForm}
                    navigationRequest={navigationRequest}
                    selectedSectionId={selection.selectedSectionId}
                    selectedFieldId={selection.selectedFieldId}
                    onSelect={selectCanvasField}
                    projectForm={projectForm}
                    onMoveComplete={(sectionId, fieldId, stepId) => {
                      if (fieldId) selection.selectForReorder(sectionId, fieldId);
                      else selectCanvasField(sectionId, null);
                      const section = effectiveForm.sections.find((item) => item.id === sectionId);
                      if (section)
                        setNavigationRequest((previous) => ({
                          target: fieldId
                            ? {
                                kind: 'field',
                                owner: 'registration',
                                sectionId,
                                fieldId,
                                stepId: getSectionStepId(section),
                              }
                            : {
                                kind: 'section',
                                sectionId,
                                stepId: stepId ?? getSectionStepId(section),
                              },
                          sequence: (previous?.sequence ?? 0) + 1,
                        }));
                    }}
                    newStepId={newStepId}
                    onNewStepReady={setNewStepId}
                    footer={desktop ? footer : undefined}
                  />
                ) : (
                  <Stack sx={{ height: 1, minHeight: 0 }}>
                    <Box sx={{ flex: 1, minHeight: 0 }}>
                      {previewReady ? (
                        <FormBuilderLivePreview
                          form={getInheritancePreviewValues(
                            formik.values,
                            inheritance?.preview?.definition,
                            inheritance?.preview?.inquiryContextSections
                          )}
                        />
                      ) : (
                        <Box sx={{ p: 2 }}>
                          <StudentFeedback
                            notificationKey="STU-0366"
                            presentation="inline"
                            severity={inheritance?.loading ? 'info' : 'warning'}
                          >
                            {inheritance?.loading
                              ? 'Checking Inquiry Questions Before Showing This Preview.'
                              : 'Review the Inquiry Question Checks Before Opening This Preview.'}
                          </StudentFeedback>
                        </Box>
                      )}
                    </Box>
                    {desktop && footer}
                  </Stack>
                )}
              </Box>
            </Box>
          }
        >
          <FormBuilderValidationNotice formik={formik} onSelectIssue={selectIssue} />
          {!desktop && footer}
        </FormBuilderWorkspace>

        <Drawer
          anchor="right"
          open={sidePanel !== null}
          onClose={requestCloseFieldSettings}
          // Portal order keeps settings above the wizard and newly opened menus above settings.
          sx={{ zIndex: theme.zIndex.modal }}
          slotProps={{
            paper: {
              'aria-labelledby': 'admission-form-field-settings-title',
              sx: { width: { xs: 1, sm: 440 }, maxWidth: 1 },
            },
          }}
        >
          {settingsContent}
        </Drawer>
        <ConfirmDialog
          open={discardOpen}
          title="Discard Unsaved Changes?"
          content="Your changes to these field settings will be lost if you discard them."
          icon="warning"
          cancelText="Keep editing"
          onClose={() => setDiscardOpen(false)}
          disableBackdropClick
          action={
            <Button
              type="button"
              variant="contained"
              color="error"
              startIcon={<Iconify icon={GlobalIcons.delete} />}
              onClick={discardFieldSettings}
            >
              Discard changes
            </Button>
          }
        />
        <InheritedFieldDrawer />
        <ConfirmDialog
          open={Boolean(removeGroup)}
          title={`Remove All ${removeGroup?.name ?? ''} Fields?`}
          content={`This removes ${pendingGroupFields.length} eligible fields from this form draft. Protected and inherited fields are retained.`}
          onClose={() => setRemoveGroup(undefined)}
          action={
            <Button
              type="button"
              variant="contained"
              color="error"
              disabled={!pendingGroupFields.length || formik.isSubmitting || !groupRemovalReady}
              onClick={() => {
                formik.setFieldValue(
                  'sections',
                  changeBuilderFieldLocations(formik.values.sections, pendingGroupFields)
                );
                if (pendingGroupFields.some((field) => field.id === selection.selectedFieldId)) {
                  if (selection.selectedSectionId) selectSection(selection.selectedSectionId, null);
                  closeFieldSettings();
                }
                setRemoveGroup(undefined);
              }}
            >
              Remove all
            </Button>
          }
        />
        <DragOverlay
          dropAnimation={reduceMotion ? null : fieldDropAnimation}
          style={{ width: activeFieldDrag?.width, pointerEvents: 'none' }}
        >
          {activeFieldDrag ? <FormBuilderFieldDragPreview field={activeFieldDrag.field} /> : null}
        </DragOverlay>
      </>
    </DndContext>
  );
}
