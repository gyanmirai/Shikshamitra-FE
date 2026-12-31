'use client';

import type { Board } from 'src/types/school';
import type { RootState } from 'src/redux/store';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { uuidv4 } from 'src/utils/uuidv4';
import { isEqual } from 'src/utils/helper';
import { Label } from 'src/components/label';
import { useRouter } from 'src/routes/hooks';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { LoadingButton } from 'src/components/loading-button';
import CustomizableTable from 'src/components/customizabaleTable';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { studentPaths, studentPermissions } from 'src/constants/student-menu';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useStudentDrawerExit } from 'src/screens/student/components/use-student-drawer-exit';
import { TableOverflowText } from 'src/components/customizabaleTable/components/TableOverflowText';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import { useGetStudentGrNumberPreviewsQuery } from 'src/redux/student/onboarding/student-onboarding-api';
import {
  Box,
  Stack,
  Button,
  Switch,
  TextField,
  IconButton,
  Typography,
  FormControlLabel,
} from '@mui/material';
import {
  useStudentSetupFormState,
  useStudentSetupEmbedding,
  StudentSetupManagerHeader as CustomBreadcrumbs,
} from 'src/screens/student/setup/embedding';

import RollOrderingFields from './roll-ordering-fields';
import { useOnboardingSettings } from '../onboarding-settings-context';
import { getNumberingPublishBlockMessage } from './numbering-publish-block';
import { GrNumberReview, GrNumberScopeFields } from './gr-number-scope-fields';
import { useOnboardingAcademicStructure } from './use-onboarding-academic-structure';
import { getOnboardingErrorMessage } from '../student-setup/student-onboarding-messages';
import { SettingsDrawer, SettingsSectionCard, visuallyHiddenValidationText } from './onboarding-settings-drawer';
import {
  formatGrNumber,
  getNumberingRuleStatus,
  createNumberingDraftVersion,
  defaultGrNumberConfiguration,
  defaultRollNumberConfiguration,
} from '../onboarding-settings-model';
import {
  SingleAcademicPathFields,
  normalizeSingleAcademicApplicability,
  createEmptySingleAcademicApplicability,
  buildOnboardingAcademicStructureOptions,
} from './onboarding-academic-applicability';

import type {
  GrNumberConfiguration,
  AcademicApplicableRule,
  RollNumberConfiguration,
} from '../onboarding-settings-model';

type ScreenProps = {
  embedded?: boolean;
  showWorkspaceBar?: boolean;
  createActionRef?: { current: (() => void) | null };
};
type Configuration = GrNumberConfiguration | RollNumberConfiguration;
type PendingPublication = {
  configuration: Configuration;
  action: 'publish' | 'update';
  fromEditor?: boolean;
  draftSaved?: boolean;
};

const academicPath = (rule: AcademicApplicableRule) => ({
  boardMode: rule.boardMode,
  boardIds: rule.boardIds,
  mediumMode: rule.mediumMode,
  academicMediumIds: rule.academicMediumIds,
  stageMode: rule.stageMode,
  academicMediumStageIds: rule.academicMediumStageIds,
  classMode: rule.classMode,
  standardIds: rule.standardIds,
});

const academicSchema = {
  boardIds: Yup.array().of(Yup.string().required()).length(1, 'Select one Board'),
  academicMediumIds: Yup.array().of(Yup.string().required()).length(1, 'Select one Medium'),
  academicMediumStageIds: Yup.array()
    .of(Yup.string().required())
    .when('stageMode', {
      is: 'selected',
      then: (schema) => schema.min(1, 'Select at least one School Level'),
    }),
  standardIds: Yup.array().of(Yup.string().required()).min(1, 'Select at least one Class'),
};
const grSchema = Yup.object({
  boardIds: academicSchema.boardIds,
  name: Yup.string()
    .trim()
    .required('Series name is required')
    .max(80, 'Series name must be 80 characters or fewer'),
  prefix: Yup.string().max(12, 'Prefix must be 12 characters or fewer'),
  suffix: Yup.string().max(12, 'Suffix must be 12 characters or fewer'),
  startingNumber: Yup.number()
    .typeError('Enter a whole starting number')
    .integer('Enter a whole starting number')
    .min(1, 'Starting number must be at least 1')
    .max(Number.MAX_SAFE_INTEGER, 'Starting number is too large. Enter a smaller whole number')
    .required('Starting number is required'),
  padding: Yup.number()
    .typeError('Enter a whole number for padding')
    .integer('Enter a whole number for padding')
    .min(1, 'Number padding must be at least 1')
    .max(12, 'Number padding must be 12 or fewer')
    .required('Number padding is required'),
  maximumNumber: Yup.number()
    .nullable()
    .transform((value, original) => (original === '' ? null : value))
    .typeError('Enter a whole maximum number')
    .integer('Enter a whole number')
    .min(1, 'Maximum number must be at least 1')
    .max(Number.MAX_SAFE_INTEGER, 'Maximum number is too large. Enter a smaller whole number')
    .test(
      'after-start',
      'Maximum number must be greater than or equal to the starting number',
      function validateMaximum(value) {
        return value == null || value >= Number(this.parent.startingNumber);
      }
    ),
});
const legacyGrSchema = grSchema.shape(academicSchema);
const scopedGrSchema = grSchema.shape({
  grUniquenessScope: Yup.string()
    .oneOf(['section', 'board'])
    .required('Select a GR number scope'),
  academicMediumStageIds: Yup.array()
    .of(Yup.string().required())
    .when('grUniquenessScope', {
      is: 'section',
      then: (schema) => schema.min(1, 'Select a section').required('Select a section'),
    }),
});
const grFormatFields = ['prefix', 'startingNumber', 'padding', 'suffix', 'maximumNumber'] as const;
const grValidationOrder = [
  'name',
  'boardIds',
  'grUniquenessScope',
  'academicMediumIds',
  'academicMediumStageIds',
  'standardIds',
  ...grFormatFields,
] as const;
const rollSchema = Yup.object({
  ...academicSchema,
  grouping: Yup.string().oneOf(['mixed', 'boys-first', 'girls-first']),
  nameFormat: Yup.string().oneOf(['first-name-first', 'surname-first']),
  arrangeBy: Yup.string()
    .oneOf(['studentName', 'grNumber', 'admissionDate', 'admissionNumber'])
    .required(),
  arrangeType: Yup.string().oneOf(['ascending', 'descending']).required(),
});

