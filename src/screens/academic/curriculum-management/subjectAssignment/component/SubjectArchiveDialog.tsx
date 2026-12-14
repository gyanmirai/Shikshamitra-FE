import React from 'react';
import { AcademicArchiveDialog } from 'src/screens/academic/components/AcademicArchiveDialog';

import { getSubjectDisplayLabel } from '../utils/getSubjectDisplayLabel';

import type { ISubjectFormValues } from './type';

interface SubjectArchiveDialogProps {
  open: boolean;
  isLoading: boolean;
  selectedSubject: ISubjectFormValues | null;
  onClose: () => void;
  onConfirm: () => void;
}

const SubjectArchiveDialog = ({
  open,
  isLoading,
  selectedSubject,
  onClose,
  onConfirm,
}: SubjectArchiveDialogProps) => {
  const subjectLabel = getSubjectDisplayLabel(selectedSubject);

  return (
    <AcademicArchiveDialog
      open={open}
      onClose={onClose}
      title="Archive Subject"
      titleInfo="After archiving, this subject is unavailable for timetable, homework, and exam setup. Existing records are preserved, and you can restore the subject later."
      content={
        <>
          Archive <strong>{subjectLabel}</strong>?
        </>
      }
      loading={isLoading}
      onConfirm={onConfirm}
    />
  );
};

export default React.memo(SubjectArchiveDialog);
