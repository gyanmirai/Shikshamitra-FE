'use client';

import type { ChapterOption , AssignedSubjectOption } from 'src/screens/academic/homework-assignment-management/learningTaskSubjects';

import dayjs from 'dayjs';
import React from 'react';
import { LoadingButton } from '@mui/lab';
import { alpha } from '@mui/material/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Editor } from 'src/components/editor';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { LanguageInputField } from 'src/screens/academic/components/language-typing';
import DocumentPreviewDialog from 'src/components/preview-document/DocumentPreviewDialog';
import { AcademicDateTimePicker as DateTimePicker } from 'src/components/academic-date-picker';
import {
  evaluationUsesMarks,
  AssignmentEvaluationMethod,
  ASSIGNMENT_EVALUATION_METHOD_OPTIONS,
} from 'src/enums/assignment';
import {
  Box,
  Grid,
  Chip,
  Stack,
  Button,
  Checkbox,
  TextField,
  Typography,
  FormControl,
  Autocomplete,
} from '@mui/material';

import { useAssignmentForm } from './useAssignmentForm';
import { AssignmentDefaultsDialogs } from './AssignmentDefaultsDialogs';
import { SubmissionTypeCard } from '../../components/SubmissionTypeCard';
import { ReferenceFileUpload } from '../../components/ReferenceFileUpload';
import { LearningTaskFormSkeleton } from '../../components/LearningTaskFormSkeleton';
import { LearningTaskFormSection as SectionCard } from '../../components/LearningTaskFormSection';

import type { IAssignmentFormProps } from '../type';

