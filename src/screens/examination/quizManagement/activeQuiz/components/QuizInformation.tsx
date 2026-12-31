import type { RootState } from 'src/redux/store';
import type { Standards, Organization } from 'src/types/school';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { useState, useEffect } from 'react';
import { Box, Grid, TextField } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { ResponsiveMultiSelect } from 'src/components/responsiveMultiSelect';
import { AcademicDateTimePicker as DateTimePicker } from 'src/components/academic-date-picker';
import { useGetCoreSubjectsByMediumQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Setting/Core-SubjectApi';
import { useGetChaptersQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/Chapter-management-api';

import type { QuizForm } from './initialValues';

export const QuizInformation = ({ formik }: { formik: QuizForm }) => {
  // State to store all classes/standards for the selected organization
  const [allClass, setAllClass] = useState<Standards[]>([]);
  // State to store selected class/standard ID
  const [, setClasses] = useState<string>('');

  // Get current board, medium and medium setter from global state
  const { currentMedium: medium, currentYear } = useSelector(
    (state: RootState) => state.globalState
  );

  const { data: subjectsData } = useGetCoreSubjectsByMediumQuery(
    { academicMediumId: medium?.id, includeArchived: false },
    { skip: !medium?.id }
  );

  const { data: chaptersData } = useGetChaptersQuery(
    { subjectId: formik.values.subject },
    { skip: !formik.values.subject }
  );

  // Update classes when organization changes
  useEffect(() => {
    // Flatten the list of standards from all stages
    const allClasses =
      medium?.educationMediumStages?.flatMap((stage: Organization) => stage.standards || []) || [];

    setAllClass(allClasses);
    setClasses(allClasses[0]?.id || '');
  }, [medium]);

  // Handle changes in division selection

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Grid container spacing={1}>
        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField
            error={!!(formik.touched.quizStartDateTime && formik.errors.quizStartDateTime)}
          >
            <DateTimePicker
              label="Start Date/Time *"
              format="DD/MM/YYYY hh:mm"
              value={formik.values.quizStartDateTime}
              onChange={(value) => formik.setFieldValue('quizStartDateTime', value)}
              minDate={dayjs(currentYear?.startDate)}
              maxDate={dayjs(currentYear?.endDate)}
              academicYearId={currentYear?.id}
              standardId={formik.values.className || null}
              divisionId={(formik.values.division || []).find((id: string) => id !== 'all') || null}
              validationType="ExamSchedule"
              disablePast
              slotProps={{
                textField: {
                  size: 'small',
                  fullWidth: true,
                  error: !!(formik.touched.quizStartDateTime && formik.errors.quizStartDateTime),
                  helperText: formik.touched.quizStartDateTime && formik.errors.quizStartDateTime,
                },
              }}
            />
          </ShakingTextField>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField
            error={!!(formik.touched.quizEndDateTime && formik.errors.quizEndDateTime)}
          >
            <DateTimePicker
              label="End Date/Time *"
              format="DD/MM/YYYY hh:mm"
              value={formik.values.quizEndDateTime}
              onChange={(value) => formik.setFieldValue('quizEndDateTime', value)}
              minDate={dayjs(currentYear?.startDate)}
              maxDate={dayjs(currentYear?.endDate)}
              academicYearId={currentYear?.id}
              standardId={formik.values.className || null}
              divisionId={(formik.values.division || []).find((id: string) => id !== 'all') || null}
              validationType="ExamSchedule"
              disablePast
              slotProps={{
                textField: {
                  size: 'small',
                  fullWidth: true,
                  error: !!(formik.touched.quizEndDateTime && formik.errors.quizEndDateTime),
                  helperText: formik.touched.quizEndDateTime && formik.errors.quizEndDateTime,
                },
              }}
            />
          </ShakingTextField>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField error={!!(formik.touched.quizTitle && formik.errors.quizTitle)}>
            <TextField
              fullWidth
              label="Title *"
              name="quizTitle"
              value={formik.values.quizTitle}
              onChange={formik.handleChange}
              error={formik.touched.quizTitle && Boolean(formik.errors.quizTitle)}
              helperText={formik.touched.quizTitle && formik.errors.quizTitle}
              size="small"
            />
          </ShakingTextField>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField error={!!(formik.touched.quizTakenType && formik.errors.quizTakenType)}>
            <CustomSelect
              label="Quiz Taken Type *"
              options={[
                { value: 'online', label: 'Online' },
                { value: 'offline', label: 'Offline' },
              ]}
              name="quizTakenType"
              value={formik.values.quizTakenType}
              onChange={(val) => formik.setFieldValue('quizTakenType', val as string)}
              error={!!(formik.touched.quizTakenType && formik.errors.quizTakenType)}
              helperText={formik.touched.quizTakenType && formik.errors.quizTakenType}
              formControlProps={{ fullWidth: true, sx: { minWidth: '200px' } }}
            />
          </ShakingTextField>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField error={!!(formik.touched.className && formik.errors.className)}>
            <CustomSelect
              options={allClass || []}
              value={formik.values.className}
              onChange={(val) => formik.setFieldValue('className', val)}
              label="Class *"
              labelKey="name"
              valueKey="id"
              error={!!(formik.touched.className && formik.errors.className)}
              helperText={formik.touched.className && formik.errors.className}
              formControlProps={{ fullWidth: true, sx: { minWidth: '200px' } }}
            />
          </ShakingTextField>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField error={!!(formik.touched.division && formik.errors.division)}>
            <CustomSelect
              label="Division *"
              labelKey="name"
              valueKey="id"
              multiple
              disabled={!formik.values.className}
              options={[
                { id: 'all', name: 'All' },
                ...(allClass?.find((i: Standards) => i.id === formik.values.className)?.divisions ||
                  []),
              ]}
              value={formik.values.division || []}
              onChange={(val) => {
                const value = val as string[];
                const divisionOptions =
                  allClass?.find((i: Standards) => i.id === formik.values.className)?.divisions ||
                  [];
                const allDivisionIds = divisionOptions.map((d) => d.id);
                const isAllClicked = value.includes('all');
                const wasAllPreviouslySelected = (formik.values.division || []).includes('all');

                if (isAllClicked && !wasAllPreviouslySelected) {
                  formik.setFieldValue('division', ['all', ...allDivisionIds]);
                } else if (!isAllClicked && wasAllPreviouslySelected) {
                  formik.setFieldValue('division', []);
                } else if (isAllClicked && wasAllPreviouslySelected) {
                  const selectedWithoutAll = value.filter((id) => id !== 'all');
                  if (selectedWithoutAll.length === allDivisionIds.length) {
                    formik.setFieldValue('division', ['all', ...allDivisionIds]);
                  } else {
                    formik.setFieldValue('division', selectedWithoutAll);
                  }
                } else {
                  const selectedWithoutAll = value.filter((id) => id !== 'all');
                  if (selectedWithoutAll.length === allDivisionIds.length) {
                    formik.setFieldValue('division', ['all', ...allDivisionIds]);
                  } else {
                    formik.setFieldValue('division', selectedWithoutAll);
                  }
                }
              }}
              formControlProps={{ fullWidth: true, sx: { minWidth: '200px' } }}
              error={!!(formik.touched.division && formik.errors.division)}
              helperText={
                formik.touched.division
                  ? Array.isArray(formik.errors.division)
                    ? formik.errors.division.join(', ')
                    : formik.errors.division
                  : undefined
              }
            />
          </ShakingTextField>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField error={!!(formik.touched.subject && formik.errors.subject)}>
            <CustomSelect
              label="Subject *"
              options={subjectsData || []}
              labelKey="name"
              valueKey="id"
              disabled={!(formik.values.division && formik.values.division.length > 0)}
              name="subject"
              value={formik.values.subject}
              onChange={(val) => {
                formik.setFieldValue('subject', val as string);
                formik.setFieldValue('chapter', []);
              }}
              error={!!(formik.touched.subject && formik.errors.subject)}
              helperText={formik.touched.subject && formik.errors.subject}
              formControlProps={{ fullWidth: true, sx: { minWidth: '200px' } }}
            />
          </ShakingTextField>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField error={!!(formik.touched.chapter && formik.errors.chapter)}>
            <ResponsiveMultiSelect
              label="Chapter *"
              disabled={!formik.values.subject}
              options={chaptersData || []}
              value={formik.values.chapter || []}
              getOptionLabel={(opt: { id: string; name: string }) => opt.name}
              getOptionValue={(opt: { id: string; name: string }) => opt.id}
              onChange={(selectedValues: string[]) => {
                formik.setFieldValue('chapter', selectedValues);
              }}
              error={!!(formik.touched.chapter && formik.errors.chapter)}
              helperText={
                Array.isArray(formik.errors.chapter)
                  ? formik.errors.chapter.join(', ')
                  : (formik.touched.chapter && formik.errors.chapter) || undefined
              }
            />
          </ShakingTextField>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField error={!!(formik.touched.totalMarks && formik.errors.totalMarks)}>
            <TextField
              fullWidth
              label="Total Marks *"
              type="number"
              name="totalMarks"
              value={formik.values.totalMarks}
              onChange={formik.handleChange}
              error={formik.touched.totalMarks && Boolean(formik.errors.totalMarks)}
              helperText={formik.touched.totalMarks && formik.errors.totalMarks}
              size="small"
              onKeyDown={(e) => {
                if (['e', 'E', '+', '-', '.'].includes(e.key)) e.preventDefault();
              }}
            />
          </ShakingTextField>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField error={!!(formik.touched.passingMarks && formik.errors.passingMarks)}>
            <TextField
              fullWidth
              type="number"
              label="Passing Marks *"
              name="passingMarks"
              value={formik.values.passingMarks}
              onChange={formik.handleChange}
              error={formik.touched.passingMarks && Boolean(formik.errors.passingMarks)}
              helperText={formik.touched.passingMarks && formik.errors.passingMarks}
              size="small"
              onKeyDown={(e) => {
                if (['e', 'E', '+', '-', '.'].includes(e.key)) e.preventDefault();
              }}
            />
          </ShakingTextField>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <ShakingTextField error={!!(formik.touched.quizDuration && formik.errors.quizDuration)}>
            <TextField
              fullWidth
              type="number"
              label="Duration (In Minutes) *"
              name="quizDuration"
              value={formik.values.quizDuration}
              onChange={formik.handleChange}
              error={formik.touched.quizDuration && Boolean(formik.errors.quizDuration)}
              helperText={formik.touched.quizDuration && formik.errors.quizDuration}
              size="small"
              onKeyDown={(e) => {
                if (['e', 'E', '+', '-', '.'].includes(e.key)) e.preventDefault();
              }}
            />
          </ShakingTextField>
        </Grid>
      </Grid>
    </Box>
  );
};
