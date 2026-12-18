import type { RootState } from 'src/redux/store';
import type { FormikErrors } from 'formik';
import type { GroupAudienceInput, GroupAudiencePreview, GroupAudienceRosterMember } from 'src/redux/calendar/GroupManagement/groupManagementApi';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { omit, isEqual } from 'lodash';
import { useSelector } from 'react-redux';
import { alpha } from '@mui/material/styles';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Editor } from 'src/components/editor';
import { Iconify } from 'src/components/iconify';
import CloseIcon from '@mui/icons-material/Close';
import { useTabs } from 'src/hooks/use-tabs';
import { useBoolean } from 'src/hooks/use-boolean';
import { Scrollbar } from 'src/components/scrollbar';
import { sanitizeHtml } from 'src/utils/sanitize-html';
import { shikshaMitraToast } from 'src/components/toast';
import { useGetRolesQuery } from 'src/redux/role/roleApi';
import { EmptyContent } from 'src/components/empty-content';
import { useGetBoardsQuery } from 'src/redux/board/boardApi';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { financeNameSchema, sanitizeFinanceName } from 'src/utils/finance-name';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { CustomTabs } from 'src/components/custom-tabs';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { FormSectionCard } from 'src/components/form-section-card';
import React, { useId, useRef, useMemo, useState, useEffect, useLayoutEffect } from 'react';
import {
  useGetGroupByIdQuery,
  useCreateGroupMutation,
  useUpdateGroupMutation,
  useValidateGroupDetailsMutation,
  usePreviewGroupSelectionMutation,
  usePreviewGroupStudentIdsMutation,
} from 'src/redux/calendar/GroupManagement/groupManagementApi';
import {
  Box,
  Tab,
  Grid,
  Stack,
  Alert,
  Drawer,
  Button,
  Tooltip,
  Skeleton,
  Checkbox,
  TextField,
  IconButton,
  Typography,
  FormControlLabel,
} from '@mui/material';

import { AcademicScopeSummary } from './AcademicScopeSummary';
import AcademicFilterDrawer from './AcademicFilterDrawer';
import { transformApiToTree } from './TransformApiToTree';
import { getGroupInitialValues } from './getGroupInitialValues';
import { GroupMatchingMembersTable } from './GroupAudienceTable';
import { GroupAudienceRulesReview } from './GroupAudienceRulesReview';
import AdditionalFilters, {
  useGroupRuleFields,
  getRuleFieldErrors,
  isConfiguredFilter,
  isIncompleteFilter,
} from './AdditionalFilters';
import { flattenTree, pruneTreeBySelectedIds } from './academicTreeUtils';

import type { FilterRow } from './AdditionalFilters';
import type { IGroup, TreeNodeData, ISelectedMember, IAcademicSelection } from './type';
// import HorizontalTreeView from './HorizonatalTreeView'; // legacy tree view not used in new flow
import type { AcademicFilterDrawerProps } from './AcademicFilterDrawer';

const GROUP_NAME_MAX_LENGTH = 100;
const GROUP_NAME_LENGTH_ERROR = `Group name must be between 3 and ${GROUP_NAME_MAX_LENGTH} characters`;
const GROUP_NAME_REQUIRED_ERROR = 'Group name is required';
const GROUP_NAME_DUPLICATE_ERROR = 'Group name already exists';
const savedGroupNameSchema = Yup.string().required(GROUP_NAME_REQUIRED_ERROR);
const groupNameSchema = financeNameSchema('Group name')
  .trim()
  .required(GROUP_NAME_REQUIRED_ERROR)
  .min(3, GROUP_NAME_LENGTH_ERROR)
  .max(GROUP_NAME_MAX_LENGTH, GROUP_NAME_LENGTH_ERROR);

const getGroupValidationSchema = (savedName?: string) =>
  Yup.object().shape({
    // Keep existing names editable without forcing a rename for other group changes.
    name: Yup.lazy((value) =>
      savedName && value === savedName ? savedGroupNameSchema : groupNameSchema
    ),
    description: Yup.string().nullable(),
    ruleBased: Yup.object().shape({
      academicRules: Yup.mixed().nullable(),
      roles: Yup.array(),
      studentFilters: Yup.array(),
      employeeFilters: Yup.array(),
    }),
    nameBased: Yup.object().shape({
      selectedMembers: Yup.array(),
    }),
  });

interface GroupFormProps {
  initialValues?: Partial<IGroup> | null;
  isEdit?: boolean;
  onClose: () => void;
}

