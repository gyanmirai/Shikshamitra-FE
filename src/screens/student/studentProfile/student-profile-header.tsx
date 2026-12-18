import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { Board, Medium } from 'src/types/school';
import type { StudentRecordProfile } from 'src/redux/student/student-profile-types';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { Box, Paper, Stack, Typography } from '@mui/material';
import { formatStudentName } from 'src/utils/format-student-name';

import { StudentProfilePhotoAction } from './student-profile-photo-action';

export function StudentProfileHeader({
  student,
  grNumberAction,
  canViewPhoto,
  canChangePhoto,
}: {
  student: StudentRecordProfile;
  grNumberAction?: ReactNode;
  canViewPhoto: boolean;
  canChangePhoto: boolean;
}) {
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear);
  const board = currentYear?.boards?.find((item: Board) =>
    item.educationMediums?.some((medium: Medium) => medium.id === student.academicMediumId)
  );
  const name =
    formatStudentName(student.firstName, student.middleName, student.lastName) ||
    'Restricted student identity';
  const status = { 6: 'Active', 7: 'Inactive', 8: 'Left' }[student.status] ?? 'Unavailable';
  const hasPhoto =
    canViewPhoto &&
    student.recordsAccess !== 'Summary' &&
    !student.maskedFields?.includes('Identity')
      ? student.hasPhoto
      : false;
  const identity = [
    { label: 'Board', value: board?.name },
    { label: 'Medium', value: student.academicMediumName },
    { label: 'GR number', value: student.grNumber?.trim() || student.grNo },
    { label: 'Roll number', value: student.rollNo == null ? null : `Roll no. ${student.rollNo}` },
    {
      label: 'Class / Division',
      value: [student.standardName, student.divisionName].filter(Boolean).join(' · '),
    },
  ].filter(({ value }) => value != null && value !== '');

  return (
    <Paper
      component="section"
      aria-label="Student identity"
      variant="outlined"
      sx={{
        p: 1.5,
        flexShrink: 0,
        minWidth: 0,
        borderRadius: 2,
        display: 'grid',
        gridTemplateColumns: { xs: 'auto minmax(0, 1fr)', sm: 'auto minmax(0, 1fr) auto' },
        gap: 1,
        alignItems: 'center',
      }}
    >
      <StudentProfilePhotoAction
        key={student.studentId}
        studentId={student.studentId}
        hasPhoto={hasPhoto}
        name={name}
        initials={`${student.firstName?.[0] ?? ''}${student.lastName?.[0] ?? ''}`}
        canChangePhoto={canChangePhoto}
      />
      <Box sx={{ minWidth: 0 }}>
        <Typography component="h2" variant="h6" sx={{ overflowWrap: 'anywhere' }}>
          {name}
        </Typography>
        {identity.length > 0 && (
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            flexWrap="wrap"
            sx={{ typography: 'caption', color: 'text.secondary', rowGap: 0.25 }}
          >
            {identity.map(({ label, value }, index) => (
              <Box key={label} component="span" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                {index > 0 && (
                  <Box component="span" aria-hidden sx={{ mr: 1 }}>
                    ·
                  </Box>
                )}
                {value}
              </Box>
            ))}
          </Stack>
        )}
      </Box>
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        useFlexGap
        flexWrap="wrap"
        sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' }, justifyContent: { sm: 'flex-end' } }}
      >
        <Label color={student.status === 6 ? 'success' : 'default'}>{status}</Label>
        {grNumberAction}
      </Stack>
    </Paper>
  );
}
