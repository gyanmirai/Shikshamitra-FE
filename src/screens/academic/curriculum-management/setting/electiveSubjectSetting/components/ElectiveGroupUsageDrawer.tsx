'use client';

import { useRouter } from 'src/routes/hooks';
import { Label } from 'src/components/label';
import { Stack, Skeleton, Typography } from '@mui/material';
import { academicPaths } from 'src/constants/academic-menu';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { RelatedRecordsRow } from '../../components/RelatedRecordsRow';
import { getSubjectMasterStatusLabel } from '../../subjectMasterStatus';
import { ElectiveGroupUsageDetails } from './ElectiveGroupUsageDetails';
import { RelatedRecordsCard } from '../../components/RelatedRecordsCard';
import { DependencyUsageCard } from '../../components/DependencyUsageCard';

import type { ElectiveGroupUsageDrawerProps } from './electiveGroupUsageTypes';

export default function ElectiveGroupUsageDrawer({
  open,
  onClose,
  selectedGroup,
  usageData,
  isLoading = false,
}: ElectiveGroupUsageDrawerProps) {
  const router = useRouter();
  const statusLabel = getSubjectMasterStatusLabel(selectedGroup?.status);
  const sourceSubjects = selectedGroup?.subjects?.length
    ? selectedGroup.subjects
    : usageData?.subjects || [];
  const subjects = sourceSubjects.map((subject) =>
    typeof subject === 'string' ? subject : subject.name
  );
  const classAllocations = usageData?.usage?.classAllocationsCount ?? 0;
  const studentSelections = usageData?.usage?.studentSelectionsCount ?? 0;
  const timetablePeriods = usageData?.usage?.timetablePeriodsCount ?? 0;
  const examSchedules = usageData?.usage?.examSchedulesCount ?? 0;
  const distribution = usageData?.usage?.subjectWiseStudentCount ?? [];
  const totalStudents =
    distribution.length > 0
      ? distribution.reduce((total, subject) => total + (subject.count || 0), 0)
      : studentSelections;
  const metrics = [
    { label: 'Subjects mapped', value: subjects.length },
    { label: 'Class allocations', value: classAllocations },
    { label: 'Student selections', value: studentSelections },
    { label: 'Timetable periods', value: timetablePeriods },
    { label: 'Exam schedules', value: examSchedules },
    { label: 'Total students', value: totalStudents },
  ];
  const shortcuts = usageData?.canDelete
    ? []
    : [
        {
          label: 'Class allocations',
          count: classAllocations,
          path: academicPaths.curriculum.subjectsAssignment,
        },
        { label: 'Timetable', count: timetablePeriods, path: academicPaths.timetable.management },
        { label: 'Examinations', count: examSchedules, path: academicPaths.examination.schedule },
      ].filter(({ count }) => count > 0);

  return (
    <CustomDialog
      open={open}
      handleClose={onClose}
      hasForm={false}
      guardUnsavedChanges={false}
      maxWidth="md"
      titleInfo="Saved elective group details, subject membership and current use across academic modules."
      title={
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          useFlexGap
          flexWrap="wrap"
          sx={{ minWidth: 0 }}
        >
          <Typography variant="h6" component="span" sx={{ overflowWrap: 'anywhere' }}>
            {selectedGroup?.name || 'Elective Group Details'}
          </Typography>
          <Label
            color={
              statusLabel === 'Active'
                ? 'success'
                : statusLabel === 'Archived'
                  ? 'warning'
                  : 'default'
            }
            variant="soft"
          >
            {statusLabel}
          </Label>
        </Stack>
      }
      paperProps={{ sx: { maxWidth: 640, width: '100%', maxHeight: '90vh', borderRadius: 2 } }}
    >
      <DialogScrollContent sx={{ bgcolor: 'background.neutral', p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          {isLoading ? (
            <Stack spacing={2} aria-busy="true" aria-label="Loading elective group details">
              {[140, 100, 120].map((height) => (
                <Skeleton key={height} variant="rounded" height={height} sx={{ borderRadius: 2 }} />
              ))}
            </Stack>
          ) : (
            <>
              <ElectiveGroupUsageDetails group={selectedGroup} />
              <DependencyUsageCard
                metrics={metrics}
                helpText="Counts show the subjects and academic records currently linked to this elective group."
              />
              <RelatedRecordsCard
                helpText="View the subjects in this group and open the academic modules that use it."
                shortcuts={shortcuts}
                onNavigate={(path) => {
                  onClose();
                  router.push(path);
                }}
              >
                {subjects.length > 0 ? (
                  <RelatedRecordsRow title="Subject Selection" labels={subjects} />
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ pt: 1 }}>
                    No subjects mapped to this group
                  </Typography>
                )}
              </RelatedRecordsCard>
            </>
          )}
        </Stack>
      </DialogScrollContent>
    </CustomDialog>
  );
}