const STEP_VALIDATION_FIELDS = [
  ['name', 'description'],
  ['ruleBased', 'nameBased', 'selection'],
] as const;

const AUDIENCE_TABS = [
  { value: 'student', label: 'Students', icon: GlobalIcons.admissionStudent },
  { value: 'employee', label: 'Employees', icon: GlobalIcons.assigned },
] as const;

const drawerPadding = { xs: 2, sm: 3 };

const extractUniqueIds = (rules: IRuleBasedForm['academicRules']): string[] => {
  if (!rules) return [];
  if (Array.isArray(rules)) {
    return Array.from(new Set(rules.flatMap((rule) => rule.divisions || [])));
  }
  return rules.divisions || [];
};

interface IRuleBasedForm {
  academicRules: IAcademicSelection | IAcademicSelection[] | null;
  academicTree: TreeNodeData[];
  roles: string[];
  studentFilters: FilterRow[];
  employeeFilters: FilterRow[];
}

interface INameBasedForm extends IRuleBasedForm {
  selectedMembers: ISelectedMember[];
}

interface IGroupFormValues extends Omit<IGroup, 'ruleBased' | 'nameBased'> {
  excludedStudentIds: string[];
  excludedEmployeeIds: string[];
  ruleBased: IRuleBasedForm;
  nameBased: INameBasedForm;
  selection: string; // Dummy field for global selection error
}

function toRuleInputs(filters: FilterRow[]) {
  return filters.filter(isConfiguredFilter).map(({ field, operator, value }) => ({
    field,
    operator,
    value: value.trim(),
  }));
}

function hasIncompleteRules({ studentFilters, employeeFilters }: IRuleBasedForm) {
  return [...studentFilters, ...employeeFilters].some(isIncompleteFilter);
}

function getRuleErrors(filters: FilterRow[]) {
  const errors = filters.map(getRuleFieldErrors);
  return errors.some(Boolean) ? errors.map((error) => error ?? {}) : undefined;
}

function getSelectionInput(selection: IRuleBasedForm): GroupAudienceInput['ruleBased'] {
  return {
    divisionIds: extractUniqueIds(selection.academicRules),
    roleIds: selection.roles,
    studentFilters: toRuleInputs(selection.studentFilters),
    employeeFilters: toRuleInputs(selection.employeeFilters),
  };
}

function getAudienceInput(values: IGroupFormValues): GroupAudienceInput {
  return {
    excludedStudentIds: values.excludedStudentIds,
    excludedEmployeeIds: values.excludedEmployeeIds,
    ruleBased: getSelectionInput(values.ruleBased),
    nameBased: {
      ...getSelectionInput(values.nameBased),
      selectedMembers: values.nameBased.selectedMembers.map(({ memberType, memberId, userId }) => ({
        memberType,
        memberId,
        userId: userId ?? null,
      })),
    },
  };
}

function getAcademicSelection(tree: TreeNodeData[]): IAcademicSelection {
  const nodes = flattenTree(tree);
  const idsFor = (type: string) => nodes.filter((node) => node.type === type).map(({ id }) => id);
  return {
    boards: idsFor('boards'),
    mediums: idsFor('mediums'),
    stages: idsFor('organizations'),
    classes: idsFor('standards'),
    divisions: idsFor('divisions'),
  };
}

function countRoleAndAttributeFilters(values: IRuleBasedForm) {
  return (
    (values.roles?.length || 0) +
    (values.studentFilters?.filter(isConfiguredFilter).length || 0) +
    (values.employeeFilters?.filter(isConfiguredFilter).length || 0)
  );
}

function getEditableGroupValues(values: IGroupFormValues) {
  return {
    name: values.name,
    description: values.description,
    excludedStudentIds: values.excludedStudentIds,
    excludedEmployeeIds: values.excludedEmployeeIds,
    ruleBased: omit(values.ruleBased, 'academicTree'),
    nameBased: omit(values.nameBased, 'academicTree'),
  };
}

