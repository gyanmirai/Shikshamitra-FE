import type { FormikProps } from 'formik';
import type { Medium } from 'src/types/school';
import type { RootState } from 'src/redux/store';

import { getIn, setIn } from 'formik';
import { useSelector } from 'react-redux';
import { varAlpha } from 'src/theme/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { memo, useMemo, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { FormSectionCard, FormSectionHeader } from 'src/components/form-section-card';
import { useGetGradeScalingsQuery } from 'src/redux/academicAPI/ExaminationApi/examSetting/grade-scalling-api';
import {
  Box,
  Chip,
  Alert,
  Stack,
  Paper,
  Table,
  Switch,
  TableBody,
  Typography,
  TableContainer,
  FormControlLabel,
} from '@mui/material';

import { ElectiveScheduleCard } from './ElectiveScheduleCard';
import { ApplyToAllBar, type ApplyToAllValues } from './ApplyToAllBar';
import { ScheduleTableHead, SubjectScheduleRow, isSelectableSetting } from './SubjectScheduleRow';

import type { GradeOption } from './SubjectScheduleRow';
import type { IExamSubject , IExamFormValues } from '../type';

// ---------------------------------------------------------------------------
// SectionHeader
// ---------------------------------------------------------------------------
interface SectionHeaderProps {
  icon: string;
  title: string;
  chips: Array<{ label: string; color: 'primary' | 'warning' | 'default' | 'info' }>;
}

const SectionHeader = ({ icon, title, chips }: SectionHeaderProps) => (
  <FormSectionHeader
    icon={icon}
    title={title}
    titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
    descriptionTooltip="Set the date, start and end times, grading scale, and marks for each subject."
    action={
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        {chips.map((chip) => (
          <Chip key={chip.label} label={chip.label} size="small" color="default" variant="soft" />
        ))}
      </Stack>
    }
  />
);

// ---------------------------------------------------------------------------
// Helper: Check if two exam slots overlap on same date
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// ElectiveGroupCard
// ---------------------------------------------------------------------------
interface ElectiveGroupCardProps {
  formik: FormikProps<IExamFormValues>;
  groupIndex: number;
  gradeScalings: GradeOption[];
  isGradeScalingsLoading: boolean;
  currentYear: RootState['globalState']['currentYear'];
  standardId?: string | null;
}