function academicTableValues(configuration: Configuration, boards: Board[]) {
  const options = buildOnboardingAcademicStructureOptions(boards);
  const status = getNumberingRuleStatus(configuration);
  const isIncompleteDefault =
    status === 'draft' && !configuration.boardIds.length &&
    (configuration.id === defaultGrNumberConfiguration.id ||
      configuration.id === defaultRollNumberConfiguration.id);
  const names = (ids: string[], choices: typeof options.boards) =>
    [...new Set(ids.map((id) => choices.find((item) => item.id === id)?.label ?? 'Unavailable'))].join(', ');
  const allBoards = isIncompleteDefault ? 'Not selected' : 'All boards';
  const allClasses = isIncompleteDefault ? 'Not selected' : 'All classes';
  return {
    board:
      configuration.boardMode === 'all'
        ? allBoards
        : names(configuration.boardIds, options.boards),
    medium:
      configuration.mediumMode === 'all'
        ? 'All media'
        : names(configuration.academicMediumIds, options.mediums),
    schoolLevel:
      configuration.stageMode === 'all'
        ? ('grUniquenessScope' in configuration && configuration.grUniquenessScope === 'board'
          ? 'All sections'
          : '—')
        : names(configuration.academicMediumStageIds, options.stages),
    class:
      configuration.classMode === 'all'
        ? allClasses
        : names(configuration.standardIds, options.standards),
    status,
  };
}

const academicColumns = (includeLevel: boolean): IColumn[] => [
  { id: 'board', label: 'Board', minWidth: 120, filterType: 'string' },
  { id: 'medium', label: 'Medium', minWidth: 130, filterType: 'string' },
  ...(includeLevel
    ? [{ id: 'schoolLevel', label: 'School level', minWidth: 150, filterType: 'string' as const }]
    : []),
  {
    id: 'class',
    label: 'Class',
    minWidth: 150,
    maxWidth: 220,
    filterType: 'string',
    render: (value: string) => (
      <TableOverflowText variant="body2" sx={{ maxWidth: 220 }}>
        {value}
      </TableOverflowText>
    ),
  },
];

