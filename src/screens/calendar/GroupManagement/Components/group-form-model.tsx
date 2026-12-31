import type { GroupAudienceInput } from 'src/redux/calendar/GroupManagement/groupManagementApi';

import * as Yup from 'yup';
import { omit } from 'lodash';
import { GlobalIcons } from 'src/utils/icons';
import { financeNameSchema } from 'src/utils/finance-name';
import { RuleConjunction } from 'src/enums/rule-conjunction';

import { flattenTree } from './academicTreeUtils';
import { getRuleFieldErrors, isConfiguredFilter } from './AdditionalFilters';

import type { FilterRow } from './AdditionalFilters';
import type { IGroup, TreeNodeData, ISelectedMember, IAcademicSelection } from './type';

export const GROUP_NAME_MAX_LENGTH = 100;

const GROUP_NAME_LENGTH_ERROR = `Group name must be between 3 and ${GROUP_NAME_MAX_LENGTH} characters`;

const GROUP_NAME_REQUIRED_ERROR = 'Group name is required';

export const GROUP_NAME_DUPLICATE_ERROR = 'Group name already exists';

const savedGroupNameSchema = Yup.string().required(GROUP_NAME_REQUIRED_ERROR);

const groupNameSchema = financeNameSchema('Group name')
  .trim()
  .required(GROUP_NAME_REQUIRED_ERROR)
  .min(3, GROUP_NAME_LENGTH_ERROR)
  .max(GROUP_NAME_MAX_LENGTH, GROUP_NAME_LENGTH_ERROR);

export const getGroupValidationSchema = (savedName?: string) =>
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

export interface GroupFormProps {
  initialValues?: Partial<IGroup> | null;
  isEdit?: boolean;
  onClose: () => void;
}

export const STEP_VALIDATION_FIELDS = [
  ['name', 'description'],
  ['ruleBased', 'nameBased', 'selection'],
] as const;

export const AUDIENCE_TABS = [
  { value: 'student', label: 'Students', icon: GlobalIcons.admissionStudent },
  { value: 'employee', label: 'Employees', icon: GlobalIcons.assigned },
] as const;

export const drawerPadding = { xs: 2, sm: 3 };

export const extractUniqueIds = (rules: IRuleBasedForm['academicRules']): string[] => {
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

export interface IGroupFormValues extends Omit<IGroup, 'ruleBased' | 'nameBased'> {
  excludedStudentIds: string[];
  excludedEmployeeIds: string[];
  ruleBased: IRuleBasedForm;
  nameBased: INameBasedForm;
  selection: string; // Dummy field for global selection error
}

function toRuleInputs(filters: FilterRow[]) {
  return filters
    .filter(isConfiguredFilter)
    .map(({ field, operator, value, conjunction }, index) => ({
      field,
      operator,
      value: value.trim(),
      ...(index > 0 && conjunction === RuleConjunction.Or && { conjunction }),
    }));
}

export function getRuleErrors(filters: FilterRow[]) {
  const errors = filters.map(getRuleFieldErrors);
  return errors.some(Boolean) ? errors.map((error) => error ?? {}) : undefined;
}

export function getSelectionInput(selection: IRuleBasedForm): GroupAudienceInput['ruleBased'] {
  return {
    divisionIds: extractUniqueIds(selection.academicRules),
    roleIds: selection.roles,
    studentFilters: toRuleInputs(selection.studentFilters),
    employeeFilters: toRuleInputs(selection.employeeFilters),
  };
}

export function getAudienceInput(values: IGroupFormValues): GroupAudienceInput {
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

export function getAcademicSelection(tree: TreeNodeData[]): IAcademicSelection {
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

export function countRoleAndAttributeFilters(values: IRuleBasedForm) {
  return (
    (values.roles?.length || 0) +
    (values.studentFilters?.filter(isConfiguredFilter).length || 0) +
    (values.employeeFilters?.filter(isConfiguredFilter).length || 0)
  );
}

export function getEditableGroupValues(values: IGroupFormValues) {
  return {
    name: values.name,
    description: values.description,
    excludedStudentIds: values.excludedStudentIds,
    excludedEmployeeIds: values.excludedEmployeeIds,
    ruleBased: omit(values.ruleBased, 'academicTree'),
    nameBased: omit(values.nameBased, 'academicTree'),
  };
}
