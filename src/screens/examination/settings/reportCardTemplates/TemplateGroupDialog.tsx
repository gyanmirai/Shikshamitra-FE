import type { ReactNode } from 'react';
import type { ReportCardTemplateSubject } from 'src/redux/academicAPI/ExaminationApi/examSetting/reportCardTemplateApi';

import { ValidationError } from 'yup';
import { useRef, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import SubmitButton from 'src/components/submit-button';
import { getIn, useFormik, yupToFormErrors } from 'formik';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { Box, Alert, Stack, Button, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { TemplateGroupFields } from './TemplateGroupFields';
import { draftSchema, type DraftGroup, type DraftValues } from './template-draft';

type Props = {
  title: 'Add Subject Group' | 'Edit Subject Group';
  group: DraftGroup;
  siblings: DraftGroup[];
  subjects: ReportCardTemplateSubject[];
  subjectNames: ReadonlyMap<string, string>;
  onApply: (group: DraftGroup) => Promise<void>;
  onClose: () => void;
  onDirtyChange: (dirty: boolean) => void;
  busy: boolean;
  formDisabled: boolean;
  restriction?: string;
  feedback?: ReactNode;
  requestNavigation: (proceed: () => void) => void;
};

export function TemplateGroupDialog({
  title,
  group,
  siblings,
  subjects,
  subjectNames,
  onApply,
  onClose,
  onDirtyChange,
  busy,
  formDisabled,
  restriction,
  feedback,
  requestNavigation,
}: Props) {
  const fields = useRef<HTMLDivElement>(null);
  const focusedSubmit = useRef(0);
  const formik = useFormik<DraftGroup>({
    initialValues: group,
    validate: (values) => {
      try {
        // Check the edited group last so duplicate names or subjects are reported on its fields.
        draftSchema(subjects).validateSync(
          { groups: [...siblings, values] },
          { abortEarly: false }
        );
        return {};
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error;
        return getIn(yupToFormErrors<DraftValues>(error), `groups[${siblings.length}]`) ?? {};
      }
    },
    onSubmit: (values) => onApply({ ...values, label: values.label.trim() }),
  });
  const { dirty, submitCount, isSubmitting, isValidating } = formik;
  const locked = busy || isSubmitting;

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (submitCount <= focusedSubmit.current || isSubmitting || isValidating) return;
    focusedSubmit.current = submitCount;
    fields.current
      ?.querySelector<HTMLElement>(
        '[aria-invalid="true"]:not([aria-hidden="true"]), [data-subject-error="true"] [role="combobox"]'
      )
      ?.focus();
  }, [submitCount, isSubmitting, isValidating]);

  const requestClose = () => {
    if (locked) return;
    if (dirty) requestNavigation(onClose);
    else onClose();
  };

  return (
    <CustomDialog
      open
      title={title}
      titleInfo="Submit saves this subject group to the class draft."
      handleClose={requestClose}
      disableClose={locked}
      guardUnsavedChanges={false}
      formProps={{
        noValidate: true,
        onSubmit: (event) => {
          event.preventDefault();
          if (!locked && !formDisabled) formik.handleSubmit();
        },
      }}
    >
      <DialogScrollContent>
        <Stack spacing={2}>
          {feedback}
          {restriction ? (
            <Alert severity="info">{restriction}</Alert>
          ) : (
            <FormBusyRegion busy={locked} showOverlay={false}>
              <Box ref={fields}>
                <TemplateGroupFields
                  formik={formik}
                  subjects={subjects}
                  subjectNames={subjectNames}
                  siblings={siblings}
                />
              </Box>
            </FormBusyRegion>
          )}
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        <Button
          type="button"
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          disabled={locked}
          onClick={requestClose}
        >
          {restriction ? 'Close' : 'Cancel'}
        </Button>
        {!restriction && <SubmitButton loading={isSubmitting} disabled={locked || formDisabled} />}
      </DialogActions>
    </CustomDialog>
  );
}