function NumberingRulesScreen({
  kind,
  embedded = false,
  showWorkspaceBar = true,
  createActionRef,
}: ScreenProps & { kind: 'gr' | 'roll' }) {
  const isGr = kind === 'gr';
  const { embedded: guideEmbedded } = useStudentSetupEmbedding();
  const { permissions } = useSelector((state: RootState) => state.auth);
  const canConfigure = hasGrantedPermission(permissions, studentPermissions.onboarding.configure);
  const canDelete = hasGrantedPermission(permissions, studentPermissions.onboarding.delete);
  const router = useRouter();
  const filters = useOnboardingAcademicStructure({ includeCampuses: false });
  const academicOptions = useMemo(
    () => buildOnboardingAcademicStructureOptions(filters.allBoards),
    [filters.allBoards]
  );
  const {
    settings,
    scope,
    isInherited,
    saveGrNumberConfiguration,
    saveRollNumberConfiguration,
    deleteGrNumberRule,
    deletableGrNumberRuleIds,
    grNumberRuleDeleteBlockReasons,
    deleteRollNumberRule,
    deletableRollNumberRuleIds,
    rollNumberRuleDeleteBlockReasons,
  } = useOnboardingSettings();
  const deleteNumberingRule = isGr ? deleteGrNumberRule : deleteRollNumberRule;
  const deletableRuleIds = isGr ? deletableGrNumberRuleIds : deletableRollNumberRuleIds;
  const deleteBlockReasons = isGr ? grNumberRuleDeleteBlockReasons : rollNumberRuleDeleteBlockReasons;
  const showDelete = canDelete && !isInherited && Boolean(deleteNumberingRule);
  const ruleNoun = isGr ? 'GR series' : 'roll number rule';
  const configurations = isGr
    ? settings.grNumber.configurations
    : settings.rollNumber.configurations;
  const save = (configuration: Configuration) =>
    isGr
      ? saveGrNumberConfiguration({
          ...(configuration as GrNumberConfiguration),
          manualEntryAllowed: true,
        })
      : saveRollNumberConfiguration(configuration as RollNumberConfiguration);
  const [editorOpen, setEditorOpen] = useState(false);
  const drawerExit = useStudentDrawerExit();
  const [editingRule, setEditingRule] = useState<Configuration | null>(null);
  const editingPublished = editingRule !== null && getNumberingRuleStatus(editingRule) === 'published';
  const schoolLevels = isGr ? 'gseb' : 'none';
  const { currentData: grPreviews, isFetching: grPreviewFetching } =
    useGetStudentGrNumberPreviewsQuery(scope.academicYearId ?? '', {
      skip: !isGr || !editorOpen || !editingPublished || !canConfigure || !scope.academicYearId,
      refetchOnMountOrArgChange: true,
    });
  const [pendingPublish, setPendingPublish] = useState<PendingPublication | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const publicationRequest = useRef(false);
  const submitIntent = useRef<'draft' | 'publish'>('draft');
  const [pendingDelete, setPendingDelete] = useState<Configuration | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteRequest = useRef(false);
  const publishWarning = useRef<string | number | undefined>(undefined);
  const dismissPublishWarning = useCallback(() => {
    if (publishWarning.current === undefined) return;
    shikshaMitraToast.dismiss(publishWarning.current);
    publishWarning.current = undefined;
  }, []);
  useEffect(() => dismissPublishWarning, [scope.key, dismissPublishWarning]);
  const formRef = useRef<HTMLFormElement>(null);
  const focusedSubmit = useRef(0);
  const initialValues = (): Configuration => ({
    ...(isGr ? defaultGrNumberConfiguration : defaultRollNumberConfiguration),
    ...createEmptySingleAcademicApplicability(),
    stageMode: 'all',
    id: '',
    ...(isGr ? { name: '', requireManualApproval: false } : {}),
    startingNumber: 1,
    effectiveFrom: '',
    isActive: false,
    status: 'draft',
    version: 1,
  });
  const formik = useFormik<Configuration>({
    initialValues: initialValues(),
    validationSchema: isGr
      ? Yup.lazy((values: GrNumberConfiguration) =>
          !values.grUniquenessScope && editingRule ? legacyGrSchema : scopedGrSchema
        )
      : rollSchema,
    onSubmit: async (values, helpers) => {
      if (!canConfigure) return;
      const hasGrScope = isGr && Boolean((values as GrNumberConfiguration).grUniquenessScope);
      const applicability = hasGrScope
        ? values
        : normalizeSingleAcademicApplicability(values, filters.allBoards, schoolLevels);
      const preservedPath =
        !hasGrScope &&
        editingRule &&
        isEqual(
          academicPath(applicability),
          academicPath(normalizeSingleAcademicApplicability(editingRule, filters.allBoards, schoolLevels))
        )
          ? editingRule
          : undefined;
      const common = {
        ...values,
        ...academicPath(preservedPath ?? applicability),
        campusMode: (hasGrScope ? values.campusMode : editingRule?.campusMode) ?? ('all' as const),
        campusIds: (hasGrScope ? values.campusIds : editingRule?.campusIds) ?? [],
        divisionMode: (hasGrScope ? values.divisionMode : preservedPath?.divisionMode) ?? ('all' as const),
        divisionIds: (hasGrScope ? values.divisionIds : preservedPath?.divisionIds) ?? [],
        includeFutureStructures:
          (hasGrScope ? values.includeFutureStructures : preservedPath?.includeFutureStructures) ?? false,
        status: 'draft' as const,
        isActive: false,
      };
      const configuration: Configuration = isGr
        ? {
            ...(common as GrNumberConfiguration),
            name: (values as GrNumberConfiguration).name.trim(),
            maximumNumber: grSchema.cast(values).maximumNumber ?? null,
          }
        : {
            ...(common as RollNumberConfiguration),
            classId: common.standardIds.length === 1 ? common.standardIds[0] : '*',
            className: academicOptions.standards
              .filter((item) => common.standardIds.includes(item.id))
              .map((item) => item.name)
              .join(', '),
            arrangeBy:
              (values as RollNumberConfiguration).orderingRules?.[0]?.field ??
              (values as RollNumberConfiguration).arrangeBy,
            arrangeType:
              (values as RollNumberConfiguration).orderingRules?.[0]?.direction ??
              (values as RollNumberConfiguration).arrangeType,
            orderingRules: [
              {
                field:
                  (values as RollNumberConfiguration).orderingRules?.[0]?.field ??
                  (values as RollNumberConfiguration).arrangeBy,
                direction:
                  (values as RollNumberConfiguration).orderingRules?.[0]?.direction ??
                  (values as RollNumberConfiguration).arrangeType,
              },
            ],
          };
      if (submitIntent.current === 'publish') {
        dismissPublishWarning();
        setPendingPublish({
          configuration,
          action: editingPublished ? 'update' : 'publish',
          fromEditor: true,
        });
        return;
      }
      try {
        await save(configuration);
        shikshaMitraToast.success({ message: 'Draft saved.' });
        drawerExit.closeAfterExit(() => {
          helpers.resetForm();
          setEditorOpen(false);
        });
      } catch (saveError) {
        const fallback = 'Could not save the draft. Try again.';
        shikshaMitraToast.error({
          message: (isGr ? getNumberingPublishBlockMessage(saveError, true) : undefined) ??
            (saveError instanceof Error ? fallback : getOnboardingErrorMessage(saveError, fallback)),
        });
      }
    },
  });
  const busy = formik.isSubmitting || Boolean(publishingId) || deleting;
  useStudentSetupFormState({
    dirty: editorOpen,
    busy,
  });
  const navigationGuard = useUnsavedNavigation(editorOpen && formik.dirty, {
    guardContextChanges: true,
    renderConfirmation: renderUnsavedConfirmation,
    push: router.push,
    blockNavigation: busy,
  });
  const openNew = () => {
    if (!canConfigure) return;
    dismissPublishWarning();
    setEditingRule(null);
    focusedSubmit.current = 0;
    formik.resetForm({ values: { ...initialValues(), id: `${kind}-${uuidv4()}` } });
    drawerExit.reopen();
    setEditorOpen(true);
  };
  useEffect(() => {
    if (!createActionRef) return undefined;
    createActionRef.current = openNew;
    return () => {
      createActionRef.current = null;
    };
  });
  useEffect(() => {
    if (!formik.submitCount || focusedSubmit.current === formik.submitCount)
      return;
    if (isGr && (formik.isSubmitting || formik.isValidating)) return;
    if (!isGr && formik.isValid)
      return;
    focusedSubmit.current = formik.submitCount;
    if (formik.isValid) return;
    if (isGr && submitIntent.current === 'publish') {
      const fieldErrors = formik.errors as Record<string, string | undefined>;
      const message = grValidationOrder.map((field) => fieldErrors[field]).find(Boolean);
      if (message) shikshaMitraToast.error({ message });
    }
    formRef.current
      ?.querySelector<HTMLElement>('.Mui-error input, .Mui-error [role="combobox"], [aria-invalid="true"] input')
      ?.focus();
  }, [formik.errors, formik.isSubmitting, formik.isValid, formik.isValidating, formik.submitCount, isGr]);
  const openExisting = (configuration: Configuration) => {
    if (!canConfigure) return;
    dismissPublishWarning();
    setEditingRule(configuration);
    focusedSubmit.current = 0;
    const grRule = isGr ? (configuration as GrNumberConfiguration) : undefined;
    const isUnscopedGrDraft =
      grRule &&
      getNumberingRuleStatus(grRule) === 'draft' &&
      !grRule.boardIds.length &&
      !grRule.academicMediumIds.length &&
      !grRule.academicMediumStageIds.length &&
      !grRule.standardIds.length &&
      !grRule.divisionIds.length &&
      !grRule.campusIds?.length;
    const normalized = grRule?.grUniquenessScope
      ? configuration
      : isUnscopedGrDraft
        ? { ...configuration, grUniquenessScope: 'board' as const }
        : normalizeSingleAcademicApplicability(configuration, filters.allBoards, schoolLevels);
    formik.resetForm({
      values: createNumberingDraftVersion({ ...configuration, ...normalized }, `${kind}-${uuidv4()}`),
    });
    drawerExit.reopen();
    setEditorOpen(true);
  };
  const close = () => {
    navigationGuard.requestNavigation(() => {
      dismissPublishWarning();
      drawerExit.closeAfterExit(() => {
        setEditorOpen(false);
        formik.resetForm();
      });
    });
  };
  const publish = async () => {
    if (!canConfigure || !pendingPublish || publicationRequest.current) return;
    const { configuration, action, fromEditor, draftSaved } = pendingPublish;
    publicationRequest.current = true;
    dismissPublishWarning();
    setPublishingId(configuration.id);
    let savingDraft = !draftSaved && (fromEditor || isInherited);
    try {
      // Every new version must exist as a draft before the server can publish it.
      if (savingDraft) {
        await save({ ...configuration, status: 'draft', isActive: false });
        savingDraft = false;
        setPendingPublish({ ...pendingPublish, draftSaved: true });
      }
      await save({ ...configuration, status: 'published', isActive: true });
      setPendingPublish(null);
      if (fromEditor) drawerExit.closeAfterExit(() => setEditorOpen(false));
      shikshaMitraToast.success({
        message: `${isGr ? 'GR number series' : 'Roll number rule'} ${action === 'update' ? 'updated' : 'published'}.`,
      });
    } catch (publishError) {
      const blockMessage = getNumberingPublishBlockMessage(publishError, isGr);
      if (blockMessage) {
        setPendingPublish(null);
        publishWarning.current = shikshaMitraToast.warning({
          message: blockMessage,
          alertProps: (toastId) => ({
            action: (
              <Stack direction="row" spacing={0.5} alignItems="center">
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  sx={{ whiteSpace: 'nowrap' }}
                  onClick={() => {
                    if (publishWarning.current !== toastId) return;
                    if (fromEditor) {
                      dismissPublishWarning();
                      formRef.current?.focus();
                    } else {
                      openExisting(configuration);
                    }
                  }}
                >
                  Edit draft
                </Button>
                <IconButton
                  size="small"
                  color="inherit"
                  aria-label="Dismiss notification"
                  onClick={dismissPublishWarning}
                >
                  <Iconify icon="mdi:close" width={16} />
                </IconButton>
              </Stack>
            ),
          }),
        });
        return;
      }
      const fallback = savingDraft
        ? 'Could not save the draft. Try again.'
        : `Could not ${action}. Try again.`;
      shikshaMitraToast.error({
        message:
          publishError instanceof Error
            ? fallback
            : getOnboardingErrorMessage(publishError, fallback),
      });
    } finally {
      publicationRequest.current = false;
      setPublishingId(null);
    }
  };
  const rowName = (configuration: Configuration) =>
    'name' in configuration ? configuration.name : configuration.className;
  const deleteRule = async () => {
    if (
      !showDelete || !deleteNumberingRule || !pendingDelete || deleteRequest.current ||
      !deletableRuleIds?.includes(pendingDelete.id)
    ) return;
    deleteRequest.current = true;
    setDeleting(true);
    try {
      await deleteNumberingRule(pendingDelete.id);
      setPendingDelete(null);
      shikshaMitraToast.success({ message: isGr ? 'GR number series deleted.' : 'Roll number rule deleted.' });
    } catch (error) {
      const problem = parseApiProblemDetail(error);
      const code = problem.errorCode?.replaceAll(':', '.');
      const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
      const inUse = code === 'Students.Onboarding.IdentifierSeriesInUse';
      const stale = status === 404 || status === 409 || code === 'Students.Onboarding.ConcurrencyConflict';
      const fallback = `Could not delete the ${ruleNoun}. Try again.`;
      let message = getOnboardingErrorMessage(error, fallback);
      if (stale) message = `This ${ruleNoun} has changed. Review the refreshed settings before trying again.`;
      if (inUse) {
        message = isGr
          ? 'This GR series is linked to a student or another version.'
          : 'This roll number rule may have been used or has a dependent version.';
      }
      shikshaMitraToast.error({ message });
      if (inUse || stale) setPendingDelete(null);
    } finally {
      deleteRequest.current = false;
      setDeleting(false);
    }
  };
  const columns: IColumn[] = [
    ...(isGr
      ? [
          {
            id: 'name',
            label: 'Series name',
            minWidth: 200,
            filterType: 'string' as const,
            sticky: true,
            stickyPosition: 'left' as const,
          },
        ]
      : []),
    ...academicColumns(isGr),
    {
      id: 'status',
      label: 'Status',
      minWidth: 110,
      filterType: 'enum',
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      enumOptions: ['draft', 'published', 'superseded'].map((value) => ({
        value,
        label: value[0].toUpperCase() + value.slice(1),
      })),
      render: (value: string) => (
        <Label color={value === 'published' ? 'success' : 'default'}>
          {value[0].toUpperCase() + value.slice(1)}
        </Label>
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      minWidth: showDelete ? 112 : 90,
      align: 'left',
      isFilter: false,
      isSort: false,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      excludeFromExport: true,
      render: (_: unknown, row: IData) => {
        const configuration = configurations.find((item) => item.id === row.id);
        if (!configuration) return null;
        const status = getNumberingRuleStatus(configuration);
        const name = rowName(configuration);
        const actions: AdaptiveThreeDotsAction[] = [];
        if (canConfigure && status !== 'superseded') {
          actions.push({
            id: 'edit',
            label: 'Edit',
            ariaLabel: `Edit ${name}`,
            icon: GlobalIcons.edit,
            disabled: busy,
            onClick: () => openExisting(configuration),
          });
        }
        if (canConfigure && status === 'draft') {
          actions.push({
            id: 'publish',
            label: 'Publish',
            ariaLabel: `Publish ${name}`,
            icon: 'mdi:publish',
            disabled: busy,
            loading: publishingId === configuration.id,
            onClick: () => setPendingPublish({ configuration, action: 'publish' }),
          });
        }
        if (showDelete) {
          const eligible = deletableRuleIds?.includes(configuration.id);
          const reason = deleteBlockReasons?.[configuration.id];
          const inUseTooltip = isGr
            ? 'Students are linked to this series.'
            : 'This rule may have been used to assign roll numbers.';
          actions.push({
            id: 'delete',
            label: 'Delete',
            ariaLabel: `Delete ${name}`,
            icon: GlobalIcons.delete,
            color: 'error.main',
            disabled: busy || !eligible,
            tooltip: reason === 'InUse'
              ? inUseTooltip
              : reason === 'DependentVersion'
                ? `Another version depends on this ${ruleNoun}.`
                : !eligible ? 'Delete availability could not be confirmed.' : undefined,
            onClick: () => {
              dismissPublishWarning();
              setPendingDelete(configuration);
            },
          });
        }
        return (
          <AdaptiveThreeDotsActions
            actions={actions}
            directActionLimit={3}
            sx={{ justifyContent: 'flex-start' }}
          />
        );
      },
    },
  ];
  const title = isGr ? 'GR Number Settings' : 'Roll Number Settings';
  const ruleTitle = isGr ? 'GR Number Series' : 'Roll Number Rule';
  const drawerTitle = editingRule ? `Edit ${ruleTitle}` : isGr ? `Add ${ruleTitle}` : ruleTitle;
  const drawerAction = editingPublished ? 'Update' : 'Publish';
  const confirmationAction = pendingPublish?.action === 'update' ? 'Update' : 'Publish';
  const submitEditor = (intent: 'draft' | 'publish') => {
    if (busy || pendingPublish) return;
    submitIntent.current = intent;
    formik.handleSubmit();
  };
  const touched = formik.touched as Record<string, boolean | undefined>;
  const errors = formik.errors as Record<string, string | undefined>;
  const toastValidation = isGr && formik.submitCount > 0 && submitIntent.current === 'publish';
  const gr = formik.values as GrNumberConfiguration;
  const roll = formik.values as RollNumberConfiguration;
  const formatContext = { academicYearName: scope.academicYearName, schoolCode: scope.schoolCode };
  const legacyGr = isGr && Boolean(editingRule && !gr.grUniquenessScope);
  const latestPreview =
    editingPublished && !formik.dirty && !grPreviewFetching
      ? grPreviews?.find((preview) => preview.ruleId === editingRule.id && preview.isEffective)
      : undefined;
  let nextNumber;
  const nextNumberLabel = legacyGr ? 'Next GR number preview' : 'Next available GR number';
  if (latestPreview?.limitReached) {
    nextNumber = { label: nextNumberLabel, value: 'Series limit reached' };
  } else if (latestPreview?.nextPreview) {
    nextNumber = { label: nextNumberLabel, value: latestPreview.nextPreview };
  }
  const validGrFormat = !errors.startingNumber && !errors.padding && !errors.prefix && !errors.suffix;
  const grRange = !errors.startingNumber && !errors.maximumNumber
    ? gr.maximumNumber
      ? `${gr.startingNumber} to ${gr.maximumNumber}`
      : `From ${gr.startingNumber} · no maximum`
    : undefined;
  const academicPathFields = (
    <SingleAcademicPathFields
      value={formik.values}
      boards={filters.allBoards}
      schoolLevels={schoolLevels}
      showDivisions={false}
      showCampuses={false}
      compactHelp
      showErrors={formik.submitCount > 0}
      hideValidationText={toastValidation}
      onChange={(value) => formik.setValues({ ...formik.values, ...value }, false)}
    />
  );
  return (
    <Stack spacing={1.25} sx={{ minWidth: 0, minHeight: 0, height: 1, flex: 1 }}>
      {(!embedded || guideEmbedded) && (
        <CustomBreadcrumbs
          heading={title}
          description="Create draft rules, then publish them for Onboarding. Existing numbers are preserved when rules change."
          links={[
            { name: 'Student', href: studentPaths.dashboard },
            { name: 'Onboarding', href: studentPaths.onboarding.setup },
            { name: 'Settings', href: studentPaths.onboarding.settings },
            { name: title },
          ]}
          action={
            <Button
              variant="contained"
              disabled={!canConfigure}
              onClick={openNew}
              startIcon={<Iconify icon="mdi:plus" />}
            >
              {isGr ? 'Add series' : 'Roll number rule'}
            </Button>
          }
        />
      )}
      {embedded && !guideEmbedded && showWorkspaceBar && (
        <Button
          variant="contained"
          disabled={!canConfigure}
          sx={{ alignSelf: 'flex-end' }}
          onClick={openNew}
          startIcon={<Iconify icon="mdi:plus" />}
        >
          {isGr ? 'Add series' : 'Roll number rule'}
        </Button>
      )}
      <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden', display: 'flex' }}>
        <CustomizableTable
          tableId={`student-onboarding-${isGr ? 'gr' : 'roll'}-number-settings`}
          tableTitle={isGr ? 'GR number series' : 'Roll number rules'}
          columns={columns}
          data={configurations.map((item) => ({
            ...item,
            ...academicTableValues(item, filters.allBoards),
          }))}
          isFilter
          searchFieldProps={{ placeholder: 'Search...' }}
          wrapperProps={{ sx: { height: 1, flex: 1, minHeight: 0 } }}
          tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
          noDataText={<>No rules yet. Add a draft rule to get started.</>}
        />
      </Box>
      <SettingsDrawer
        open={editorOpen && canConfigure && !drawerExit.closing}
        onExited={drawerExit.onExited}
        title={drawerTitle}
        description={editingPublished
          ? 'Updating publishes a new version for future assignments.'
          : 'Save a draft for later or publish this rule for future assignments.'}
        descriptionDisplay="tooltip"
        icon={isGr ? 'mdi:identifier' : 'mdi:format-list-numbered'}
        onClose={close}
        onSubmit={() => submitEditor('publish')}
        submitLabel={drawerAction}
        submitIcon={editingPublished ? GlobalIcons.submit : 'mdi:publish'}
        submitDisabled={!canConfigure}
        busy={formik.isSubmitting || Boolean(publishingId)}
        secondaryAction={!editingPublished && (
          <Button
            type="button"
            size="small"
            variant="outlined"
            startIcon={<Iconify icon={GlobalIcons.submit} width={18} />}
            disabled={!canConfigure || busy}
            onClick={() => submitEditor('draft')}
          >
            Draft
          </Button>
        )}
      >
        <Stack
          component="form"
          noValidate
          ref={formRef}
          tabIndex={-1}
          onSubmit={(event) => {
            event.preventDefault();
            submitEditor(editingPublished ? 'publish' : 'draft');
          }}
          spacing={2}
        >
          <SettingsSectionCard
            icon="mdi:target-account"
            title="Academic Path"
            description={
              isGr
                ? 'Choose the board and where GR numbers must be unique.'
                : 'Choose board, medium and classes. Each division has its own sequence starting at 1.'
            }
            descriptionDisplay="tooltip"
          >
            {isGr && (
              <TextField
                fullWidth
                size="small"
                required
                name="name"
                label="Series name"
                value={gr.name}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={Boolean(touched.name && errors.name)}
                helperText={touched.name && errors.name}
                slotProps={toastValidation ? { formHelperText: { sx: visuallyHiddenValidationText } } : undefined}
              />
            )}
            {isGr && !legacyGr && !gr.boardIds.length && (
              <Typography variant="body2" color="text.secondary">
                Select a board to finish setting up the GR series.
              </Typography>
            )}
            {isGr ? (
              <GrNumberScopeFields
                value={gr}
                options={academicOptions}
                legacyPath={legacyGr ? academicPathFields : undefined}
                boardError={formik.submitCount > 0 ? errors.boardIds : undefined}
                scopeError={formik.submitCount > 0 ? errors.grUniquenessScope : undefined}
                sectionError={formik.submitCount > 0 ? errors.academicMediumStageIds : undefined}
                hideValidationText={toastValidation}
                onChange={(value) => formik.setValues({ ...gr, ...value }, true)}
              />
            ) : (
              <>
                <Stack spacing={0.25}>
                  <Typography variant="body2" color="text.secondary">
                    Choose a board, a medium and one or more classes before publishing.
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    This rule covers only the selected classes.
                  </Typography>
                </Stack>
                {academicPathFields}
              </>
            )}
          </SettingsSectionCard>
          {!isGr && (
            <>
              <SettingsSectionCard
                icon="mdi:account-group-outline"
                title="Student Ordering"
                description=""
                descriptionDisplay="tooltip"
              >
                <RollOrderingFields
                  value={roll}
                  errors={errors}
                  touched={touched}
                  onBlur={(field) => {
                    formik.setFieldTouched(field, true);
                  }}
                  onChange={(values) => formik.setValues({ ...formik.values, ...values }, true)}
                />
              </SettingsSectionCard>
              <SettingsSectionCard
                icon="mdi:cog-outline"
                title="Change Control"
                description=""
                descriptionDisplay="tooltip"
              >
                <FormControlLabel
                  label="Require reason for roll number changes"
                  control={
                    <Switch
                      size="small"
                      name="requireChangeReason"
                      checked={roll.requireChangeReason}
                      onChange={formik.handleChange}
                    />
                  }
                />
                <Stack divider={<Box sx={{ borderTop: 1, borderColor: 'divider' }} />} spacing={1}>
                  <Stack direction="row" justifyContent="space-between" spacing={1}>
                    <Typography variant="body2" color="text.secondary">
                      Sequence
                    </Typography>
                    <Typography variant="body2">Each division starts at 1</Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" spacing={1}>
                    <Typography variant="body2" color="text.secondary">
                      New students
                    </Typography>
                    <Typography variant="body2">Continue after last issued number</Typography>
                  </Stack>
                </Stack>
              </SettingsSectionCard>
            </>
          )}
          {isGr && (
            <SettingsSectionCard
              icon="mdi:form-textbox"
              title="Number Format And Range"
              description="Numbers combine the prefix, padded sequence and suffix."
              descriptionDisplay="tooltip"
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                  gap: 2,
                }}
              >
                {grFormatFields.map((name) => (
                  <TextField
                    key={name}
                    fullWidth
                    size="small"
                    name={name}
                    label={
                      {
                        prefix: 'Prefix',
                        startingNumber: 'Starting number',
                        padding: 'Number padding',
                        suffix: 'Suffix',
                        maximumNumber: 'Maximum number',
                      }[name]
                    }
                    type={['prefix', 'suffix'].includes(name) ? 'text' : 'number'}
                    required={name === 'startingNumber' || name === 'padding'}
                    value={gr[name] ?? ''}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    error={Boolean(touched[name] && errors[name])}
                    helperText={touched[name] && errors[name]}
                    slotProps={toastValidation ? { formHelperText: { sx: visuallyHiddenValidationText } } : undefined}
                  />
                ))}
              </Box>
            </SettingsSectionCard>
          )}
          {isGr && (
            <SettingsSectionCard
              icon="mdi:clipboard-check-outline"
              title="Review Summary"
              description="Review the coverage and number format before publishing."
              descriptionDisplay="tooltip"
            >
              <GrNumberReview
                value={gr}
                options={academicOptions}
                formatExample={
                  validGrFormat
                    ? formatGrNumber({ ...gr, startingNumber: Number(gr.startingNumber) }, 0, formatContext)
                    : undefined
                }
                range={grRange}
                nextNumber={nextNumber}
                legacy={legacyGr}
              />
            </SettingsSectionCard>
          )}
        </Stack>
      </SettingsDrawer>
      {pendingPublish && (
        <ConfirmDialog
          open
          icon="success"
          title={`${confirmationAction} ${ruleTitle}?`}
          onClose={() => {
            if (!publicationRequest.current) setPendingPublish(null);
          }}
          disableCancel={Boolean(publishingId)}
          sx={{ '& .MuiDialogActions-root': { p: 2, borderTop: 1, borderColor: 'divider' } }}
          content={
            <Typography variant="body2">
              <strong>{rowName(pendingPublish.configuration)}</strong> will be available for future
              number assignments. Students keep their existing numbers.
            </Typography>
          }
          action={
            <LoadingButton
              variant="contained"
              loading={Boolean(publishingId)}
              disabled={!canConfigure}
              startIcon={<Iconify icon={confirmationAction === 'Update' ? GlobalIcons.submit : 'mdi:publish'} />}
              onClick={publish}
            >
              {confirmationAction}
            </LoadingButton>
          }
        />
      )}
      {pendingDelete && showDelete && (
        <ConfirmDialog
          open
          icon="error"
          title={`Delete ${ruleTitle}?`}
          disableCancel={deleting}
          onClose={() => {
            if (!deleteRequest.current) setPendingDelete(null);
          }}
          content={<>Delete <strong>{rowName(pendingDelete)}</strong> from Onboarding → Settings?</>}
          action={
            <LoadingButton
              size="small"
              variant="contained"
              color="error"
              loading={deleting}
              disabled={!deletableRuleIds?.includes(pendingDelete.id)}
              startIcon={<Iconify icon={GlobalIcons.delete} />}
              onClick={deleteRule}
            >
              Delete
            </LoadingButton>
          }
        />
      )}
      {navigationGuard.confirmation}
    </Stack>
  );
}

export function GrNumberSettingsScreen(props: ScreenProps) {
  return <NumberingRulesScreen {...props} kind="gr" />;
}
export function RollNumberSettingsScreen(props: ScreenProps) {
  return <NumberingRulesScreen {...props} kind="roll" />;
}
