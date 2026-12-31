import type { FormikErrors } from 'formik';
import type { Board } from 'src/types/school';
import type { RootState } from 'src/redux/store';
import type {
  GroupAudiencePreview,
  GroupAudienceRosterMember,
} from 'src/redux/calendar/GroupManagement/groupManagementApi';

import { isEqual } from 'lodash';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { alpha } from '@mui/material/styles';
import { Label } from 'src/components/label';
import { useTabs } from 'src/hooks/use-tabs';
import { GlobalIcons } from 'src/utils/icons';
import { Editor } from 'src/components/editor';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { Scrollbar } from 'src/components/scrollbar';
import { CustomTabs } from 'src/components/custom-tabs';
import { shikshaMitraToast } from 'src/components/toast';
import { useGetRolesQuery } from 'src/redux/role/roleApi';
import { EmptyContent } from 'src/components/empty-content';
import { useGetBoardsQuery } from 'src/redux/board/boardApi';
import { sanitizeFinanceName } from 'src/utils/finance-name';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import React, { useId, useRef, useMemo, useState, useEffect, useLayoutEffect } from 'react';
import {
  Box,
  Tab,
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
import {
  useGetGroupByIdQuery,
  useCreateGroupMutation,
  useUpdateGroupMutation,
  useValidateGroupDetailsMutation,
  usePreviewGroupSelectionMutation,
} from 'src/redux/calendar/GroupManagement/groupManagementApi';

import { GroupPreview } from './GroupPreview';
import AcademicFilterDrawer from './AcademicFilterDrawer';
import { transformApiToTree } from './TransformApiToTree';
import { pruneTreeBySelectedIds } from './academicTreeUtils';
import { AcademicScopeSummary } from './AcademicScopeSummary';
import { getGroupInitialValues } from './getGroupInitialValues';
import { GroupMatchingMembersTable } from './GroupAudienceTable';
import AdditionalFilters, { useGroupRuleFields, isIncompleteFilter } from './AdditionalFilters';
import {
  AUDIENCE_TABS,
  drawerPadding,
  getRuleErrors,
  extractUniqueIds,
  getAudienceInput,
  getSelectionInput,
  type GroupFormProps,
  getAcademicSelection,
  GROUP_NAME_MAX_LENGTH,
  type IGroupFormValues,
  STEP_VALIDATION_FIELDS,
  getEditableGroupValues,
  getGroupValidationSchema,
  GROUP_NAME_DUPLICATE_ERROR,
  countRoleAndAttributeFilters,
} from './group-form-model';

import type { ISelectedMember } from './type';
import type { AcademicFilterDrawerProps } from './AcademicFilterDrawer';

const GroupForm: React.FC<GroupFormProps> = ({ initialValues, isEdit, onClose }) => {
  const titleId = useId();
  const descriptionId = useId();
  const audienceTabsId = useId();
  const {
    value: audienceTab,
    onChange: changeAudienceTab,
    setValue: setAudienceTab,
  } = useTabs(AUDIENCE_TABS[0].value);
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

  const [validateGroupDetails, { isLoading: isValidatingDetails }] =
    useValidateGroupDetailsMutation();
  const [previewGroupSelection, { isLoading: isPreviewing }] = usePreviewGroupSelectionMutation();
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
        !values.nameBased.selectedMembers.some(
          ({ memberType, memberId }) =>
            !(memberType === 0 ? values.excludedStudentIds : values.excludedEmployeeIds).includes(
              memberId
            )
        )
      ) {
        errors.selection =
          'At least one selection is required. Choose an academic filter, role, or audience rule, or include an extra member.';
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
    const touchedFilters =
      invalidRuleTab === 'student' ? touchedRules?.studentFilters : touchedRules?.employeeFilters;
    if (Array.isArray(touchedFilters)) setAudienceTab(invalidRuleTab);
  }, [activeStep, invalidRuleTab, setAudienceTab, touchedRules]);

  const isLoadingGroup = Boolean(isEdit && isGroupDataLoading);
  const isSavingGroup = formik.isSubmitting || isCreatingGroup || isUpdatingGroup;
  const isAdvancing = isValidatingDetails || isPreviewing;
  const isBusy = isLoadingGroup || isAdvancing || isSavingGroup;
  const hasUnsavedChanges =
    formik.dirty &&
    !isEqual(getEditableGroupValues(formik.values), getEditableGroupValues(formik.initialValues));
  const { requestNavigation, confirmation } = useUnsavedNavigation(hasUnsavedChanges, {
    blockNavigation: isBusy,
    guardContextChanges: true,
  });
  const requestClose = () => requestNavigation(onClose);

  const {
    data: boardsData,
    isLoading: isBoardsLoading,
    isError: isBoardsError,
    refetch: refetchBoards,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetBoardsQuery,
    options: { skip: activeStep === 0 },
    popupConfig: { error: false },
  });

  const allBoards = useMemo(() => {
    if (!boardsData?.items) return [];
    return boardsData.items.filter((board: Board) => board.academicYearId === currentYear?.id);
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

  const roleNames = new Map<string, string>(
    [...(groupData?.ruleBased?.roles ?? []), ...(roleData?.items ?? [])].map(({ id, name }) => [
      id,
      name,
    ])
  );
  // Existing groups can retain a selected role even when it is absent from the current role list.
  formik.values.ruleBased.roles.forEach((id) => {
    if (!roleNames.has(id)) roleNames.set(id, id);
  });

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
              {roleNames.size > 0 ? (
                Array.from(roleNames, ([id, name]) => (
                  <FormControlLabel
                    key={id}
                    control={
                      <Checkbox
                        size="small"
                        checked={selectedRoles.includes(id)}
                        onChange={(e) => {
                          const current = new Set(selectedRoles);
                          if (e.target.checked) current.add(id);
                          else current.delete(id);
                          formik.setFieldValue('ruleBased.roles', Array.from(current));
                        }}
                      />
                    }
                    label={
                      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                        {name}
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
      [field]: included
        ? values[field].filter((excludedId) => excludedId !== id)
        : [...values[field], id],
    }));
  };

  const changeMembershipBatch = (ids: string[], memberType: 0 | 1, included: boolean) => {
    const field = memberType === 0 ? 'excludedStudentIds' : 'excludedEmployeeIds';
    const selectedIds = new Set(ids);
    formik.setValues((values) => ({
      ...values,
      [field]: included
        ? values[field].filter((id) => !selectedIds.has(id))
        : [...new Set([...values[field], ...ids])],
    }));
  };

  const addExtraMembers = (members: GroupAudienceRosterMember[]) => {
    const addedIds = [new Set<string>(), new Set<string>()];
    const selected = members.map((member): ISelectedMember => {
      const {
        id,
        memberType,
        displayName,
        identifier,
        grNumber,
        rollNumber,
        standardName,
        divisionName,
        designation,
        roleName,
      } = member;
      addedIds[memberType].add(id);
      return {
        memberType,
        memberId: id,
        displayName,
        identifier: grNumber ?? identifier ?? undefined,
        rollNumber: rollNumber ?? undefined,
        standardName: standardName ?? undefined,
        divisionName: divisionName ?? undefined,
        designation: designation ?? undefined,
        roleName: roleName ?? undefined,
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
          ...values.nameBased.selectedMembers.filter(
            ({ memberType, memberId }) => !addedIds[memberType]?.has(memberId)
          ),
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
      const mayMatchRules =
        memberType === 0
          ? rules.divisionIds.length || rules.studentFilters.length
          : rules.roleIds.length || rules.employeeFilters.length;
      return {
        ...values,
        [field]: mayMatchRules
          ? [...new Set([...values[field], id])]
          : values[field].filter((item) => item !== id),
        nameBased: {
          ...values.nameBased,
          selectedMembers: values.nameBased.selectedMembers.filter(
            (item) => item.memberType !== memberType || item.memberId !== id
          ),
        },
      };
    });
  };

  const renderFilters = () => {
    const rules = getSelectionInput(formik.values.ruleBased);
    const memberType = audienceTab === 'student' ? 0 : 1;
    const tableRules =
      memberType === 0
        ? { ...rules, roleIds: [], employeeFilters: [] }
        : { ...rules, divisionIds: [], studentFilters: [] };
    const tabHasRules =
      memberType === 0
        ? Boolean(rules.divisionIds.length || rules.studentFilters.length)
        : Boolean(rules.roleIds.length || rules.employeeFilters.length);
    const tabHasIncompleteRules =
      memberType === 0
        ? formik.values.ruleBased.studentFilters.some(isIncompleteFilter)
        : formik.values.ruleBased.employeeFilters.some(isIncompleteFilter);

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
          sx={{ borderRadius: 1.5, position: 'sticky', top: 0, zIndex: 20 }}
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
              gridTemplateColumns: 'minmax(0, 1fr)',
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
            key={JSON.stringify([currentYear.id, memberType, tableRules, tabHasIncompleteRules])}
            academicYearId={currentYear.id}
            memberType={memberType}
            ruleBased={tableRules}
            hasRules={tabHasRules}
            hasIncompleteRules={tabHasIncompleteRules}
            excludedStudentIds={formik.values.excludedStudentIds}
            excludedEmployeeIds={formik.values.excludedEmployeeIds}
            directMembers={formik.values.nameBased.selectedMembers}
            onChangeMembership={changeMembership}
            onChangeMembershipBatch={changeMembershipBatch}
            onAddMembers={addExtraMembers}
            onRemoveMember={removeMember}
          />
        )}
      </Stack>
    );
  };

  const renderPreview = () => (
    <GroupPreview
      name={groupDetails(formik.values).name}
      description={formik.values.description}
      audience={audiencePreview}
      selection={getSelectionInput(formik.values.ruleBased)}
      academicTree={fullAcademicTree}
      roleNames={roleNames}
      ruleFields={ruleFields}
      excludedStudentCount={formik.values.excludedStudentIds.length}
      excludedEmployeeCount={formik.values.excludedEmployeeIds.length}
    />
  );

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
    _value: unknown,
    _stepperFormik: unknown,
    setIsLoading: (val: boolean) => void
  ) => {
    if (!currentYear?.id) return;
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
              backgroundImage: 'none',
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
            py: 2,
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
              <Button
                size="small"
                color="inherit"
                startIcon={<Iconify icon={GlobalIcons.refresh} />}
                onClick={() => refetchGroup()}
              >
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
            footerSx={{ px: drawerPadding, py: 1.75, borderTop: 1, borderColor: 'divider', gap: 1 }}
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
              startIcon: (
                <Iconify
                  icon={
                    activeStep === steps.length - 1 ? GlobalIcons.submit : GlobalIcons.arrowRight
                  }
                />
              ),
              endIcon: null,
            }}
            renderItem={() => (
              <Box
                ref={stepContentRef}
                sx={{ px: drawerPadding, py: 2, width: '100%', minWidth: 0 }}
              >
                {stepError?.step === activeStep && (
                  <Alert severity="error" sx={{ mb: 2 }}>
                    {stepError.message}
                  </Alert>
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
        isLoading={Boolean(isBoardsLoading)}
        isError={Boolean(isBoardsError)}
        onRetry={refetchBoards}
      />
    </>
  );
};

export default GroupForm;
