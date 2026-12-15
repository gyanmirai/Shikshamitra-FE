'use client';

import { useId } from 'react';
import Drawer from '@mui/material/Drawer';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CancelButton from 'src/components/cancel-button';
import { Box, Stack, Typography, IconButton } from '@mui/material';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { notificationRecordId } from 'src/redux/academic-notifications/delivery-adapters';

import { StatusBadge } from './LessonDiaryDetailFields';
import { LessonPlanDetailSection } from './LessonPlanDetailSection';
import { TeacherDiaryDetailSections } from './TeacherDiaryDetailSections';
import { TeacherDiaryNotificationActions } from './TeacherDiaryNotificationActions';

import type { LessonPlanRow, TeacherDiaryRow } from '../lessonPlanData';

type Props = {
  open: boolean;
  plan: LessonPlanRow | null;
  diary?: TeacherDiaryRow | null;
  onClose: () => void;
};

const LessonDiaryDetailsDrawer = ({ open, plan, diary, onClose }: Props) => {
  const titleId = useId();
  if (!plan) return null;

  const planStatus = plan.planStatus || plan.status || '';
  const diaryId =
    open && diary?.diaryStatus === 'Submitted' ? notificationRecordId(diary.id) : undefined;

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': titleId,
          sx: {
            width: { xs: '100%', md: 560 },
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
          },
        },
      }}
    >
      {/* Drawer Header */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 1.5,
          px: { xs: 2, sm: 3 },
          py: 2,
          flexShrink: 0,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Stack spacing={0.5} sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center">
            <Typography id={titleId} variant="h6">
              Lesson &amp; Diary Details
            </Typography>
            {planStatus && <StatusBadge label="Plan" value={planStatus} />}
            <StatusBadge label="Diary" value={diary ? diary.diaryStatus : 'Pending'} />
            <InfoTooltipIcon
              title="Compare the planned lesson with the teacher's recorded classroom activity."
              label="About lesson and diary details"
            />
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {[plan.subjectName, plan.chapterName, plan.topic].filter(Boolean).join(' · ')}
          </Typography>
        </Stack>

        <IconButton
          size="small"
          aria-label="Close lesson and diary details"
          onClick={onClose}
          sx={{ color: 'text.secondary' }}
        >
          <Iconify icon={GlobalIcons.cancel} />
        </IconButton>
      </Box>

      {/* Content wrapper with scrollbar */}
      <Scrollbar
        fillContent
        sx={{
          flex: 1,
          minHeight: 0,
          '& .simplebar-content': { p: 2 },
        }}
      >
        <Stack spacing={1.5}>
          <LessonPlanDetailSection plan={plan} />
          <TeacherDiaryDetailSections
            diary={diary}
            evidenceDiaryId={open ? diary?.id ?? plan.teacherDiaryId : undefined}
          />
        </Stack>
      </Scrollbar>

      {diaryId && (
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          flexWrap="wrap"
          justifyContent="flex-end"
          alignItems="center"
          sx={{
            px: { xs: 2, sm: 3 },
            py: 1.5,
            flexShrink: 0,
            borderTop: 1,
            borderColor: 'divider',
          }}
        >
          <TeacherDiaryNotificationActions
            key={diaryId}
            diaryId={diaryId}
            teacherName={plan.teacherName}
          />
          <CancelButton buttonText="Close" onClick={onClose} />
        </Stack>
      )}
    </Drawer>
  );
};

export default LessonDiaryDetailsDrawer;
