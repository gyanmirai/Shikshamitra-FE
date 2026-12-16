'use client';

import type { Dayjs } from 'dayjs';
import type { LessonLogPeriod, LessonLogDetails } from 'src/redux/academicAPI/CurriculumManagementApi/LessonPlanApi/lesson-log-api';

import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { EmptyContent } from 'src/components/empty-content';
import { Card, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import {
  useSaveLessonLogMutation, getLessonLogRefreshReason, useGetMyLessonLogPeriodsQuery,
} from 'src/redux/academicAPI/CurriculumManagementApi/LessonPlanApi/lesson-log-api';

import { LessonLogDialog } from './LessonLogDialog';
import { LessonLogPeriodList } from './LessonLogPeriodList';
import { DayHeaderNavigator } from './timeline/DayHeaderNavigator';

const recoveryMessages = {
  alreadySaved: 'A lesson log already exists for this period.',
  periodChanged: 'The timetable changed. Select the period again from the updated schedule.',
  periodNotEnded: 'This period has yet to end. Refresh the schedule after it ends to log the lesson.',
};

type Props = {
  academicYearId?: string;
  academicMediumId?: string;
  canAdd: boolean;
  selectedDate: Dayjs;
  onDateChange: (date: Dayjs) => void;
  navigate?: (href: string) => void;
};

export function LessonLogsTab({ academicYearId, academicMediumId, canAdd, selectedDate, onDateChange, navigate }: Props) {
  const [selectedPeriod, setSelectedPeriod] = useState<LessonLogPeriod | null>(null);
  const [notice, setNotice] = useState<string>();
  const savePending = useRef(false);
  const scope = academicYearId && academicMediumId ? { academicYearId, academicMediumId } : null;
  const date = selectedDate.format('YYYY-MM-DD');
  const query = useGetMyLessonLogPeriodsQuery({
    date,
    academicYearId: academicYearId ?? '',
    academicMediumId: academicMediumId ?? '',
  }, { skip: !scope, refetchOnMountOrArgChange: true });
  const [saveLessonLog] = useSaveLessonLogMutation();
  const denied = query.error && 'status' in query.error && query.error.status === 403;

  const save = async (details: LessonLogDetails) => {
    if (!scope || !selectedPeriod || !canAdd) return 'Your current access does not allow saving this lesson log.';
    if (savePending.current) return undefined;
    savePending.current = true;
    try {
      await saveLessonLog({ ...scope, ...details, periodKey: selectedPeriod.key }).unwrap();
      setSelectedPeriod(null);
      shikshaMitraToast.success({ message: 'Lesson log saved.' });
    } catch (error) {
      const reason = getLessonLogRefreshReason(error);
      if (reason) {
        setSelectedPeriod(null);
        setNotice(recoveryMessages[reason]);
      } else if (error && typeof error === 'object' && 'status' in error && error.status === 403) {
        return 'Ask your school administrator to check your access to save lesson logs.';
      } else {
        return 'Could not save the lesson log. Submit again to retry.';
      }
    } finally {
      savePending.current = false;
    }
    return undefined;
  };

  return (
    <Card sx={{ p: { xs: 1.25, sm: 2 } }}>
      <DayHeaderNavigator
        selectedDate={selectedDate}
        onChangeDate={(day) => {
          setNotice(undefined);
          onDateChange(day);
        }}
      />
      <Stack spacing={1.5} aria-busy={query.isFetching}>
        {notice && <Alert severity="info" onClose={() => setNotice(undefined)}>{notice}</Alert>}
        {!scope ? (
          <Alert severity="info">Select an academic year and medium to see your periods.</Alert>
        ) : query.isError ? (
          <Alert
            severity="error"
            action={<Button size="small" color="inherit" onClick={() => query.refetch()}>Retry</Button>}
          >
            {denied
              ? 'Ask your school administrator to check your Lesson Plan access and active staff profile.'
              : 'Could not load your periods. Try again.'}
          </Alert>
        ) : !query.currentData ? (
          <Stack spacing={1} role="status" aria-label="Loading teaching periods">
            {[1, 2, 3].map((row) => <Skeleton key={row} variant="rounded" height={62} />)}
          </Stack>
        ) : query.currentData.periods.length ? (
          <>
            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
              <Typography variant="body2" color="text.secondary">School time</Typography>
              <Button
                variant="outlined" color="inherit" loading={query.isFetching}
                startIcon={<Iconify icon={GlobalIcons.refresh} />}
                onClick={() => query.refetch()}
              >
                Refresh
              </Button>
            </Stack>
            <LessonLogPeriodList periods={query.currentData.periods} canAdd={canAdd} refreshing={query.isFetching} onLog={(period) => {
              setNotice(undefined);
              setSelectedPeriod(period);
            }} />
          </>
        ) : (
          <EmptyContent title="No teaching periods" description="Choose another date to check your timetable." />
        )}
      </Stack>
      {selectedPeriod && canAdd && (
        <LessonLogDialog period={selectedPeriod} onClose={() => setSelectedPeriod(null)} onSave={save} navigate={navigate} />
      )}
    </Card>
  );
}
