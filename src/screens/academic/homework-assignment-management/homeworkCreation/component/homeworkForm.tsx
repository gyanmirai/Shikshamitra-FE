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
import CustomDialog from 'src/components/customDialog';
import CustomSelect from 'src/components/custom-select';
import CustomTooltip from 'src/components/custom-tooltip';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ShakingTextField from 'src/components/shaking-text-field';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { LanguageInputField } from 'src/screens/academic/components/language-typing';
import DocumentPreviewDialog from 'src/components/preview-document/DocumentPreviewDialog';
import { learningTaskNow, LEARNING_TASK_TIME_ZONE } from 'src/utils/learning-task-date-time';
import { AcademicDateTimePicker as DateTimePicker } from 'src/components/academic-date-picker';
import {
  Box,
  Grid,
  Chip,
  Stack,
  Button,
  Checkbox,
  TextField,
  FormLabel,
  Typography,
  FormControl,
  Autocomplete,
} from '@mui/material';

import { useHomeworkForm } from './useHomeworkForm';
import { SubmissionTypeCard } from '../../components/SubmissionTypeCard';
import { ReferenceFileUpload } from '../../components/ReferenceFileUpload';
import HomeworkTypeForm from '../../setting/homeworkType/homeworkTypeForm';
import { LearningTaskFormSkeleton } from '../../components/LearningTaskFormSkeleton';
import { homeworkSchedulePopper, homeworkDueBlockedDayTypes } from './homework-scheduling';
import { LearningTaskFormSection as SectionCard } from '../../components/LearningTaskFormSection';

import type { IHomeWorkCreationFormProps } from '../type';