const ElectiveGroupCard = memo(
  ({
    formik,
    groupIndex,
    gradeScalings,
    isGradeScalingsLoading,
    currentYear,
    standardId,
  }: ElectiveGroupCardProps) => {
    const group = formik.values.subjects[groupIndex];
    const groupName: string = group?.subjectName || group?.electiveGroupName || 'Elective Group';
    const individualSubjects: Partial<IExamSubject>[] = group?.subjects || [];
    const groupSubjectsError: unknown = getIn(formik.errors, [
      'subjects',
      String(groupIndex),
      'subjects',
    ]);
    const showGroupScheduleError =
      typeof groupSubjectsError === 'string' &&
      (formik.submitCount > 0 || Boolean(formik.touched.subjects?.[groupIndex]?.subjects));

    const handleSubjectFieldChange = useCallback(
      (subjectIdx: number, field: string, value: unknown) =>
        formik.setFieldValue(`subjects.${groupIndex}.subjects.${subjectIdx}.${field}`, value),
      [formik, groupIndex]
    );

    const handleSepFieldBlur = useCallback(
      (subjectIdx: number, field: string) => {
        formik.setFieldTouched(
          `subjects.${groupIndex}.subjects.${subjectIdx}.${field}`,
          true,
          true
        );
      },
      [formik, groupIndex]
    );

    const handleApplyToGroup = useCallback(
      async (values: ApplyToAllValues) => {
        if (!Object.keys(values).length) return;
        const updated = formik.values.subjects.map((sub, idx: number) => {
          if (idx !== groupIndex) return sub;
          return {
            ...sub,
            subjects: (sub.subjects || []).map((s) =>
              s.isExamSelectionDisabled ? s : { ...s, ...values }
            ),
          };
        });
        await formik.setValues({ ...formik.values, subjects: updated }, true);

        // Set touched so errors show up immediately
        const path = `subjects.${groupIndex}.subjects`;
        const existing = getIn(formik.touched, path);
        const fields = Object.fromEntries(Object.keys(values).map((key) => [key, true]));
        const nested = (formik.values.subjects[groupIndex].subjects || []).map((_, index) => ({
          ...existing?.[index],
          ...fields,
        }));
        const updatedTouched = setIn(formik.touched, path, nested);
        formik.setTouched(updatedTouched);
      },
      [formik, groupIndex]
    );

    return (
      <ElectiveScheduleCard
        name={groupName}
        subjectCount={
          individualSubjects.filter((subject) => !subject.isExamSelectionDisabled).length
        }
        standardId={standardId}
        divisionIds={formik.values.divisions}
      >
        {/* Per-group apply-to-all bar */}
        <Box
          sx={{
            px: 2,
            py: 1.25,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: (theme) => varAlpha(theme.vars.palette.warning.mainChannel, 0.03),
          }}
        >
          <ApplyToAllBar onApply={handleApplyToGroup} />
          {showGroupScheduleError && (
            <Alert severity="error" variant="outlined" sx={{ mt: 1, py: 0.5 }}>
              {groupSubjectsError}
            </Alert>
          )}
        </Box>

        {/* Schedule table */}
        <TableContainer>
          <Table size="small" sx={{ tableLayout: 'auto' }}>
            <ScheduleTableHead />
            <TableBody>
              {individualSubjects.map((sub, j: number) => {
                if (sub.isExamSelectionDisabled) return null;
                const subSchedule = group.subjects?.[j] || sub;
                const path = ['subjects', String(groupIndex), 'subjects', String(j)];
                const subErrors = getIn(formik.errors, path) ?? {};
                const subTouched = getIn(formik.touched, path) ?? {};
                return (
                  <SubjectScheduleRow
                    key={`sep-${groupIndex}-${j}-${sub.subjectId || j}`}
                    namePrefix={`subjects[${groupIndex}].subjects[${j}]`}
                    values={{
                      subjectColor: sub.subjectColor || sub.color || '#9E9E9E',
                      subjectName: sub.subjectName || sub.name || '',
                      subjectCode: sub.subjectCode || sub.code,
                      examDate: subSchedule.examDate || null,
                      startTime: subSchedule.startTime || null,
                      endTime: subSchedule.endTime || null,
                      gradeScalingId: subSchedule.gradeScalingId ?? null,
                      totalMarks: subSchedule.totalMarks ?? '',
                      passingMarks: subSchedule.passingMarks ?? '',
                      notes: subSchedule.notes ?? '',
                      assignedStudentCount: sub.assignedStudentCount,
                      isExamSelectionDisabled: sub.isExamSelectionDisabled,
                    }}
                    errors={subErrors}
                    touched={subTouched}
                    onFieldChange={(field, value) => handleSubjectFieldChange(j, field, value)}
                    onFieldBlur={(field) => handleSepFieldBlur(j, field)}
                    gradeScalings={gradeScalings}
                    isGradeScalingsLoading={isGradeScalingsLoading}
                    currentYear={currentYear}
                    standardId={standardId}
                    divisionIds={formik.values.divisions}
                    isReadOnly={!!sub.isExamSelectionDisabled}
                  />
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </ElectiveScheduleCard>
    );
  }
);

ElectiveGroupCard.displayName = 'ElectiveGroupCard';

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
const ExamDetails = (props: FormikProps<IExamFormValues>) => {
  const formik = props;
  const { currentYear, currentMedium } = useSelector((state: RootState) => state.globalState);

  const { data: gradeScalings, isLoading: isGradeScalingsLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetGradeScalingsQuery,
    params: { academicMediumId: (currentMedium as Medium)?.id, includeArchived: false },
    options: { skip: !(currentMedium as Medium)?.id },
  });

  const gradeScalingsList: GradeOption[] = useMemo(
    () => (gradeScalings?.data ?? []).filter(isSelectableSetting),
    [gradeScalings?.data]
  );

  const { coreSubjects, electiveGroups } = useMemo(() => {
    const core: Array<{ subject: IExamSubject; index: number }> = [];
    const elective: Array<{ subject: IExamSubject; index: number }> = [];
    formik.values.subjects.forEach((sub, index: number) => {
      if (sub.electiveGroupId) {
        elective.push({ subject: sub, index });
      } else {
        core.push({ subject: sub, index });
      }
    });
    return { coreSubjects: core, electiveGroups: elective };
  }, [formik.values.subjects]);

  const totalElectiveSubjects = useMemo(
    () =>
      electiveGroups.reduce(
        (acc, { subject }) =>
          acc + (subject.subjects ?? []).filter((nested) => !nested.isExamSelectionDisabled).length,
        0
      ),
    [electiveGroups]
  );

  const handleApplyAllCore = useCallback(
    async (values: ApplyToAllValues) => {
      if (!Object.keys(values).length) return;
      const updated = formik.values.subjects.map((sub) =>
        sub.electiveGroupId ? sub : { ...sub, ...values }
      );
      await formik.setValues({ ...formik.values, subjects: updated }, true);

      // Set touched so errors show up immediately
      const updatedTouched = { ...formik.touched };
      const touched = [...(formik.touched.subjects ?? [])];
      const fields = Object.fromEntries(Object.keys(values).map((key) => [key, true]));
      formik.values.subjects.forEach((sub, index) => {
        if (!sub.electiveGroupId) touched[index] = { ...touched[index], ...fields };
      });
      updatedTouched.subjects = touched;
      formik.setTouched(updatedTouched);
    },
    [formik]
  );

  const hasNoSubjects = coreSubjects.length === 0 && electiveGroups.length === 0;

  return (
    <Box sx={{ minWidth: 0 }}>
      <FormSectionCard
        title="Academic Calendar"
        icon={GlobalIcons.calendar}
        titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
        descriptionTooltip="Add class-specific exam markers named Exam Name (Subject Name) to the academic calendar."
        sx={{ mb: 2 }}
        action={
          <FormControlLabel
            sx={{ m: 0 }}
            control={
              <Switch
                checked={Boolean(formik.values.syncToAcademicCalendar)}
                onChange={(event) =>
                  formik.setFieldValue('syncToAcademicCalendar', event.target.checked)
                }
                color="primary"
                slotProps={{ input: { 'aria-label': 'Add exam dates to academic calendar' } }}
              />
            }
            label={formik.values.syncToAcademicCalendar ? 'Enabled' : 'Disabled'}
          />
        }
      />
      {/* ═══════════════════════════════════
          CORE SUBJECTS SECTION
      ═══════════════════════════════════ */}
      {coreSubjects.length > 0 && (
        <Paper
          variant="outlined"
          sx={{
            mb: 2,
            overflow: 'hidden',
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Stack spacing={2} sx={{ p: { xs: 1.5, sm: 2 } }}>
            <SectionHeader
              icon={GlobalIcons.notebook}
              title="Core Subjects"
              chips={[
                {
                  label: `${coreSubjects.length} subject${coreSubjects.length !== 1 ? 's' : ''}`,
                  color: 'primary',
                },
              ]}
            />
            <ApplyToAllBar onApply={handleApplyAllCore} />
          </Stack>
          <TableContainer>
            <Table size="small" sx={{ tableLayout: 'auto' }}>
              <ScheduleTableHead />
              <TableBody>
                {coreSubjects.map(({ subject, index }) => {
                  const subErrors =
                    typeof formik.errors.subjects?.[index] === 'object'
                      ? formik.errors.subjects[index]
                      : {};
                  const subTouched = formik.touched.subjects?.[index] ?? {};
                  return (
                    <SubjectScheduleRow
                      key={subject.subjectId || index}
                      namePrefix={`subjects[${index}]`}
                      values={subject}
                      errors={subErrors}
                      touched={subTouched}
                      onFieldChange={(field, value) =>
                        formik.setFieldValue(`subjects.${index}.${field}`, value)
                      }
                      onFieldBlur={(field) => {
                        formik.setFieldTouched(`subjects.${index}.${field}`, true, true);
                      }}
                      gradeScalings={gradeScalingsList}
                      isGradeScalingsLoading={isGradeScalingsLoading}
                      currentYear={currentYear}
                      standardId={formik.values.className}
                      divisionIds={formik.values.divisions}
                    />
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {/* ═══════════════════════════════════
          ELECTIVE SUBJECTS SECTION
      ═══════════════════════════════════ */}
      {electiveGroups.length > 0 && (
        <Box>
          <Box sx={{ mb: 2, px: 0.5 }}>
            <SectionHeader
              icon={GlobalIcons.family}
              title="Elective Subjects"
              chips={[
                {
                  label: `${electiveGroups.length} group${electiveGroups.length !== 1 ? 's' : ''}`,
                  color: 'warning',
                },
                {
                  label: `${totalElectiveSubjects} subject${totalElectiveSubjects !== 1 ? 's' : ''}`,
                  color: 'default',
                },
              ]}
            />
          </Box>

          {electiveGroups.map(({ index }) => (
            <ElectiveGroupCard
              key={`${formik.values.subjects[index]?.electiveGroupId || 'elective'}-${formik.values.subjects[index]?.subjectId || index}`}
              formik={formik}
              groupIndex={index}
              gradeScalings={gradeScalingsList}
              isGradeScalingsLoading={isGradeScalingsLoading}
              currentYear={currentYear}
              standardId={formik.values.className}
            />
          ))}
        </Box>
      )}

      {/* Empty state */}
      {hasNoSubjects && (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
            py: 10,
            color: 'text.disabled',
            textAlign: 'center',
          }}
        >
          <Iconify icon="solar:calendar-bold-duotone" width={52} sx={{ opacity: 0.4 }} />
          <Typography variant="body2" color="text.secondary">
            No subjects selected. Go back to Step 1 to select subjects.
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default ExamDetails;
