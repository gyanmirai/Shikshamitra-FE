import type { Medium } from 'src/types/school';
import type {
  ReportCardTemplateGroup,
  ReportCardTemplateSubject,
} from 'src/redux/academicAPI/ExaminationApi/examSetting/reportCardTemplateApi';

import * as Yup from 'yup';
import { uuidv4 } from 'src/utils/uuidv4';

export const MAX_GROUPS = 12;
export const MAX_SUBJECTS_PER_GROUP = 8;

export type DraftGroup = ReportCardTemplateGroup & { key: string };
export type DraftValues = { groups: DraftGroup[] };

export const toDraftValues = (groups: ReportCardTemplateGroup[]): DraftValues => ({
  groups: groups.map((group) => ({ ...group, key: uuidv4() })),
});

export const newGroup = (): DraftGroup => ({ key: uuidv4(), label: '', subjectIds: [] });

export const toDraftPayload = ({ groups }: DraftValues): ReportCardTemplateGroup[] =>
  groups.map(({ label, subjectIds }) => ({ label: label.trim(), subjectIds }));

export function getClassOptions(medium: Partial<Medium>) {
  const classes = (medium.educationMediumStages ?? []).flatMap((stage) =>
    (stage.standards ?? []).map((standard) => ({
      value: standard.id,
      label: standard.name,
      context: [stage.name, standard.shift?.shiftName].filter(Boolean).join(' · '),
    }))
  );
  const labelCounts = new Map<string, number>();
  classes.forEach(({ label }) => labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1));

  return classes.map(({ value, label, context }) => ({
    value,
    label: (labelCounts.get(label) ?? 0) > 1 && context ? `${label} (${context})` : label,
  }));
}

const normalizedLabel = (label: string) => label.trim().toLowerCase();

export type GroupStatus = 'draft' | 'pending' | 'published';

export function getGroupStatuses(
  groups: ReportCardTemplateGroup[],
  publishedGroups: ReportCardTemplateGroup[]
): GroupStatus[] {
  const draftLabels = new Set(groups.map(({ label }) => normalizedLabel(label)));
  const publishedByLabel = new Map(
    publishedGroups.map((group) => [normalizedLabel(group.label), group])
  );
  const groupsWithRemovedNames = publishedGroups.filter(
    ({ label }) => !draftLabels.has(normalizedLabel(label))
  );

  return groups.map(({ label, subjectIds }) => {
    const published = publishedByLabel.get(normalizedLabel(label));
    if (published) {
      const matchesPublished =
        label === published.label &&
        subjectIds.length === published.subjectIds.length &&
        subjectIds.every((id, index) => id === published.subjectIds[index]);
      return matchesPublished ? 'published' : 'pending';
    }

    const renamed = groupsWithRemovedNames.some(
      (group) =>
        subjectIds.length === group.subjectIds.length &&
        subjectIds.every((id) => group.subjectIds.includes(id))
    );
    return renamed ? 'pending' : 'draft';
  });
}

export function draftSchema(subjects: ReportCardTemplateSubject[]) {
  const available = new Set(subjects.map(({ id }) => id));
  const groupSchema = Yup.object({
    key: Yup.string().required(),
    label: Yup.string()
      .trim()
      .required('Enter a group name.')
      .max(80, 'Use 80 characters or fewer.'),
    subjectIds: Yup.array(Yup.string().required())
      .required('Select at least two subjects.')
      .min(2, 'Select at least two subjects.')
      .max(MAX_SUBJECTS_PER_GROUP, 'Select up to eight subjects.')
      .test(
        'class-subjects',
        'Remove subjects that are no longer available for this class.',
        (ids) => ids.every((id) => available.has(id))
      ),
  });

  return Yup.object({
    groups: Yup.array(groupSchema)
      .required()
      .max(MAX_GROUPS, 'Add up to 12 groups.')
      .test('unique-groups', (groups, context) => {
        const labels = new Set<string>();
        const assigned = new Set<string>();
        const groupedIds = new Set(groups.flatMap(({ subjectIds }) => subjectIds ?? []));
        const standaloneLabels = new Set(
          subjects.filter(({ id }) => !groupedIds.has(id)).map(({ name }) => normalizedLabel(name))
        );
        const errors: Yup.ValidationError[] = [];

        groups.forEach((group, index) => {
          const label = normalizedLabel(group.label ?? '');
          const subjectIds = group.subjectIds ?? [];
          const hasDuplicateSubject =
            new Set(subjectIds).size !== subjectIds.length ||
            subjectIds.some((id) => assigned.has(id));
          if (hasDuplicateSubject) {
            errors.push(
              context.createError({
                path: `${context.path}[${index}].subjectIds`,
                message: 'Use each subject in only one place.',
              })
            );
          }
          subjectIds.forEach((id) => assigned.add(id));

          if (label && (labels.has(label) || standaloneLabels.has(label))) {
            errors.push(
              context.createError({
                path: `${context.path}[${index}].label`,
                message: labels.has(label)
                  ? 'Use a different name for each group.'
                  : 'This name is used by a subject outside the groups.',
              })
            );
          }
          labels.add(label);
        });

        return errors.length ? new Yup.ValidationError(errors) : true;
      }),
  });
}