export { cardStyle } from '../../components/LearningTaskFormSkeleton';
const HomeworkForm: React.FC<IHomeWorkCreationFormProps> = (props) => {
  const homeworkForm = useHomeworkForm(props);

  if (homeworkForm.isLoadingData) return <LearningTaskFormSkeleton />;

  return (
    <BackPopUpChecked
      initialValues={homeworkForm.formik.initialValues}
      currentValues={homeworkForm.formik.values}
    >
      <Box
        component="form"
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          bgcolor: 'background.neutral',
        }}
        onSubmit={homeworkForm.formik.handleSubmit}
      >
        <Scrollbar
          sx={{
            height: '100%',
            p: 2,
          }}
        >
          <Grid container spacing={2}>
            {/* Basic Details Section */}
            <Grid size={{ xs: 12 }}>
              <SectionCard
                title="Academic Details"
                icon={GlobalIcons.notebook}
                description="Select the class, division, subject and curriculum context."
              >
                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField
                    error={
                      !!(homeworkForm.formik.touched.class && homeworkForm.formik.errors.class)
                    }
                  >
                    <CustomSelect
                      label="Class *"
                      options={homeworkForm.allClass}
                      disabled={!!homeworkForm.editData?.id}
                      value={homeworkForm.selectedClass?.id ?? ''}
                      labelKey="name"
                      valueKey="id"
                      onChange={(val) => {
                        homeworkForm.formik.setFieldValue('class', val);
                        homeworkForm.formik.setFieldValue('classId', val);
                        homeworkForm.formik.setFieldValue('divisions', []);
                        homeworkForm.formik.setFieldValue('subjectId', '');
                        homeworkForm.formik.setFieldValue('subject', '');
                        homeworkForm.formik.setFieldValue('chapter', '');
                        homeworkForm.formik.setFieldValue('chapterId', '');
                        homeworkForm.setSubjectSelectValue('');
                      }}
                      formControlProps={{ fullWidth: true, sx: { maxWidth: 'unset' } }}
                      error={
                        !!(homeworkForm.formik.touched.class && homeworkForm.formik.errors.class)
                      }
                      helperText={
                        (homeworkForm.formik.touched.class && homeworkForm.formik.errors.class) ||
                        ''
                      }
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField error={!!homeworkForm.divisionSelectionError}>
                    <CustomSelect
                      label="Division *"
                      labelKey="name"
                      valueKey="id"
                      multiple
                      disabled={!!homeworkForm.editData?.id}
                      options={homeworkForm.allDivision}
                      value={homeworkForm.formik.values.divisions.map((d) => d.divisionId)}
                      onChange={(val) => {
                        const selectedDivs = val as string[];
                        const existingDivs = homeworkForm.formik.values.divisions || [];
                        const selectedType = homeworkForm.activeHomeworkTypes.find(
                          (t: { id: string }) => t.id === homeworkForm.formik.values.homeworkTypeId
                        );
                        const defaultDueDays = selectedType?.defaultDueDays;

                        const newDivisions = selectedDivs.map((divId) => {
                          const existing = existingDivs.find((d) => d.divisionId === divId);
                          const publishDate = learningTaskNow();
                          return (
                            existing || {
                              divisionId: divId,
                              createdAt: dayjs(),
                              publishDate,
                              dueDate:
                                defaultDueDays !== undefined && defaultDueDays !== null
                                  ? publishDate.add(defaultDueDays, 'day')
                                  : null,
                            }
                          );
                        });

                        homeworkForm.formik.setFieldValue('divisions', newDivisions);
                      }}
                      formControlProps={{ fullWidth: true, sx: { maxWidth: 'unset' } }}
                      error={!!homeworkForm.divisionSelectionError}
                      helperText={homeworkForm.divisionSelectionError}
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField
                    error={
                      !!(homeworkForm.formik.touched.subject && homeworkForm.formik.errors.subject)
                    }
                  >
                    <CustomSelect
                      label="Subject *"
                      disabled={
                        !!homeworkForm.editData?.id ||
                        !homeworkForm.formik.values.divisions ||
                        homeworkForm.formik.values.divisions.length === 0
                      }
                      options={(() => {
                        const allOptions: { value: string; label: string }[] = [];
                        homeworkForm.subjectOptionsData?.data?.items?.forEach(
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
                      value={homeworkForm.subjectSelectValue}
                      labelKey="label"
                      valueKey="value"
                      isLoading={
                        homeworkForm.isSubjectOptionsLoading ||
                        homeworkForm.isSubjectOptionsFetching
                      }
                      onChange={(val) => {
                        const strVal = String(val);
                        // Extract the actual subjectId from composite key "assignmentId::subjectId"
                        const resolvedSubjectId = strVal.includes('::')
                          ? strVal.split('::')[1]
                          : strVal;
                        homeworkForm.setSubjectSelectValue(strVal);
                        homeworkForm.formik.setFieldValue('subjectId', resolvedSubjectId);
                        homeworkForm.formik.setFieldValue('subject', resolvedSubjectId);
                        homeworkForm.formik.setFieldValue('chapter', '');
                        homeworkForm.formik.setFieldValue('chapterId', '');
                      }}
                      formControlProps={{ fullWidth: true }}
                      error={
                        !!(
                          homeworkForm.formik.touched.subjectId &&
                          homeworkForm.formik.errors.subjectId
                        )
                      }
                      helperText={
                        (homeworkForm.formik.touched.subjectId &&
                          homeworkForm.formik.errors.subjectId) ||
                        ''
                      }
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField
                    error={
                      !!(
                        homeworkForm.formik.touched.chapterIds &&
                        homeworkForm.formik.errors.chapterIds
                      )
                    }
                  >
                    <Autocomplete
                      multiple
                      disableCloseOnSelect
                      options={
                        Array.isArray(homeworkForm.chapterResponse)
                          ? homeworkForm.chapterResponse
                          : homeworkForm.chapterResponse?.data?.items || []
                      }
                      disabled={
                        !(
                          homeworkForm.formik.values.subjectId || homeworkForm.formik.values.subject
                        )
                      }
                      loading={homeworkForm.isChapterLoading || homeworkForm.isChapterFetching}
                      value={(Array.isArray(homeworkForm.chapterResponse)
                        ? homeworkForm.chapterResponse
                        : homeworkForm.chapterResponse?.data?.items || []
                      ).filter((c: ChapterOption) =>
                        homeworkForm.formik.values.chapterIds?.includes(c.id)
                      )}
                      onChange={(event, newValue: ChapterOption[]) => {
                        const selectedIds = newValue.map((c: ChapterOption) => c.id);
                        homeworkForm.formik.setFieldValue('chapterIds', selectedIds);
                        homeworkForm.formik.setFieldValue('chapterId', selectedIds[0] || '');
                        homeworkForm.formik.setFieldValue(
                          'chapter',
                          newValue
                            .map((c: ChapterOption) => c.chapterName || c.name || '')
                            .join(', ')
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
                          label="Chapter"
                          error={
                            homeworkForm.formik.touched.chapterIds &&
                            Boolean(homeworkForm.formik.errors.chapterIds)
                          }
                          helperText={
                            (homeworkForm.formik.touched.chapterIds &&
                              homeworkForm.formik.errors.chapterIds) as string
                          }
                          size="small"
                          fullWidth
                        />
                      )}
                      slotProps={{
                        chip: {
                          size: 'small',
                          variant: 'soft',
                        },
                      }}
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField
                    error={
                      !!(homeworkForm.formik.touched.title && homeworkForm.formik.errors.title)
                    }
                  >
                    <LanguageInputField
                      fullWidth
                      label="Homework title *"
                      name="title"
                      size="small"
                      value={homeworkForm.formik.values.title}
                      onChange={(e) => {
                        const onlyLetters = e.target.value.replace(/[^A-Za-z0-9&()_\-\s]/g, '');
                        const capitalized = onlyLetters.replace(/\b\w/g, (c) => c.toUpperCase());
                        homeworkForm.formik.setFieldValue('title', capitalized);
                      }}
                      error={
                        homeworkForm.formik.touched.title &&
                        Boolean(homeworkForm.formik.errors.title)
                      }
                      helperText={
                        homeworkForm.formik.touched.title && homeworkForm.formik.errors.title
                      }
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <ShakingTextField
                    error={
                      !!(
                        homeworkForm.formik.touched.homeworkTypeId &&
                        homeworkForm.formik.errors.homeworkTypeId
                      )
                    }
                  >
                    <CustomSelect
                      label="Homework type *"
                      options={homeworkForm.activeHomeworkTypes}
                      labelKey="homeworkTypeName"
                      valueKey="id"
                      isLoading={
                        homeworkForm.isHomeworkTypeLoading || homeworkForm.isHomeworkTypeFetching
                      }
                      value={homeworkForm.formik.values.homeworkTypeId || ''}
                      onChange={(val) => {
                        homeworkForm.formik.setFieldValue('homeworkTypeId', val);
                        homeworkForm.setSelectedRubricTemplateId('');
                        const selectedType = homeworkForm.activeHomeworkTypes.find(
                          (t: { id: string }) => t.id === val
                        );
                        if (selectedType) {
                          if (
                            selectedType.defaultSubmissionType !== undefined &&
                            selectedType.defaultSubmissionType !== null
                          ) {
                            homeworkForm.formik.setFieldValue(
                              'submissionType',
                              selectedType.defaultSubmissionType
                            );
                          }
                          if (
                            selectedType.defaultDueDays !== undefined &&
                            selectedType.defaultDueDays !== null
                          ) {
                            const newDivisions = homeworkForm.formik.values.divisions.map((d) => {
                              const pubDate = d.publishDate
                                ? dayjs(d.publishDate)
                                : learningTaskNow();
                              return {
                                ...d,
                                dueDate: pubDate.add(selectedType.defaultDueDays, 'day'),
                              };
                            });
                            homeworkForm.formik.setFieldValue('divisions', newDivisions);
                          }
                        }
                      }}
                      formControlProps={{ fullWidth: true }}
                      error={
                        !!(
                          homeworkForm.formik.touched.homeworkTypeId &&
                          homeworkForm.formik.errors.homeworkTypeId
                        )
                      }
                      helperText={
                        (homeworkForm.formik.touched.homeworkTypeId &&
                          homeworkForm.formik.errors.homeworkTypeId) ||
                        ''
                      }
                    />
                  </ShakingTextField>

                  <CustomDialog
                    open={homeworkForm.homeworkTypeDialog.value}
                    handleClose={homeworkForm.homeworkTypeDialog.onFalse}
                    title="Add Homework Type"
                    hasForm={false}
                  >
                    <HomeworkTypeForm
                      onClose={homeworkForm.homeworkTypeDialog.onFalse}
                      editData={null}
                      open={homeworkForm.homeworkTypeDialog}
                    />
                  </CustomDialog>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <CustomSelect
                    label="Rubric template"
                    options={homeworkForm.rubricTemplates}
                    labelKey="title"
                    valueKey="id"
                    value={homeworkForm.selectedRubricTemplateId}
                    isLoading={
                      homeworkForm.isRubricTemplateFetching || homeworkForm.isHomeworkRubricFetching
                    }
                    onChange={(value) => homeworkForm.setSelectedRubricTemplateId(String(value))}
                    formControlProps={{ fullWidth: true, sx: { maxWidth: 'unset' } }}
                  />
                </Grid>
              </SectionCard>
            </Grid>

            {/* Description Section */}
            <Grid size={{ xs: 12 }}>
              <SectionCard
                title="Instructions & Attachments"
                icon={GlobalIcons.documentIcon}
                description="Provide clear task instructions and any reference files."
              >
                <Grid size={{ xs: 12 }}>
                  <ShakingTextField
                    error={
                      !!(
                        homeworkForm.formik.touched.description &&
                        homeworkForm.formik.errors.description
                      )
                    }
                  >
                    <FormLabel
                      component="div"
                      id="homework-instructions-label"
                      required
                      error={
                        !!(
                          homeworkForm.formik.touched.description &&
                          homeworkForm.formik.errors.description
                        )
                      }
                      sx={{ display: 'block', mb: 1, typography: 'body2' }}
                    >
                      Task instructions
                    </FormLabel>
                    <Editor
                      editorProps={{
                        attributes: {
                          'aria-label': 'Task instructions',
                          'aria-labelledby': 'homework-instructions-label',
                          'aria-required': 'true',
                        },
                      }}
                      value={homeworkForm.formik.values.description}
                      onChange={(value) => homeworkForm.formik.setFieldValue('description', value)}
                      placeholder="Write a clear description..."
                      error={
                        !!(
                          homeworkForm.formik.touched.description &&
                          homeworkForm.formik.errors.description
                        )
                      }
                      helperText={
                        (homeworkForm.formik.touched.description &&
                          homeworkForm.formik.errors.description) ||
                        ''
                      }
                    />
                  </ShakingTextField>
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <ReferenceFileUpload
                    value={homeworkForm.formik.values.attachments?.[0]}
                    upload={homeworkForm.referenceUpload}
                    disabled={homeworkForm.formik.isSubmitting}
                    onPreview={(file) => {
                      homeworkForm.setPreviewFileState(file);
                      const url =
                        file instanceof File
                          ? URL.createObjectURL(file)
                          : file.url || file.filePath || '';
                      homeworkForm.setPreviewDoc(url);
                    }}
                  />
                </Grid>
              </SectionCard>
            </Grid>

            {/* Schedule Homework Section */}
            {homeworkForm.formik.values.divisions.length > 0 && (
              <Grid size={{ xs: 12 }}>
                <SectionCard
                  title="Publish Settings"
                  icon={GlobalIcons.calendar}
                  description="Save as draft, publish now, or schedule visibility by division."
                >
                  <Grid container spacing={2} sx={{ width: '100%' }}>
                    {homeworkForm.formik.values.divisions.map((div, idx) => (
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
                                label={`Div ${homeworkForm.allDivision.find((d) => d.id === div.divisionId)?.name || ''}`}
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
                                    typeof homeworkForm.formik.errors.divisions?.[idx] ===
                                      'object' &&
                                    !!homeworkForm.formik.errors.divisions?.[idx]?.publishDate &&
                                    (!!homeworkForm.formik.touched.divisions?.[idx]?.publishDate ||
                                      homeworkForm.formik.submitCount > 0)
                                  }
                                >
                                  <DateTimePicker
                                    label="Publish date (IST) *"
                                    timezone={LEARNING_TASK_TIME_ZONE}
                                    academicMediumId={homeworkForm.medium?.id}
                                    standardId={
                                      homeworkForm.formik.values.classId ||
                                      homeworkForm.formik.values.class
                                    }
                                    divisionId={div.divisionId}
                                    blockedDayTypes={[]}
                                    format="DD/MM/YYYY HH:mm"
                                    minDate={dayjs(homeworkForm.currentYear?.startDate)}
                                    maxDate={dayjs(homeworkForm.currentYear?.endDate)}
                                    disablePast
                                    value={div.publishDate ? dayjs(div.publishDate) : null}
                                    onChange={(val) => {
                                      homeworkForm.formik.setFieldValue(
                                        `divisions[${idx}].publishDate`,
                                        val
                                      );
                                      const selectedType = homeworkForm.activeHomeworkTypes.find(
                                        (t: { id: string }) =>
                                          t.id === homeworkForm.formik.values.homeworkTypeId
                                      );
                                      if (
                                        val &&
                                        selectedType?.defaultDueDays !== undefined &&
                                        selectedType.defaultDueDays !== null
                                      ) {
                                        homeworkForm.formik.setFieldValue(
                                          `divisions[${idx}].dueDate`,
                                          dayjs(val).add(selectedType.defaultDueDays, 'day')
                                        );
                                      }
                                      homeworkForm.formik.validateField(
                                        `divisions[${idx}].publishDate`
                                      );
                                    }}
                                    ampm={false}
                                    helperText={
                                      typeof homeworkForm.formik.errors.divisions?.[idx] ===
                                        'object' &&
                                      homeworkForm.formik.errors.divisions?.[idx]?.publishDate &&
                                      (!!homeworkForm.formik.touched.divisions?.[idx]
                                        ?.publishDate ||
                                        homeworkForm.formik.submitCount > 0)
                                        ? homeworkForm.formik.errors.divisions?.[idx]?.publishDate
                                        : 'When to show this homework to students'
                                    }
                                    slotProps={{
                                      popper: homeworkSchedulePopper,
                                      textField: {
                                        fullWidth: true,
                                        size: 'small',
                                        error:
                                          typeof homeworkForm.formik.errors.divisions?.[idx] ===
                                            'object' &&
                                          !!homeworkForm.formik.errors.divisions?.[idx]
                                            ?.publishDate &&
                                          (!!homeworkForm.formik.touched.divisions?.[idx]
                                            ?.publishDate ||
                                            homeworkForm.formik.submitCount > 0),
                                      },
                                    }}
                                  />
                                </ShakingTextField>
                              </Grid>

                              <Grid size={{ xs: 12, md: 6 }}>
                                <ShakingTextField
                                  error={
                                    typeof homeworkForm.formik.errors.divisions?.[idx] ===
                                      'object' &&
                                    !!homeworkForm.formik.errors.divisions?.[idx]?.dueDate &&
                                    (!!homeworkForm.formik.touched.divisions?.[idx]?.dueDate ||
                                      homeworkForm.formik.submitCount > 0)
                                  }
                                >
                                  <DateTimePicker
                                    label="Due date (IST) *"
                                    timezone={LEARNING_TASK_TIME_ZONE}
                                    academicMediumId={homeworkForm.medium?.id}
                                    standardId={
                                      homeworkForm.formik.values.classId ||
                                      homeworkForm.formik.values.class
                                    }
                                    divisionId={div.divisionId}
                                    blockedDayTypes={homeworkDueBlockedDayTypes}
                                    format="DD/MM/YYYY HH:mm"
                                    minDate={dayjs(homeworkForm.currentYear?.startDate)}
                                    maxDate={dayjs(homeworkForm.currentYear?.endDate)}
                                    value={div.dueDate ? dayjs(div.dueDate) : null}
                                    onChange={(val) =>
                                      homeworkForm.formik.setFieldValue(
                                        `divisions[${idx}].dueDate`,
                                        val
                                      )
                                    }
                                    disabled={!div.publishDate}
                                    ampm={false}
                                    helperText={
                                      typeof homeworkForm.formik.errors.divisions?.[idx] ===
                                        'object' &&
                                      homeworkForm.formik.errors.divisions?.[idx]?.dueDate &&
                                      (!!homeworkForm.formik.touched.divisions?.[idx]?.dueDate ||
                                        homeworkForm.formik.submitCount > 0)
                                        ? homeworkForm.formik.errors.divisions?.[idx]?.dueDate
                                        : 'Must be after the publish date'
                                    }
                                    slotProps={{
                                      popper: homeworkSchedulePopper,
                                      textField: {
                                        fullWidth: true,
                                        size: 'small',
                                        error:
                                          typeof homeworkForm.formik.errors.divisions?.[idx] ===
                                            'object' &&
                                          !!homeworkForm.formik.errors.divisions?.[idx]?.dueDate &&
                                          (!!homeworkForm.formik.touched.divisions?.[idx]
                                            ?.dueDate ||
                                            homeworkForm.formik.submitCount > 0),
                                      },
                                    }}
                                  />
                                </ShakingTextField>
                              </Grid>
                            </Grid>
                          </Stack>
                        </Box>
                      </Grid>
                    ))}
                  </Grid>
                </SectionCard>
              </Grid>
            )}

            {/* Submission Type */}
            <Grid size={{ xs: 12 }}>
              <SectionCard
                title="Submission Settings"
                icon={GlobalIcons.upload}
                description="Choose how students submit this homework."
              >
                <Grid size={{ xs: 12 }}>
                  <FormControl
                    component="fieldset"
                    error={
                      !!(
                        homeworkForm.formik.touched.submissionType &&
                        homeworkForm.formik.errors.submissionType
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
                          description: 'For reading or verbal homework tasks.',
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
                            selected={homeworkForm.formik.values.submissionType === item.value}
                            onClick={() =>
                              homeworkForm.formik.setFieldValue('submissionType', item.value)
                            }
                          />
                        </Grid>
                      ))}
                    </Grid>
                    {homeworkForm.formik.touched.submissionType &&
                      homeworkForm.formik.errors.submissionType && (
                        <Typography variant="caption" color="error" sx={{ mt: 1, ml: 1 }}>
                          {homeworkForm.formik.errors.submissionType}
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
            disabled={homeworkForm.activeSubmitMode !== null}
            onClick={() => homeworkForm.onClose(null, false)}
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            size="small"
          >
            Cancel
          </Button>
          <LoadingButton
            disabled={
              (homeworkForm.activeSubmitMode !== null &&
                homeworkForm.activeSubmitMode !== 'draft') ||
              homeworkForm.referenceUpload.isUploading ||
              Boolean(homeworkForm.referenceUpload.error)
            }
            type="button"
            variant="contained"
            size="small"
            loading={homeworkForm.activeSubmitMode === 'draft'}
            startIcon={
              <Iconify
                icon={homeworkForm.editData ? GlobalIcons.edit : GlobalIcons.submit}
                width={18}
                height={18}
              />
            }
            onClick={() => homeworkForm.submitHomework('draft')}
          >
            {homeworkForm.editData ? 'Update draft' : 'Save draft'}
          </LoadingButton>
          {!homeworkForm.editData && (
            <LoadingButton
              disabled={
                homeworkForm.activeSubmitMode === 'draft' ||
                homeworkForm.referenceUpload.isUploading ||
                Boolean(homeworkForm.referenceUpload.error)
              }
              type="button"
              variant="contained"
              size="small"
              loading={
                homeworkForm.activeSubmitMode === 'publish' ||
                homeworkForm.activeSubmitMode === 'schedule'
              }
              startIcon={
                <Iconify
                  icon={
                    homeworkForm.shouldSchedule ? 'solar:calendar-mark-bold' : 'solar:upload-bold'
                  }
                />
              }
              onClick={() =>
                homeworkForm.submitHomework(homeworkForm.shouldSchedule ? 'schedule' : 'publish')
              }
            >
              {homeworkForm.shouldSchedule ? 'Schedule publish' : 'Publish now'}
            </LoadingButton>
          )}
          <DocumentPreviewDialog
            open={!!homeworkForm.previewDoc}
            onClose={() => homeworkForm.setPreviewDoc(null)}
            url={homeworkForm.previewDoc || ''}
            documentName={
              homeworkForm.previewFileState
                ? homeworkForm.previewFileState.name
                : 'Document Preview'
            }
          />
          <ConfirmDialog
            open={homeworkForm.overrideDialog.value}
            disableBackdropClick
            onClose={() => homeworkForm.resolveOverride(false)}
            icon="warning"
            title={
              homeworkForm.submitModeRef.current === 'publish'
                ? 'Publish homework with your settings?'
                : homeworkForm.submitModeRef.current === 'schedule'
                  ? 'Schedule homework with your settings?'
                  : 'Save homework with your settings?'
            }
            content="The due date or submission method differs from the homework type defaults. Your selected values will be used for this homework."
            cancelText="Keep editing"
            action={
              <Button
                type="button"
                variant="contained"
                color={homeworkForm.submitModeRef.current === 'publish' ? 'inherit' : 'warning'}
                size="small"
                startIcon={<Iconify icon={GlobalIcons.submit} />}
                onClick={() => homeworkForm.resolveOverride(true)}
              >
                {homeworkForm.submitModeRef.current === 'publish'
                  ? 'Publish'
                  : homeworkForm.submitModeRef.current === 'schedule'
                    ? 'Schedule homework'
                    : 'Save homework'}
              </Button>
            }
          />
        </Box>
      </Box>
    </BackPopUpChecked>
  );
};

export default HomeworkForm;

// export const SectionCard = ({ title, children }: { title: string; children: React.ReactNode }) => (
//   <Paper sx={{ p: 3 }} elevation={6}>
//     <Typography variant="h6" sx={{ mb: 2 }} color="primary.main">
//       {title}
//     </Typography>
//     <Grid container spacing={1}>
//       {children}
//     </Grid>
//   </Paper>
// );

export const TeacherListPopover = ({
  data,
  count,
}: {
  data: Record<string, string>[];
  count: number;
}) => (
  <CustomTooltip
    title={
      <Box sx={{ display: 'flex', flexDirection: 'column', p: 1, maxWidth: 230, borderRadius: 1 }}>
        {data.map((value) => (
          <Chip key={value.value} variant="soft" label={value.label} sx={{ mb: 1 }} size="small" />
        ))}
      </Box>
    }
    placement="bottom-start"
    arrow
  >
    <Chip label={`+${count}`} sx={{ ml: 0.5, cursor: 'pointer' }} size="small" variant="soft" />
  </CustomTooltip>
);
