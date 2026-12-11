'use client';

import type { StudentProfileContentProps } from './student-profile-view';

import { useGetStudentDiaryRemarksQuery } from 'src/redux/academicAPI/StudentDiaryApi/student-diary-api';
import { Alert, Box, Chip, Divider, Stack, Typography } from '@mui/material';
import { Label } from 'src/components/label';

const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleString() : '—';

export default function StudentDiaryHistory({ student }: StudentProfileContentProps) {
  const query = useGetStudentDiaryRemarksQuery({ studentId: student.studentId, skipCount: 0, maxResultCount: 100 });
  const remarks = query.currentData?.items ?? [];
  if (query.isError) return <Alert severity="error" action={<Chip label="Retry" clickable onClick={() => query.refetch()} />}>Student diary history could not be loaded.</Alert>;
  if (!query.isLoading && remarks.length === 0) return <Alert severity="info">No diary remarks have been recorded for this student.</Alert>;
  return <Stack spacing={1.5}>
    {query.isLoading && <Typography color="text.secondary">Loading diary history…</Typography>}
    {remarks.map((remark) => <Box key={remark.id} sx={{ p: 2, bgcolor: 'background.paper', borderRadius: 1.5, border: 1, borderColor: 'divider' }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        <Stack spacing={0.5}>
          <Typography variant="caption" color="text.secondary">{remark.subjectName || 'Class remark'} · {dateLabel(remark.creationTime)}</Typography>
          <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>{remark.text}</Typography>
        </Stack>
        {remark.isWithdrawn ? <Label color="warning">Withdrawn</Label> : <Label color={remark.isAcknowledged ? 'success' : 'warning'}>{remark.isAcknowledged ? 'Reviewed' : 'Awaiting review'}</Label>}
      </Stack>
      <Typography variant="caption" color="text.secondary">Posted by {remark.authorName || 'Staff'}</Typography>
      {(remark.acknowledgedAt || remark.parentComment) && <>
        <Divider sx={{ my: 1 }} />
        {remark.acknowledgedAt && <Typography variant="caption" display="block">Parent reviewed · {dateLabel(remark.acknowledgedAt)}</Typography>}
        {remark.parentComment && <Typography variant="body2" sx={{ mt: 0.75 }}><b>{remark.parentCommentByName || 'Parent'}:</b> {remark.parentComment}</Typography>}
      </>}
      {remark.isWithdrawn && remark.replacementRemarkId && <Typography variant="caption" color="text.secondary">Replacement remark is available in Student Diary.</Typography>}
    </Box>)}
    {query.currentData?.totalCount && query.currentData.totalCount > 100 ? <Alert severity="info">Showing the most recent 100 remarks.</Alert> : null}
  </Stack>;
}