const AssignmentForm: React.FC<IAssignmentFormProps> = (props) => {
  const assignmentForm = useAssignmentForm(props);

  if (assignmentForm.isLoadingData) return <LearningTaskFormSkeleton showSchedule />;

  return (
    <BackPopUpChecked
      initialValues={assignmentForm.formik.initialValues}
      currentValues={assignmentForm.formik.values}
    >
      <Box
        component="form"
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          bgcolor: 'background.neutral',
        }}
        onSubmit={assignmentForm.formik.handleSubmit}
      >
        <Scrollbar sx={{ p: 2, height: '100%' }}>
          <Grid container spacing={2}>
            {/* Basic Details Section */}
            <Grid size={{ xs: 12 }}>
              <SectionCard
                title="Basic Details"
                icon={GlobalIcons.notebook}
                description="Define the assignment's academic context, title and evaluation settings."
              >
                {/* Class */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField
                    error={
                      !!(
                        assignmentForm.formik.touched.classId &&
                        assignmentForm.formik.errors.classId
                      )
                    }
                  >
                    <CustomSelect
                      label="Class *"
                      options={assignmentForm.allClass}
                      value={assignmentForm.selectedClass?.id ?? ''}
                      disabled={!!assignmentForm.editData?.id}
                      labelKey="name"
                      valueKey="id"
                      onChange={(val) => {
                        assignmentForm.formik.setFieldValue('classId', val);
                        assignmentForm.formik.setFieldValue('subjectId', '');
                        assignmentForm.formik.setFieldValue('divisions', []);
                        assignmentForm.setSubjectSelectValue('');
                      }}
                      formControlProps={{ fullWidth: true, sx: { maxWidth: 'unset' } }}
                      error={
                        !!(
                          assignmentForm.formik.touched.classId &&
                          assignmentForm.formik.errors.classId
                        )
                      }
                      helperText={
                        assignmentForm.formik.touched.classId &&
                        typeof assignmentForm.formik.errors.classId === 'string'
                          ? assignmentForm.formik.errors.classId
                          : undefined
                      }
                    />
                  </ShakingTextField>
                </Grid>

                {/* Division */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField error={!!assignmentForm.divisionSelectionError}>
                    <CustomSelect
                      label="Division *"
                      multiple
                      disabled={!!assignmentForm.editData?.id}
                      options={assignmentForm.allDivision}
                      value={assignmentForm.formik.values.divisions.map(
                        (d: { divisionId: string }) => d.divisionId
                      )}
                      onChange={(val) => {
                        const selectedDivs = val as string[];
                        const existingDivs = assignmentForm.formik.values.divisions || [];
                        const selectedType = assignmentForm.activeAssignmentTypes.find(
                          (assignmentType) =>
                            assignmentType.id === assignmentForm.formik.values.assignmentTypeId
                        );
                        const defaultDueDays = selectedType?.defaultDueDays;

                        const newDivisions = selectedDivs.map((divId) => {
                          const selectedDivData = assignmentForm.allDivision.find(
                            (d) => d.id === divId
                          );
                          const existing = existingDivs.find(
                            (d: { divisionId: string }) => d.divisionId === divId
                          );
                          const publishDate = dayjs();
                          return (
                            existing || {
                              divisionId: divId,
                              divisionName: selectedDivData?.name || '',
                              createdAt: dayjs(),
                              publishDate,
                              dueDate:
                                defaultDueDays !== undefined && defaultDueDays !== null
                                  ? publishDate.add(defaultDueDays, 'day')
                                  : null,
                            }
                          );
                        });
                        assignmentForm.formik.setFieldValue('divisions', newDivisions);
                      }}
                      labelKey="name"
                      valueKey="id"
                      formControlProps={{ fullWidth: true, sx: { maxWidth: 'unset' } }}
                      error={!!assignmentForm.divisionSelectionError}
                      helperText={assignmentForm.divisionSelectionError}
                    />
                  </ShakingTextField>
                </Grid>

                {/* Subject */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField
                    error={
                      !!(
                        assignmentForm.formik.touched.subjectId &&
                        assignmentForm.formik.errors.subjectId
                      )
                    }
                  >
                    <CustomSelect
                      label="Subject *"
                      disabled={
                        !!assignmentForm.editData?.id ||
                        !assignmentForm.formik.values.divisions.length
                      }
                      options={(() => {
                        const allOptions: { value: string; label: string }[] = [];
                        assignmentForm.subjectOptionsData?.data?.items?.forEach(
                          (item: AssignedSubjectOption) => {
                            if (
                              item.subjects &&
                              item.subjects.length > 1 &&
                              item.electiveGroupName
                            ) {
                              // Elective group — each subject as its own dropdown entry
                              item.subjects.forEach((sub, index: number) => {
                                const subId = sub.subjectId || String(index);
                                allOptions.push({
                                  value: `${item.id}::${subId}`,
                                  label:
                                    sub.subjectName || `${item.electiveGroupName} ${index + 1}`,
                                });
                              });
                            } else {
                              // Regular single subject
                              allOptions.push({
                                value: `${item.id}::${item.subjects?.[0]?.subjectId || item.id}`,
                                label:
                                  item.subjects?.[0]?.subject?.name ||
                                  item.subjects?.[0]?.subjectName ||
                                  '',
                              });
                            }
                          }
                        );
                        return allOptions;
                      })()}
                      value={assignmentForm.subjectSelectValue}
                      labelKey="label"
                      valueKey="value"
                      isLoading={
                        assignmentForm.isSubjectOptionsLoading ||
                        assignmentForm.isSubjectOptionsFetching
                      }
                      onChange={(val) => {
                        const strVal = String(val);
                        // Extract the actual subjectId from composite key "assignmentId::subjectId"
                        const resolvedSubjectId = strVal.includes('::')
                          ? strVal.split('::')[1]
                          : strVal;
                        assignmentForm.setSubjectSelectValue(strVal);
                        assignmentForm.formik.setFieldValue('subjectId', resolvedSubjectId);
                      }}
                      formControlProps={{ fullWidth: true }}
                      error={
                        !!(
                          assignmentForm.formik.touched.subjectId &&
                          assignmentForm.formik.errors.subjectId
                        )
                      }
                      helperText={
                        assignmentForm.formik.touched.subjectId &&
                        typeof assignmentForm.formik.errors.subjectId === 'string'
                          ? assignmentForm.formik.errors.subjectId
                          : undefined
                      }
                    />
                  </ShakingTextField>
                </Grid>

                {/* Chapters (optional, links assignment to syllabus assessment status) */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <Autocomplete
                    multiple
                    disableCloseOnSelect
                    options={
                      Array.isArray(assignmentForm.chapterResponse)
                        ? assignmentForm.chapterResponse
                        : assignmentForm.chapterResponse?.data?.items || []
                    }
                    disabled={!assignmentForm.formik.values.subjectId}
                    loading={assignmentForm.isChapterLoading || assignmentForm.isChapterFetching}
                    value={(Array.isArray(assignmentForm.chapterResponse)
                      ? assignmentForm.chapterResponse
                      : assignmentForm.chapterResponse?.data?.items || []
                    ).filter((c: ChapterOption) =>
                      (assignmentForm.formik.values.chapterIds || []).includes(c.id)
                    )}
                    onChange={(_event, newValue: ChapterOption[]) => {
                      assignmentForm.formik.setFieldValue(
                        'chapterIds',
                        newValue.map((c: ChapterOption) => c.id)
                      );
                    }}
                    getOptionLabel={(option: ChapterOption) => {
                      const no = option.chapterNumber ?? option.chapterNo;
                      const name = option.chapterName || option.name || '';
                      return no !== undefined && no !== null ? `Ch ${no} - ${name}` : name;
                    }}
                    isOptionEqualToValue={(option: ChapterOption, value: ChapterOption) =>
                      option.id === value.id
                    }
                    getOptionKey={(option: ChapterOption) => option.id}
                    renderOption={(
                      { key, ...optionProps },
                      option: ChapterOption,
                      { selected }
                    ) => {
                      const no = option.chapterNumber ?? option.chapterNo;
                      const name = option.chapterName || option.name || '';
                      const displayText =
                        no !== undefined && no !== null ? `Ch ${no} - ${name}` : name;
                      return (
                        <li key={key} {...optionProps}>
                          <Checkbox
                            icon={<Iconify icon="mdi:checkbox-blank-outline" />}
                            checkedIcon={<Iconify icon="mdi:checkbox-marked" />}
                            style={{ marginRight: 8 }}
                            checked={selected}
                          />
                          {displayText}
                        </li>
                      );
                    }}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Link to chapter(s)"
                        size="small"
                        fullWidth
                        helperText="Links this assignment to the syllabus assessment status"
                      />
                    )}
                    slotProps={{ chip: { size: 'small', variant: 'soft' } }}
                  />
                </Grid>

                {/* Assignment Title */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField
                    error={
                      !!(assignmentForm.formik.touched.title && assignmentForm.formik.errors.title)
                    }
                  >
                    <LanguageInputField
                      fullWidth
                      label="Assignment title *"
                      name="title"
                      size="small"
                      value={assignmentForm.formik.values.title}
                      onChange={(e) => {
                        const onlyLetters = e.target.value.replace(/[^A-Za-z0-9&()_\-\s]/g, '');
                        const capitalized = onlyLetters.replace(/\b\w/g, (c) => c.toUpperCase());
                        assignmentForm.formik.setFieldValue('title', capitalized);
                      }}
                      error={
                        assignmentForm.formik.touched.title &&
                        Boolean(assignmentForm.formik.errors.title)
                      }
                      helperText={
                        assignmentForm.formik.touched.title &&
                        typeof assignmentForm.formik.errors.title === 'string'
                          ? assignmentForm.formik.errors.title
                          : undefined
                      }
                    />
                  </ShakingTextField>
                </Grid>

                {/* Assignment Type */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField
                    error={
                      !!(
                        assignmentForm.formik.touched.assignmentTypeId &&
                        assignmentForm.formik.errors.assignmentTypeId
                      )
                    }
                  >
                    <CustomSelect
                      label="Assignment type *"
                      options={assignmentForm.activeAssignmentTypes}
                      labelKey="assignmentTypeName"
                      valueKey="id"
                      isLoading={
                        assignmentForm.isAssignmentTypeLoading ||
                        assignmentForm.isAssignmentTypeFetching
                      }
                      value={assignmentForm.formik.values.assignmentTypeId || ''}
                      onChange={(value) => {
                        const assignmentTypeId = String(value);
                        const selectedType = assignmentForm.activeAssignmentTypes.find(
                          (assignmentType) => assignmentType.id === assignmentTypeId
                        );
                        assignmentForm.formik.setFieldValue('assignmentTypeId', assignmentTypeId);
                        if (!selectedType) return;

                        assignmentForm.setPendingAssignmentTypeId(assignmentTypeId);
                        assignmentForm.typeDefaultsDialog.onTrue();
                      }}
                      formControlProps={{ fullWidth: true }}
                      error={
                        !!(
                          assignmentForm.formik.touched.assignmentTypeId &&
                          assignmentForm.formik.errors.assignmentTypeId
                        )
                      }
                      helperText={
                        assignmentForm.formik.touched.assignmentTypeId &&
                        typeof assignmentForm.formik.errors.assignmentTypeId === 'string'
                          ? assignmentForm.formik.errors.assignmentTypeId
                          : undefined
                      }
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <CustomSelect
                    label="Evaluation method *"
                    options={ASSIGNMENT_EVALUATION_METHOD_OPTIONS}
                    labelKey="label"
                    valueKey="value"
                    value={assignmentForm.formik.values.evaluationMethod}
                    onChange={(value) => {
                      const evaluationMethod = Number(value) as AssignmentEvaluationMethod;
                      const evaluationRequired =
                        evaluationMethod !== AssignmentEvaluationMethod.NoEvaluation;
                      assignmentForm.formik.setFieldValue('evaluationMethod', evaluationMethod);
                      assignmentForm.formik.setFieldValue('evaluationRequired', evaluationRequired);
                      if (!evaluationUsesMarks(evaluationRequired, evaluationMethod)) {
                        assignmentForm.formik.setFieldValue('totalMarks', '');
                      }
                      if (evaluationMethod !== AssignmentEvaluationMethod.Rubric) {
                        assignmentForm.formik.setFieldValue('rubricTemplateId', '');
                      }
                    }}
                    formControlProps={{ fullWidth: true, sx: { maxWidth: 'unset' } }}
                  />
                </Grid>

                {assignmentForm.usesMarks && (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <ShakingTextField
                      error={
                        !!(
                          assignmentForm.formik.touched.totalMarks &&
                          assignmentForm.formik.errors.totalMarks
                        )
                      }
                    >
                      <TextField
                        fullWidth
                        label="Total marks *"
                        type="number"
                        name="totalMarks"
                        value={assignmentForm.formik.values.totalMarks}
                        onChange={assignmentForm.formik.handleChange}
                        error={
                          assignmentForm.formik.touched.totalMarks &&
                          Boolean(assignmentForm.formik.errors.totalMarks)
                        }
                        helperText={
                          assignmentForm.formik.touched.totalMarks &&
                          typeof assignmentForm.formik.errors.totalMarks === 'string'
                            ? assignmentForm.formik.errors.totalMarks
                            : undefined
                        }
                        size="small"
                        onKeyDown={(event) => {
                          if (['e', 'E', '+', '-', '.'].includes(event.key)) event.preventDefault();
                        }}
                        inputProps={{ min: 1, max: 999, maxLength: 3 }}
                      />
                    </ShakingTextField>
                  </Grid>
                )}

                {assignmentForm.usesRubric && !assignmentForm.editData?.id && (
                  <Grid size={{ xs: 12, md: 6 }}>
                    <CustomSelect
                      label="Rubric template *"
                      options={assignmentForm.rubricTemplates}
                      labelKey="title"
                      valueKey="id"
                      value={assignmentForm.formik.values.rubricTemplateId}
                      isLoading={assignmentForm.isRubricTemplateFetching}
                      onChange={(value) =>
                        assignmentForm.formik.setFieldValue('rubricTemplateId', String(value))
                      }
                      formControlProps={{ fullWidth: true, sx: { maxWidth: 'unset' } }}
                      error={Boolean(
                        assignmentForm.formik.touched.rubricTemplateId &&
                        assignmentForm.formik.errors.rubricTemplateId
                      )}
                      helperText={
                        assignmentForm.formik.touched.rubricTemplateId &&
                        typeof assignmentForm.formik.errors.rubricTemplateId === 'string'
                          ? assignmentForm.formik.errors.rubricTemplateId
                          : undefined
                      }
                    />
                  </Grid>
                )}
              </SectionCard>
            </Grid>

            {/* Description Section */}
            <Grid size={{ xs: 12 }}>
              <SectionCard
                title="Description & Attachments"
                icon={GlobalIcons.documentIcon}
                description="Provide assignment instructions and any reference files."
              >
                <Grid size={{ xs: 12 }}>
                  <ShakingTextField
                    error={
                      !!(
                        assignmentForm.formik.touched.description &&
                        assignmentForm.formik.errors.description
                      )
                    }
                  >
                    <Typography component="label" id="assignment-description-label" variant="body2">
                      Description *
                    </Typography>
                    <Editor
                      editorProps={{
                        attributes: {
                          'aria-labelledby': 'assignment-description-label',
                          'aria-required': 'true',
                        },
                      }}
                      value={assignmentForm.formik.values.description}
                      onChange={(value) =>
                        assignmentForm.formik.setFieldValue('description', value)
                      }
                      placeholder="Write a clear description..."
                      error={
                        !!(
                          assignmentForm.formik.touched.description &&
                          assignmentForm.formik.errors.description
                        )
                      }
                      helperText={
                        assignmentForm.formik.touched.description &&
                        typeof assignmentForm.formik.errors.description === 'string'
                          ? assignmentForm.formik.errors.description
                          : undefined
                      }
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <ReferenceFileUpload
                    value={
                      typeof assignmentForm.formik.values.attachment === 'string'
                        ? {
                            name: assignmentForm.getFileNameFromUrl(
                              assignmentForm.formik.values.attachment
                            ),
                            filePath: assignmentForm.formik.values.attachment,
                            url: assignmentForm.formik.values.attachment,
                          }
                        : (assignmentForm.formik.values.attachment ?? undefined)
                    }
                    upload={assignmentForm.referenceUpload}
                    disabled={assignmentForm.formik.isSubmitting}
                    onPreview={(file) => {
                      assignmentForm.setPreviewFileState(file);
                      const url =
                        file instanceof File
                          ? URL.createObjectURL(file)
                          : file.url || file.filePath || '';
                      assignmentForm.setPreviewDoc(url);
                    }}
                  />
                </Grid>
              </SectionCard>
            </Grid>

            {/* Schedule Section */}
            {assignmentForm.formik.values.divisions.length > 0 && (
              <Grid size={{ xs: 12 }}>
                <SectionCard
                  title="Schedule & Deadlines"
                  icon={GlobalIcons.calendar}
                  description="Set publish and due dates for each division."
                >
                  <Grid container spacing={2} sx={{ width: '100%' }}>
                    {assignmentForm.formik.values.divisions.map((div, idx: number) => {
                      const divError = assignmentForm.formik.errors.divisions?.[idx] as
                        Record<string, string> | undefined;
                      const divTouched = assignmentForm.formik.touched.divisions?.[idx] as
                        Record<string, boolean> | undefined;
                      return (
                        <Grid size={{ xs: 12 }} key={div.divisionId}>
                          <Box
                            sx={{
                              p: 2,
                              borderRadius: 1,
                              bgcolor: (theme) => alpha(theme.palette.grey[500], 0.04),
                              border: (theme) => `1px dashed ${theme.palette.divider}`,
                            }}
                          >
                            <Stack
                              direction={{ xs: 'column', sm: 'row' }}
                              alignItems="center"
                              spacing={1}
                            >
                              <Box sx={{ minWidth: 80 }}>
                                <Chip
                                  label={`Div ${div.divisionName || assignmentForm.allDivision.find((d) => d.id === div.divisionId)?.name || ''}`}
                                  color="primary"
                                  variant="soft"
                                  size="small"
                                  sx={{ fontWeight: 'bold' }}
                                />
                              </Box>

                              <Grid container spacing={1} sx={{ flexGrow: 1 }}>
                                <Grid size={{ xs: 12, md: 6 }}>
                                  <ShakingTextField
                                    error={
                                      typeof divError === 'object' &&
                                      !!divError?.publishDate &&
                                      (!!divTouched?.publishDate ||
                                        assignmentForm.formik.submitCount > 0)
                                    }
                                  >
                                    <DateTimePicker
                                      label="Publish date (IST) *"
                                      format="DD/MM/YYYY HH:mm"
                                      minDate={dayjs(assignmentForm.currentYear?.startDate)}
                                      maxDate={dayjs(assignmentForm.currentYear?.endDate)}
                                      disablePast
                                      value={div.publishDate ? dayjs(div.publishDate) : null}
                                      onChange={(val) => {
                                        assignmentForm.formik.setFieldValue(
                                          `divisions[${idx}].publishDate`,
                                          val
                                        );
                                        const selectedType =
                                          assignmentForm.activeAssignmentTypes.find(
                                            (assignmentType) =>
                                              assignmentType.id ===
                                              assignmentForm.formik.values.assignmentTypeId
                                          );
                                        if (
                                          val &&
                                          selectedType?.defaultDueDays !== undefined &&
                                          selectedType.defaultDueDays !== null
                                        ) {
                                          assignmentForm.formik.setFieldValue(
                                            `divisions[${idx}].dueDate`,
                                            dayjs(val).add(selectedType.defaultDueDays, 'day')
                                          );
                                        }
                                        assignmentForm.formik.validateField(
                                          `divisions[${idx}].publishDate`
                                        );
                                      }}
                                      ampm={false}
                                      helperText={
                                        typeof divError === 'object' &&
                                        divError?.publishDate &&
                                        (!!divTouched?.publishDate ||
                                          assignmentForm.formik.submitCount > 0)
                                          ? divError.publishDate
                                          : 'When to show this assignment to students'
                                      }
                                      slotProps={{
                                        popper: { placement: 'top-start', sx: { zIndex: 1300 } },
                                        textField: {
                                          fullWidth: true,
                                          size: 'small',
                                          error:
                                            typeof divError === 'object' &&
                                            !!divError?.publishDate &&
                                            (!!divTouched?.publishDate ||
                                              assignmentForm.formik.submitCount > 0),
                                        },
                                      }}
                                    />
                                  </ShakingTextField>
                                </Grid>

                                <Grid size={{ xs: 12, md: 6 }}>
                                  <ShakingTextField
                                    error={
                                      typeof divError === 'object' &&
                                      !!divError?.dueDate &&
                                      (!!divTouched?.dueDate ||
                                        assignmentForm.formik.submitCount > 0)
                                    }
                                  >
                                    <DateTimePicker
                                      label="Due date (IST) *"
                                      format="DD/MM/YYYY HH:mm"
                                      minDate={dayjs(assignmentForm.currentYear?.startDate)}
                                      maxDate={dayjs(assignmentForm.currentYear?.endDate)}
                                      value={div.dueDate ? dayjs(div.dueDate) : null}
                                      onChange={(val) =>
                                        assignmentForm.formik.setFieldValue(
                                          `divisions[${idx}].dueDate`,
                                          val
                                        )
                                      }
                                      disabled={!div.publishDate}
                                      ampm={false}
                                      helperText={
                                        typeof divError === 'object' &&
                                        divError?.dueDate &&
                                        (!!divTouched?.dueDate ||
                                          assignmentForm.formik.submitCount > 0)
                                          ? divError.dueDate
                                          : 'Must be after the publish date'
                                      }
                                      slotProps={{
                                        popper: { placement: 'top-start', sx: { zIndex: 1300 } },
                                        textField: {
                                          fullWidth: true,
                                          size: 'small',
                                          error:
                                            typeof divError === 'object' &&
                                            !!divError?.dueDate &&
                                            (!!divTouched?.dueDate ||
                                              assignmentForm.formik.submitCount > 0),
                                        },
                                      }}
                                    />
                                  </ShakingTextField>
                                </Grid>
                              </Grid>
                            </Stack>
                          </Box>
                        </Grid>
                      );
                    })}
                  </Grid>
                </SectionCard>
              </Grid>
            )}

            {/* Submission Type */}
            <Grid size={{ xs: 12 }}>
              <SectionCard
                title="Submission Settings"
                icon={GlobalIcons.upload}
                description="Choose how students submit this assignment."
              >
                <Grid size={{ xs: 12 }}>
                  <FormControl
                    component="fieldset"
                    error={
                      !!(
                        assignmentForm.formik.touched.submissionType &&
                        assignmentForm.formik.errors.submissionType
                      )
                    }
                    fullWidth
                  >
                    <Grid container spacing={1} alignItems="stretch">
                      {[
                        {
                          value: 0,
                          label: 'Online Text',
                          description: 'Type response directly in the text editor.',
                          icon: 'solar:keyboard-bold-duotone',
                        },
                        {
                          value: 1,
                          label: 'File Upload',
                          description: 'Submit PDFs, documents, or images.',
                          icon: 'solar:file-send-bold-duotone',
                        },
                        {
                          value: 2,
                          label: 'In-Person',
                          description: 'Turn in physically in class.',
                          icon: 'solar:users-group-two-rounded-bold-duotone',
                        },
                        {
                          value: 3,
                          label: 'No Submission',
                          description: 'No physical or digital submission needed.',
                          icon: 'solar:verified-check-bold-duotone',
                        },
                      ].map((item) => (
                        <Grid
                          size={{ xs: 12, sm: 6, md: 3 }}
                          key={item.value}
                          sx={{ display: 'flex' }}
                        >
                          <SubmissionTypeCard
                            value={item.value}
                            label={item.label}
                            description={item.description}
                            icon={item.icon}
                            selected={assignmentForm.formik.values.submissionType === item.value}
                            onClick={() =>
                              assignmentForm.formik.setFieldValue('submissionType', item.value)
                            }
                          />
                        </Grid>
                      ))}
                    </Grid>
                    {assignmentForm.formik.touched.submissionType &&
                      assignmentForm.formik.errors.submissionType && (
                        <Typography variant="caption" color="error" sx={{ mt: 1, ml: 1 }}>
                          {assignmentForm.formik.errors.submissionType}
                        </Typography>
                      )}
                  </FormControl>
                </Grid>
              </SectionCard>
            </Grid>
          </Grid>
        </Scrollbar>

        {/* Action Buttons */}
        <Box
          sx={{
            p: 2,
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            flexShrink: 0,
            justifyContent: 'flex-end',
            gap: 1,
            borderTop: (theme) => `1px dashed ${theme.palette.divider}`,
            bgcolor: 'background.paper',
            '& > .MuiButton-root': { whiteSpace: 'nowrap', flexShrink: 0 },
          }}
        >
          <Button
            type="button"
            variant="outlined"
            disabled={assignmentForm.activeSubmitMode !== null}
            onClick={() => assignmentForm.onClose(null, false)}
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            size="small"
          >
            Cancel
          </Button>
          <LoadingButton
            disabled={
              (assignmentForm.activeSubmitMode !== null &&
                assignmentForm.activeSubmitMode !== 'draft') ||
              assignmentForm.referenceUpload.isUploading ||
              Boolean(assignmentForm.referenceUpload.error)
            }
            size="small"
            variant="contained"
            loading={assignmentForm.activeSubmitMode === 'draft'}
            startIcon={
              <Iconify
                icon={assignmentForm.editData ? GlobalIcons.edit : GlobalIcons.submit}
                width={assignmentForm.editData ? 16 : 20}
                height={assignmentForm.editData ? 16 : 20}
              />
            }
            type="button"
            onClick={() => assignmentForm.submitAssignment('draft')}
          >
            {assignmentForm.editData ? 'Update draft' : 'Save draft'}
          </LoadingButton>
          {!assignmentForm.editData && (
            <LoadingButton
              disabled={
                assignmentForm.activeSubmitMode === 'draft' ||
                assignmentForm.referenceUpload.isUploading ||
                Boolean(assignmentForm.referenceUpload.error)
              }
              type="button"
              variant="contained"
              size="small"
              loading={
                assignmentForm.activeSubmitMode === 'publish' ||
                assignmentForm.activeSubmitMode === 'schedule'
              }
              startIcon={
                <Iconify
                  icon={
                    assignmentForm.shouldSchedule ? 'solar:calendar-mark-bold' : GlobalIcons.publish
                  }
                />
              }
              onClick={() =>
                assignmentForm.submitAssignment(
                  assignmentForm.shouldSchedule ? 'schedule' : 'publish'
                )
              }
            >
              {assignmentForm.shouldSchedule ? 'Schedule publish' : 'Publish now'}
            </LoadingButton>
          )}
        </Box>
        <DocumentPreviewDialog
          open={!!assignmentForm.previewDoc}
          onClose={() => assignmentForm.setPreviewDoc(null)}
          url={assignmentForm.previewDoc || ''}
          documentName={
            assignmentForm.previewFileState
              ? assignmentForm.previewFileState.name
              : 'Document Preview'
          }
        />
        <AssignmentDefaultsDialogs assignmentForm={assignmentForm} />
      </Box>
    </BackPopUpChecked>
  );
};

export default AssignmentForm;
