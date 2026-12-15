import { useState, useEffect } from 'react';
import { StudentFeedback } from 'src/components/student-feedback';
import { Box, Stack, Button, Skeleton, Typography } from '@mui/material';
import { useGetStudentRecordPhotoPreviewQuery } from 'src/redux/student/records/student-record-changes-api';

export default function RecordPhotoPreview({ studentId, uri }: { studentId: string; uri: string }) {
  const match =
    /^\/api\/students\/records\/changes\/students\/([0-9a-f-]{36})\/photo-drafts\/([0-9a-f-]{36})$/i.exec(
      uri
    );
  const valid = Boolean(match && match[1].toLowerCase() === studentId.toLowerCase());
  const query = useGetStudentRecordPhotoPreviewQuery(
    { studentId, draftId: match?.[2] ?? '' },
    { skip: !valid }
  );
  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(null);
  useEffect(() => {
    const blob = query.currentData;
    if (!blob || query.isError) return undefined;
    const url = URL.createObjectURL(blob);
    setPreview({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [query.currentData, query.isError]);
  if (!valid)
    return (
      <StudentFeedback notificationKey="STU-0811" presentation="persistent" severity="error">
        The proposed photo preview is unavailable.
      </StudentFeedback>
    );
  return (
    <Stack spacing={1} role="group" aria-busy={query.isFetching} aria-label="Proposed student photo">
      <Typography variant="subtitle2">Proposed student photo</Typography>
      {query.isFetching && !query.currentData && (
        <Skeleton variant="rounded" width={180} height={180} />
      )}
      {query.isError && (
        <StudentFeedback
          notificationKey="STU-0812"
          presentation="toast"
          severity="error"
          toastAction={
            <Button color="inherit" onClick={() => query.refetch()}>
              Retry photo
            </Button>
          }
        >
          The proposed photo could not be opened with your current access.
        </StudentFeedback>
      )}
      {!query.isError && preview && preview.blob === query.currentData && (
        <Box
          component="img"
          src={preview.url}
          alt="Proposed student photograph for this change"
          sx={{
            width: 180,
            height: 180,
            objectFit: 'contain',
            bgcolor: 'background.neutral',
            borderRadius: 1,
          }}
        />
      )}
    </Stack>
  );
}
