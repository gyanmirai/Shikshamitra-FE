'use client';

import type { Dayjs } from 'dayjs';

import Button from '@mui/material/Button';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { Alert, Stack, Typography, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { InlineLessonPlanFields } from './InlineLessonPlanFields';
import { useInlineLessonPlanForm } from '../../hooks/use-inline-lesson-plan-form';

import type { LessonPlanRow } from '../../lessonPlanData';
import type { LessonFormState } from '../AddLessonPlanModal';
import type { InlineLessonPlanContext } from '../../inlineLessonPlanForm';

type Props = {
  context: InlineLessonPlanContext;
  selectedDate: Dayjs;
  lessonPlans: LessonPlanRow[];
  onCancel: () => void;
  onSave: (form: LessonFormState, submitAfterSave: boolean) => void | Promise<void>;
};

export function InlineLessonPlanForm({
  context,
  selectedDate,
  lessonPlans,
  onCancel,
  onSave,
}: Props) {
  const {
    formik,
    completion,
    formError,
    errorRef,
    chapterInputRef,
    topicInputRef,
    chapterOptions,
    isLoadingChapters,
    handleChapterChange,
    handleSubmit,
  } = useInlineLessonPlanForm({
    context,
    selectedDate,
    lessonPlans,
    onSave,
    onCreated: onCancel,
  });

  const { requestNavigation, confirmation } = useUnsavedNavigation(formik.dirty, {
    guardContextChanges: true,
    blockNavigation: formik.isSubmitting,
    onNavigationApproved: onCancel,
  });
  const requestClose = () => requestNavigation(() => {});
  const className = [context.standardName, context.divisionName].filter(Boolean).join(' - ');

  return (
    <>
      <CustomDialog
        open
        title="Create Lesson Plan"
        titleInfo="Choose a chapter and topic, then submit the plan for approval."
        handleClose={requestClose}
        guardUnsavedChanges={false}
        disableClose={formik.isSubmitting}
        maxWidth="sm"
        formProps={{ noValidate: true, onSubmit: handleSubmit }}
      >
        <DialogScrollContent>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              {[
                context.subjectName,
                className,
                context.periodName,
                selectedDate.format('DD MMM YYYY'),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
            {formError && (
              <Alert ref={errorRef} tabIndex={-1} severity="error">
                {formError}
              </Alert>
            )}
            <FormSectionCard title="Lesson Content" icon={GlobalIcons.notebook}>
              <InlineLessonPlanFields
                formik={formik}
                completion={completion}
                chapterOptions={chapterOptions}
                chapterInputRef={chapterInputRef}
                topicInputRef={topicInputRef}
                isLoadingChapters={isLoadingChapters}
                onChapterChange={handleChapterChange}
              />
            </FormSectionCard>
          </Stack>
        </DialogScrollContent>
        <DialogActions>
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={requestClose}
            disabled={formik.isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="small"
            variant="contained"
            loading={formik.isSubmitting}
            disabled={completion.loading || Boolean(completion.error)}
            startIcon={<Iconify icon={GlobalIcons.submit} />}
          >
            Submit
          </Button>
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}