const GroupForm: React.FC<GroupFormProps> = ({ initialValues, isEdit, onClose }) => {
  const titleId = useId();
  const descriptionId = useId();
  const audienceTabsId = useId();
  const { value: audienceTab, onChange: changeAudienceTab, setValue: setAudienceTab } = useTabs(
    AUDIENCE_TABS[0].value
  );
  const academicDrawer = useBoolean(false);
  const [activeStep, setActiveStep] = useState(0);
  const stepContentRef = useRef<HTMLDivElement>(null);
  const ruleFields = useGroupRuleFields(activeStep === 0);
  const [duplicateName, setDuplicateName] = useState<string>();
  const [stepError, setStepError] = useState<{ step: number; message: string }>();
  const [audiencePreview, setAudiencePreview] = useState<GroupAudiencePreview>();

  useEffect(() => {
    stepContentRef.current?.scrollIntoView?.({ block: 'start' });
  }, [activeStep]);

  const [validateGroupDetails, { isLoading: isValidatingDetails }] = useValidateGroupDetailsMutation();
  const [previewGroupSelection, { isLoading: isPreviewing }] = usePreviewGroupSelectionMutation();
  const [previewStudentIds, { isLoading: isSelectingStudents }] = usePreviewGroupStudentIdsMutation();
  const [createGroup, { isLoading: isCreatingGroup }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreateGroupMutation,
    popupConfig: { error: false },
  });

  const { data: roleData, isLoading: isRoleDataLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetRolesQuery,
    options: { skip: activeStep === 0 },
  });
  const {
    data: groupData,
    isLoading: isGroupDataLoading,
    isError: isGroupDataError,
    refetch: refetchGroup,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetGroupByIdQuery,
    params: {
      id: initialValues?.id,
    },
    options: {
      skip: !initialValues?.id,
    },
    popupConfig: { error: false },
  });
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const [updateGroup, { isLoading: isUpdatingGroup }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateGroupMutation,
    popupConfig: { error: false },
  });

  const initialData = useMemo(() => getGroupInitialValues(groupData), [groupData]);
  const savedName = isEdit ? initialData.name : undefined;
  const validationSchema = useMemo(() => getGroupValidationSchema(savedName), [savedName]);
  const groupDetails = ({ name, description }: IGroupFormValues) => ({
    name: name === savedName ? name : name.trim(),
    description,
  });

  const handleDuplicateName = (detail: string, name: string) => {
    if (detail !== `A group with name '${name}' already exists.`) return false;
    setDuplicateName(name.trim());
    setActiveStep(0);
    return true;
  };

  const formik = useFormik<IGroupFormValues>({
    initialValues: {
      ...initialData,
      selection: '',
    } as unknown as IGroupFormValues,
    enableReinitialize: true,
    validationSchema,
    validate: (values) => {
      const errors: FormikErrors<IGroupFormValues> = {};
      if (duplicateName === values.name.trim()) errors.name = GROUP_NAME_DUPLICATE_ERROR;
      const studentFilters = getRuleErrors(values.ruleBased.studentFilters);
      const employeeFilters = getRuleErrors(values.ruleBased.employeeFilters);
      if (studentFilters || employeeFilters) {
        errors.ruleBased = { studentFilters, employeeFilters };
        errors.selection = 'Complete or remove unfinished audience rules.';
      } else if (
        extractUniqueIds(values.ruleBased.academicRules).length === 0 &&
        countRoleAndAttributeFilters(values.ruleBased) === 0 &&
        !values.nameBased.selectedMembers.some(({ memberType, memberId }) =>
          !(memberType === 0 ? values.excludedStudentIds : values.excludedEmployeeIds).includes(memberId)
        )
      ) {
        errors.selection = 'At least one selection is required. Choose an academic filter, role, or audience rule, or include an extra member.';
      }
      return errors;
    },
    onSubmit: async (values) => {
      const payload = { ...groupDetails(values), ...getAudienceInput(values) };

      try {
        if (!currentYear?.id) {
          shikshaMitraToast.error({
            message: 'Please select an academic year before saving group',
          });
          return;
        }

        if (isEdit) {
          await updateGroup({
            groupId: initialValues?.id,
            academicYearId: currentYear?.id,
            body: payload,
          }).unwrap();
          shikshaMitraToast.success({ message: 'Group updated successfully' });
        } else {
          await createGroup({ academicYearId: currentYear?.id, body: payload }).unwrap();
          shikshaMitraToast.success({ message: 'Group created successfully' });
        }
        onClose();
      } catch (error) {
        const { detail } = parseApiProblemDetail(error);
        if (handleDuplicateName(detail, payload.name)) return;
        shikshaMitraToast.error({
          message: detail || (isEdit ? 'Failed to update group' : 'Failed to create group'),
        });
      }
    },
  });

  const touchedRules = formik.touched.ruleBased;
  const ruleErrors = formik.errors.ruleBased;
  const invalidRuleTab = ruleErrors?.studentFilters
    ? 'student'
    : ruleErrors?.employeeFilters
      ? 'employee'
      : undefined;
  useLayoutEffect(() => {
    // Reveal the invalid rule before the stepper focuses its field.
    if (activeStep !== 1 || !invalidRuleTab) return;
    const touchedFilters = invalidRuleTab === 'student'
      ? touchedRules?.studentFilters
      : touchedRules?.employeeFilters;
    if (Array.isArray(touchedFilters)) setAudienceTab(invalidRuleTab);
  }, [activeStep, invalidRuleTab, setAudienceTab, touchedRules]);

  const isLoadingGroup = Boolean(isEdit && isGroupDataLoading);
  const isSavingGroup = formik.isSubmitting || isCreatingGroup || isUpdatingGroup;
  const isAdvancing = isValidatingDetails || isPreviewing || isSelectingStudents;
  const isBusy = isLoadingGroup || isAdvancing || isSavingGroup;
  const hasUnsavedChanges =
    formik.dirty &&
    !isEqual(getEditableGroupValues(formik.values), getEditableGroupValues(formik.initialValues));
  const { requestNavigation, confirmation } = useUnsavedNavigation(hasUnsavedChanges, {
    blockNavigation: isBusy,
    guardContextChanges: true,
  });
  const requestClose = () => requestNavigation(onClose);

  const { data: boardsData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetBoardsQuery,
    options: { skip: activeStep === 0 },
  });

  const allBoards = useMemo(() => {
    if (!boardsData?.items) return [];
    return boardsData.items.filter((board: any) => board.academicYearId === currentYear?.id);
  }, [boardsData, currentYear?.id]);

  const fullAcademicTree = useMemo(() => transformApiToTree(allBoards), [allBoards]);
  const { academicRules: ruleAcademicRules, academicTree: ruleAcademicTree } =
    formik.values.ruleBased;
  const academicDrawerSelection = useMemo(
    () => getAcademicSelection(ruleAcademicTree),
    [ruleAcademicTree]
  );
  const { setFieldValue } = formik;

  useEffect(() => {
    if (!isEdit || fullAcademicTree.length === 0) return;

    const selectedIds = new Set(extractUniqueIds(ruleAcademicRules));
    if (selectedIds.size > 0 && !ruleAcademicTree?.length) {
      const pruned = pruneTreeBySelectedIds(fullAcademicTree, selectedIds);
      setFieldValue('ruleBased.academicTree', pruned);
    }
  }, [fullAcademicTree, isEdit, ruleAcademicRules, ruleAcademicTree, setFieldValue]);

  const gotoBack = () => {
    setActiveStep((prev: number) => prev - 1);
  };

  const nameError =
    duplicateName === formik.values.name.trim()
      ? GROUP_NAME_DUPLICATE_ERROR
      : formik.touched.name && formik.errors.name;

  const renderGeneralInformation = () => (
    <FormSectionCard
      title="General Information"
      icon={GlobalIcons.notebook}
      descriptionTooltip="Give the group a unique name so it is easy to find when choosing an audience."
      titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
    >
      <ShakingTextField error={Boolean(nameError)}>
        <TextField
          fullWidth
          required
          label="Group name"
          name="name"
          data-testid="calendar-group-name-input"
          value={formik.values.name}
          onChange={(event) => {
            const name = sanitizeFinanceName(event.target.value);
            if (duplicateName && name.trim() !== duplicateName) setDuplicateName(undefined);
            formik.setFieldValue('name', name);
          }}
          onBlur={formik.handleBlur}
          error={Boolean(nameError)}
          helperText={nameError || undefined}
          size="small"
          inputProps={{ maxLength: GROUP_NAME_MAX_LENGTH }}
        />
      </ShakingTextField>
      <Stack spacing={0.75} sx={{ minWidth: 0 }}>
        <Typography id={descriptionId} variant="body2" color="text.secondary">
          Description
        </Typography>
        <Editor
          value={formik.values.description}
          onChange={(value) => formik.setFieldValue('description', value)}
          placeholder="Write a description..."
          editorProps={{
            attributes: {
              'aria-labelledby': descriptionId,
              role: 'textbox',
              'aria-multiline': 'true',
            },
          }}
          data-testid="calendar-group-description-editor"
          sx={{ minHeight: 120 }}
        />
      </Stack>
    </FormSectionCard>
  );

  const applyAcademicDivisions = (divisionIds: string[]) => {
    const academicTree = pruneTreeBySelectedIds(fullAcademicTree, new Set(divisionIds));
    formik.setValues((values) => ({
      ...values,
      ruleBased: {
        ...values.ruleBased,
        academicRules: { ...getAcademicSelection(academicTree), divisions: divisionIds },
        academicTree,
      },
    }));
  };

  const handleAcademicApply: AcademicFilterDrawerProps['onApply'] = (_ids, breakdown) => {
    applyAcademicDivisions(breakdown?.divisions ?? []);
  };

  const handleRemoveAcademicRule = (divisionIds: string[]) => {
    const removed = new Set(divisionIds);
    applyAcademicDivisions(
      extractUniqueIds(formik.values.ruleBased.academicRules).filter((id) => !removed.has(id))
    );
  };

  const ruleCount =
    extractUniqueIds(formik.values.ruleBased.academicRules).length +
    countRoleAndAttributeFilters(formik.values.ruleBased);

  const renderRoleSelector = () => {
    const selectedRoles = formik.values.ruleBased.roles || [];
    return (
      <FormSectionCard
        title="Roles"
        icon={GlobalIcons.family}
        descriptionTooltip="Include active employees with the selected roles."
        action={<Label variant="soft">{selectedRoles.length} selected</Label>}
      >
        {isRoleDataLoading ? (
          <Typography role="status" variant="body2" color="text.secondary">
            Loading roles…
          </Typography>
        ) : (
          <Scrollbar sx={{ maxHeight: 220 }}>
            <Box
              role="group"
              aria-label="Roles"
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 172px), 1fr))',
                gap: 0.5,
              }}
            >
              {roleData?.items?.length > 0 ? (
                roleData.items.map((role: any) => (
                  <FormControlLabel
                    key={role.id}
                    control={
                      <Checkbox
                        size="small"
                        checked={selectedRoles.includes(role.id)}
                        onChange={(e) => {
                          const current = new Set(selectedRoles);
                          if (e.target.checked) current.add(role.id);
                          else current.delete(role.id);
                          formik.setFieldValue('ruleBased.roles', Array.from(current));
                        }}
                      />
                    }
                    label={
                      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                        {role.name}
                      </Typography>
                    }
                    sx={{
                      width: '100%',
                      m: 0,
                      px: 1,
                      borderRadius: 1,
                      '&:hover': { bgcolor: (theme) => alpha(theme.palette.primary.main, 0.04) },
                    }}
                  />
                ))
              ) : (
                <EmptyContent title="No roles found" sx={{ py: 2 }} />
              )}
            </Box>
          </Scrollbar>
        )}
      </FormSectionCard>
    );
  };

  const renderAcademicSelector = () => {
    const divisionIds = extractUniqueIds(formik.values.ruleBased.academicRules);
    return (
      <FormSectionCard
        aria-label="Academic Filters"
        title="Academic Filters"
        icon={GlobalIcons.admissionInterest}
        descriptionTooltip="Use the academic hierarchy to include students from selected divisions."
        sx={{ minWidth: 0 }}
        action={
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.applyFilter} aria-hidden />}
            onClick={academicDrawer.onTrue}
          >
            Choose academic filters
          </Button>
        }
      >
        {divisionIds.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            No academic filters selected.
          </Typography>
        ) : (
          <Scrollbar sx={{ maxHeight: 220 }}>
            <AcademicScopeSummary
              tree={fullAcademicTree}
              divisionIds={divisionIds}
              onRemove={handleRemoveAcademicRule}
            />
          </Scrollbar>
        )}
      </FormSectionCard>
    );
  };

  const changeMembership = (id: string, memberType: 0 | 1, included: boolean) => {
    const field = memberType === 0 ? 'excludedStudentIds' : 'excludedEmployeeIds';
    formik.setValues((values) => ({
      ...values,
      [field]: included ? values[field].filter((excludedId) => excludedId !== id) : [...values[field], id],
    }));
  };

  const selectStudents = async (included: boolean) => {
    if (!currentYear?.id || isBusy) return;
    const ruleBased = getSelectionInput(formik.values.ruleBased);
    try {
      const matchingIds = ruleBased.divisionIds.length || ruleBased.studentFilters.length
        ? await previewStudentIds({ academicYearId: currentYear.id, ruleBased }).unwrap()
        : [];
      formik.setValues((values) => {
        if (!isEqual(getSelectionInput(values.ruleBased), ruleBased)) return values;
        const studentIds = new Set([
          ...matchingIds,
          ...values.nameBased.selectedMembers.filter(({ memberType }) => memberType === 0).map(({ memberId }) => memberId),
        ]);
        return {
          ...values,
          excludedStudentIds: included
            ? values.excludedStudentIds.filter((id) => !studentIds.has(id))
            : [...new Set([...values.excludedStudentIds, ...studentIds])],
        };
      });
    } catch {
      shikshaMitraToast.error({ message: 'Could not update the matching students. Try again.' });
    }
  };

  const addExtraMembers = (members: GroupAudienceRosterMember[]) => {
    const addedIds = [new Set<string>(), new Set<string>()];
    const selected = members.map((member): ISelectedMember => {
      const { id, memberType, displayName, identifier, grNumber, rollNumber, standardName, divisionName, designation } = member;
      addedIds[memberType].add(id);
      return {
        memberType, memberId: id, displayName,
        identifier: grNumber ?? identifier ?? undefined,
        rollNumber: rollNumber ?? undefined,
        standardName: standardName ?? undefined,
        divisionName: divisionName ?? undefined,
        designation: designation ?? undefined,
      };
    });
    formik.setValues((values) => ({
      ...values,
      excludedStudentIds: values.excludedStudentIds.filter((id) => !addedIds[0].has(id)),
      excludedEmployeeIds: values.excludedEmployeeIds.filter((id) => !addedIds[1].has(id)),
      nameBased: {
        ...values.nameBased,
        selectedMembers: [
          ...selected,
          ...values.nameBased.selectedMembers.filter(({ memberType, memberId }) => !addedIds[memberType]?.has(memberId)),
        ],
      },
    }));
  };

  const removeMember = (id: string, memberType: 0 | 1, isDirect: boolean) => {
    if (!isDirect) {
      changeMembership(id, memberType, false);
      return;
    }

    const field = memberType === 0 ? 'excludedStudentIds' : 'excludedEmployeeIds';
    formik.setValues((values) => {
      const rules = getSelectionInput(values.ruleBased);
      const mayMatchRules = memberType === 0
        ? rules.divisionIds.length || rules.studentFilters.length
        : rules.roleIds.length || rules.employeeFilters.length;
      return {
        ...values,
        [field]: mayMatchRules ? [...new Set([...values[field], id])] : values[field].filter((item) => item !== id),
        nameBased: {
          ...values.nameBased,
          selectedMembers: values.nameBased.selectedMembers.filter((item) => item.memberType !== memberType || item.memberId !== id),
        },
      };
    });
  };

  const renderFilters = () => {
    const rules = getSelectionInput(formik.values.ruleBased);
    const unfinished = hasIncompleteRules(formik.values.ruleBased);

    return (
      <Stack spacing={2}>
        {formik.touched.selection && formik.errors.selection && (
          <Alert severity="warning">{formik.errors.selection}</Alert>
        )}
        <CustomTabs
          value={audienceTab}
          onChange={changeAudienceTab}
          aria-label="Audience criteria"
          guardUnsavedChanges={false}
          sx={{ borderRadius: 1.5 }}
        >
          {AUDIENCE_TABS.map(({ value, label, icon }) => (
            <Tab
              key={value}
              value={value}
              label={label}
              icon={<Iconify icon={icon} width={20} aria-hidden />}
              iconPosition="start"
              id={`${audienceTabsId}-${value}-tab`}
              aria-controls={`${audienceTabsId}-${value}-panel`}
            />
          ))}
        </CustomTabs>
        {AUDIENCE_TABS.map(({ value }) => (
          <Box
            key={value}
            role="tabpanel"
            id={`${audienceTabsId}-${value}-panel`}
            aria-labelledby={`${audienceTabsId}-${value}-tab`}
            hidden={audienceTab !== value}
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
              gap: 2,
              '&[hidden]': { display: 'none' },
            }}
          >
            {value === 'student' ? renderAcademicSelector() : renderRoleSelector()}
            <AdditionalFilters
              group={value}
              basePath="ruleBased"
              values={formik.values.ruleBased}
              setFieldValue={formik.setFieldValue}
              ruleFields={ruleFields}
              academicYearId={currentYear?.id ?? ''}
              showErrors={Boolean(formik.touched.selection)}
            />
          </Box>
        ))}
        {currentYear?.id && (
          <GroupMatchingMembersTable
            key={JSON.stringify([currentYear.id, rules, unfinished])}
            academicYearId={currentYear.id}
            ruleBased={rules}
            hasRules={ruleCount > 0}
            hasIncompleteRules={unfinished}
            excludedStudentIds={formik.values.excludedStudentIds}
            excludedEmployeeIds={formik.values.excludedEmployeeIds}
            directMembers={formik.values.nameBased.selectedMembers}
            isSelectingStudents={Boolean(isSelectingStudents)}
            onChangeMembership={changeMembership}
            onSelectStudents={selectStudents}
            onAddMembers={addExtraMembers}
            onRemoveMember={removeMember}
          />
        )}
      </Stack>
    );
  };

  const renderPreview = () => {
    const ruleBased = getSelectionInput(formik.values.ruleBased);
    const hasDirectMembers = Boolean(audiencePreview?.directMemberCount);
    const roleNames = new Map<string, string>(
      [
        ...(groupData?.ruleBased?.roles ?? []),
        ...(roleData?.items ?? []),
      ].map(({ id, name }) => [id, name])
    );

    return (
      <Stack spacing={1.5}>
        <FormSectionCard
          title="Final Preview"
          icon={GlobalIcons.admissionDetails}
          descriptionTooltip="Review the group name and description before submitting."
        >
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
            }}
          >
            <Box>
              <Typography variant="caption" color="text.secondary">
                Group name
              </Typography>
              <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
                {groupDetails(formik.values).name}
              </Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">
                Description
              </Typography>
              {formik.values.description ? (
                <Typography
                  component="div"
                  variant="body2"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(formik.values.description) }}
                  sx={{ overflowWrap: 'anywhere', '& p': { m: 0 }, '& img': { maxWidth: '100%' } }}
                />
              ) : (
                <Typography variant="body2" color="text.secondary">—</Typography>
              )}
            </Box>
          </Box>
        </FormSectionCard>

        {audiencePreview && (
          <FormSectionCard
            title="Audience"
            icon={GlobalIcons.family}
            descriptionTooltip={
              hasDirectMembers
                ? 'Counts include rule matches and extra members, counted once per person.'
                : 'Counts reflect the members who match the audience rules.'
            }
          >
            <Grid container spacing={1} aria-label="Audience counts">
              {[
                {
                  label: 'Total members',
                  value: audiencePreview.memberCount,
                  icon: GlobalIcons.family,
                  primary: true,
                },
                {
                  label: 'Students',
                  value: audiencePreview.studentCount,
                  icon: GlobalIcons.admissionStudent,
                },
                {
                  label: 'Employees',
                  value: audiencePreview.employeeCount,
                  icon: GlobalIcons.assigned,
                },
                {
                  label: 'Direct members',
                  value: audiencePreview.directMemberCount,
                  icon: GlobalIcons.studentProfile,
                },
              ].map(({ label, value, icon, primary }) => (
                <Grid key={label} size={{ xs: 6, sm: 3 }}>
                  <Stack
                    role="group"
                    aria-label={label}
                    direction="row"
                    alignItems="center"
                    spacing={1}
                    sx={{
                      height: '100%',
                      px: 1.5,
                      py: 1,
                      borderRadius: 1,
                      border: 1,
                      borderColor: 'divider',
                      bgcolor: primary
                        ? (theme) => alpha(theme.palette.primary.main, 0.08)
                        : 'background.neutral',
                    }}
                  >
                    <Iconify
                      icon={icon}
                      width={22}
                      aria-hidden
                      sx={{ flexShrink: 0, color: primary ? 'primary.main' : 'text.secondary' }}
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="h5">{value}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {label}
                      </Typography>
                    </Box>
                  </Stack>
                </Grid>
              ))}
            </Grid>
            {audiencePreview.memberCount === 0 && (
              <Alert severity="info">
                No one matches the current rules. This group can gain members when records change.
              </Alert>
            )}
          </FormSectionCard>
        )}
        <GroupAudienceRulesReview
          selection={ruleBased}
          academicTree={fullAcademicTree}
          roleNames={roleNames}
          ruleFields={ruleFields}
          exclusions={formik.values.excludedStudentIds.length + formik.values.excludedEmployeeIds.length}
        />
      </Stack>
    );
  };

  const steps = [
    { label: 'Group Details', content: renderGeneralInformation() },
    { label: 'Audience Builder', content: renderFilters() },
    { label: 'Preview & Submit', content: activeStep === 2 ? renderPreview() : null },
  ];

  const currentStep = steps[activeStep];
  const stepErrors = [
    Boolean(nameError),
    Boolean(formik.touched.selection && formik.errors.selection),
    false,
  ];

  const handleStepperNext = async (
    isLastStep: boolean,
    _value: any,
    _stepperFormik: any,
    setIsLoading: (val: boolean) => void
  ) => {
    if (!currentYear?.id || isSelectingStudents) return;
    setStepError(undefined);
    setIsLoading(true);
    try {
      if (isLastStep) {
        await formik.submitForm();
        return;
      }

      if (activeStep === 0) {
        await validateGroupDetails({
          academicYearId: currentYear.id,
          groupId: isEdit ? initialValues?.id : undefined,
          body: groupDetails(formik.values),
        }).unwrap();
      } else {
        const preview = await previewGroupSelection({
          academicYearId: currentYear.id,
          body: getAudienceInput(formik.values),
        }).unwrap();
        setAudiencePreview(preview);
      }
      setActiveStep(activeStep + 1);
    } catch (error) {
      const { detail } = parseApiProblemDetail(error);
      if (activeStep === 0 && handleDuplicateName(detail, groupDetails(formik.values).name)) return;
      setStepError({ step: activeStep, message: detail });
    } finally {
      setIsLoading(false);
    }
  };

  const title = isEdit ? 'Update Group' : 'Add Group';
  const closeLabel = `Close ${title}`;

  return (
    <>
      <Drawer
        open
        anchor="right"
        onClose={requestClose}
        slotProps={{
          paper: {
            'aria-labelledby': titleId,
            sx: {
              width: { xs: '100%', sm: 'min(1120px, 88vw)' },
              maxWidth: '100%',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              bgcolor: 'background.neutral',
            },
          },
        }}
      >
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          sx={{
            px: drawerPadding,
            py: 1,
            flexShrink: 0,
            bgcolor: 'background.paper',
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Typography id={titleId} variant="h6" component="h2">
            {title}
          </Typography>
          <InfoTooltipIcon
            compact
            label={`${title} information`}
            title="Define who belongs to this group for use when choosing an audience."
            disabled={Boolean(isBusy)}
          />
          <Box sx={{ flexGrow: 1 }} />
          <Tooltip title={closeLabel}>
            <span>
              <IconButton
                aria-label={closeLabel}
                onClick={requestClose}
                size="small"
                disabled={Boolean(isBusy)}
              >
                <Iconify icon={GlobalIcons.cancel} width={20} />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        {isLoadingGroup ? (
          <Stack role="status" aria-label="Loading group" spacing={2} sx={{ p: drawerPadding }}>
            <Skeleton variant="rounded" height={38} />
            <Skeleton variant="rounded" height={120} />
          </Stack>
        ) : isEdit && isGroupDataError ? (
          <Alert
            severity="error"
            sx={{ m: drawerPadding }}
            action={
              <Button size="small" color="inherit" startIcon={<Iconify icon={GlobalIcons.refresh} />} onClick={() => refetchGroup()}>
                Retry
              </Button>
            }
          >
            Could not load the group details.
          </Alert>
        ) : !currentYear?.id ? (
          <Alert severity="warning" sx={{ m: drawerPadding }}>
            Select an academic year before managing a group.
          </Alert>
        ) : (
          <CustomStepperWithFormik
            activeStep={activeStep}
            initialValues={formik.initialValues}
            formikInstance={formik}
            steps={steps.map((step) => step.label)}
            validationSchema={validationSchema}
            stepValidationFields={STEP_VALIDATION_FIELDS[activeStep]}
            handleNext={handleStepperNext}
            handleBack={gotoBack}
            onCancel={requestClose}
            groupFooterActions
            backButtonProps={
              activeStep === 0
                ? { color: 'inherit', startIcon: <Iconify icon={GlobalIcons.cancel} /> }
                : { color: 'inherit' }
            }
            showSaveButton={false}
            viewMode="horizontal"
            errors={stepErrors}
            nextButtonLabel="Next"
            isStepClickable={(index) => index <= activeStep}
            onStepClick={(index) => setActiveStep(index)}
            saveAndNextButtonProps={{
              color: 'inherit',
              loading: Boolean(isAdvancing || isSavingGroup),
              startIcon: <Iconify icon={activeStep === steps.length - 1 ? GlobalIcons.submit : GlobalIcons.arrowRight} />,
              endIcon: null,
            }}
            renderItem={() => (
              <Box ref={stepContentRef} sx={{ px: drawerPadding, pb: 2, width: '100%', minWidth: 0 }}>
                {stepError?.step === activeStep && (
                  <Alert severity="error" sx={{ mb: 2 }}>{stepError.message}</Alert>
                )}
                {currentStep.content}
              </Box>
            )}
          />
        )}
      </Drawer>

      {confirmation}

      <AcademicFilterDrawer
        open={academicDrawer.value}
        onClose={academicDrawer.onFalse}
        onApply={handleAcademicApply}
        initialSelectedNodes={formik.values.ruleBased.academicTree}
        academicRules={academicDrawerSelection}
        fullAcademicTree={fullAcademicTree}
      />
    </>
  );
};

export default GroupForm;
