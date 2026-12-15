import { Stack, TextField, Typography } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { AcademicArchiveDialog } from 'src/screens/academic/components/AcademicArchiveDialog';

import { SubjectDeleteDialog } from './SubjectDeleteDialog';

import type { ISubject } from '../type';

export interface SubjectDecisionDialogProps {
  archiveOpen: boolean;
  deleteOpen: boolean;
  onCloseArchive: () => void;
  onCloseDelete: () => void;
  isArchiveLoading: boolean;
  isDeleteLoading: boolean;
  selectedSubject: ISubject | null;
  setSelectedSubject: (value: ISubject | null) => void;
  currentMedium: { id: string };
  archiveReason: string;
  setArchiveReason: (value: string) => void;
  archiveSubject: (args: { academicMediumId: string; id?: string; body: { reason: string } }) => {
    unwrap: () => Promise<unknown>;
  };
  deleteSubject: (args: { academicMediumId: string; id: string }) => {
    unwrap: () => Promise<unknown>;
  };
}
export function SubjectDecisionDialogs({
  archiveOpen,
  deleteOpen,
  onCloseArchive,
  onCloseDelete,
  isArchiveLoading,
  isDeleteLoading,
  selectedSubject,
  setSelectedSubject,
  currentMedium,
  archiveReason,
  setArchiveReason,
  archiveSubject,
  deleteSubject,
}: SubjectDecisionDialogProps) {
  return (
    <>
      <AcademicArchiveDialog
        open={archiveOpen}
        onClose={() => {
          if (isArchiveLoading) return;
          setSelectedSubject(null);
          onCloseArchive();
        }}
        title="Archive Subject"
        titleInfo="After archiving, this subject is unavailable for new allocations and remains visible in existing records."
        loading={isArchiveLoading}
        content={
          <Stack spacing={2}>
            <Typography variant="body2">
              Archive <strong>{selectedSubject?.name}</strong>?
            </Typography>
            <TextField
              fullWidth
              multiline
              minRows={2}
              label="Reason for archiving"
              disabled={isArchiveLoading}
              value={archiveReason}
              onChange={(event) => setArchiveReason(event.target.value)}
            />
          </Stack>
        }
        onConfirm={async () => {
          if (!selectedSubject) return;
          try {
            await archiveSubject({
              academicMediumId: currentMedium.id,
              id: selectedSubject?.id,
              body: { reason: archiveReason },
            }).unwrap();
            shikshaMitraToast.success({ message: 'Subject archived successfully.' });
            onCloseArchive();
            setSelectedSubject(null);
          } catch (error: any) {
            shikshaMitraToast.error({
              message: error?.data?.message || 'Failed to archive subject.',
            });
          }
        }}
      />

      <SubjectDeleteDialog
        deleteOpen={deleteOpen}
        onCloseDelete={onCloseDelete}
        isDeleteLoading={isDeleteLoading}
        selectedSubject={selectedSubject}
        setSelectedSubject={setSelectedSubject}
        currentMedium={currentMedium}
        deleteSubject={deleteSubject}
      />
    </>
  );
}
