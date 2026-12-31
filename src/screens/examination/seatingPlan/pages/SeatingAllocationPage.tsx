'use client';

import { DndContext } from '@dnd-kit/core';
import { varAlpha } from 'src/theme/styles';
import { alpha } from '@mui/material/styles';
import CustomSelect from 'src/components/custom-select';
import SubmitButton from 'src/components/submit-button';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import {
  Box,
  Grid,
  Chip,
  Alert,
  Paper,
  Stack,
  Button,
  Skeleton,
  TextField,
  CircularProgress,
} from '@mui/material';

import { type Props } from './seating-page-props';
import { useSeatingAllocation } from './useSeatingAllocation';
import RoomSwitcher from '../components/workspace/RoomSwitcher';
import SeatLayoutCanvas from '../components/workspace/SeatLayoutCanvas';
import StudentQueuePanel from '../components/workspace/StudentQueuePanel';
import SeatInspectorPanel from '../components/workspace/SeatInspectorPanel';
import AllocationRuleDrawer from '../components/workspace/AllocationRuleDrawer';
import SeatingWorkspaceHeader from '../components/workspace/SeatingWorkspaceHeader';
import CreateSeatingPlanDialog from '../components/workspace/CreateSeatingPlanDialog';
import AllocationProgressSummary from '../components/workspace/AllocationProgressSummary';

import type { SeatingPlanSubject } from '../types';

export default function SeatingAllocationPage(props: Props) {
  const seatingAllocation = useSeatingAllocation(props);

  return (
    <DndContext sensors={seatingAllocation.sensors} onDragEnd={seatingAllocation.handleDragEnd}>
      <Box
        sx={{ display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}
        aria-busy={seatingAllocation.isSaving}
      >
        {seatingAllocation.isSaving && (
          <Box
            className="loading-overlay"
            role="status"
            aria-live="polite"
            sx={{
              position: 'absolute',
              inset: 0,
              zIndex: (theme) => theme.zIndex.modal + 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1.5,
              color: 'text.primary',
              bgcolor: (theme) => varAlpha(theme.vars.palette.background.paperChannel, 0.9),
              backdropFilter: 'blur(4px)',
              cursor: 'wait',
            }}
          >
            <CircularProgress size={40} color="primary" />
            <Box component="span" sx={{ typography: 'body2', fontWeight: 600 }}>
              Saving draft...
            </Box>
          </Box>
        )}

        <SeatingWorkspaceHeader
          examName={seatingAllocation.draft.examName}
          examTypeName={seatingAllocation.draft.examTypeName}
          standardName={seatingAllocation.draft.standardName}
          isDirty={seatingAllocation.draft.isDirty}
          isSaving={seatingAllocation.isSaving}
          isReadOnly={seatingAllocation.selectedPlanIsLocked}
          isPublished={seatingAllocation.isPublished}
          canAutoAllocate={
            !!seatingAllocation.activeRoom &&
            seatingAllocation.canAutoAllocate &&
            !seatingAllocation.selectedPlanIsLocked
          }
          canReset={!seatingAllocation.selectedPlanIsLocked && !seatingAllocation.isPublished}
          canExport={seatingAllocation.selectedPlanIsLocked && seatingAllocation.canPrint}
          canFinalize={
            seatingAllocation.workspaceCounters.pendingCount === 0 &&
            seatingAllocation.validation.blockers.length === 0
          }
          onBack={() => {
            if (seatingAllocation.onClose) {
              seatingAllocation.onClose();
              return;
            }
            seatingAllocation.router.push('/academic/seatallocation');
          }}
          onSaveDraft={seatingAllocation.handleSaveDraft}
          onAutoAllocate={() => seatingAllocation.setRulesOpen(true)}
          onReset={() => seatingAllocation.setResetConfirmOpen(true)}
          onReview={async () => {
            if (!seatingAllocation.selectedPlanIsLocked && seatingAllocation.draft.isDirty)
              await seatingAllocation.handleSaveDraft();
            const currentRoomIds =
              seatingAllocation.draft.roomIds.length > 0
                ? seatingAllocation.draft.roomIds
                : (seatingAllocation.roomsData?.items || [])
                    .map((r: { id: string; roomName?: string }) => r.id)
                    .filter(Boolean);
            if (seatingAllocation.onOpenReview) {
              seatingAllocation.onOpenReview({
                divisionId: seatingAllocation.division,
                roomIds: currentRoomIds,
                seatingPlanId: seatingAllocation.selectedPlanId,
              });
              return;
            }
            const roomIdsParam = currentRoomIds.join(',');
            seatingAllocation.router.push(
              `/academic/seatallocation/${seatingAllocation.examId}/review?divisionId=${seatingAllocation.division}&roomIds=${roomIdsParam}&seatingPlanId=${seatingAllocation.selectedPlanId}`
            );
          }}
          onExport={() => {
            const currentRoomIds =
              seatingAllocation.draft.roomIds.length > 0
                ? seatingAllocation.draft.roomIds
                : (seatingAllocation.roomsData?.items || [])
                    .map((r: { id: string; roomName?: string }) => r.id)
                    .filter(Boolean);
            if (seatingAllocation.onOpenReview) {
              seatingAllocation.onOpenReview({
                divisionId: seatingAllocation.division,
                roomIds: currentRoomIds,
                seatingPlanId: seatingAllocation.selectedPlanId,
              });
              return;
            }
            seatingAllocation.router.push(
              `/academic/seatallocation/${seatingAllocation.examId}/review?divisionId=${seatingAllocation.division}&roomIds=${currentRoomIds.join(',')}&seatingPlanId=${seatingAllocation.selectedPlanId}`
            );
          }}
          onUndo={seatingAllocation.actions.undo}
          onRedo={seatingAllocation.actions.redo}
          canUndo={seatingAllocation.canUndo && !seatingAllocation.selectedPlanIsLocked}
          canRedo={seatingAllocation.canRedo && !seatingAllocation.selectedPlanIsLocked}
        />

        {seatingAllocation.isInitialLoading ? (
          <Stack spacing={1} sx={{ flex: 1, p: 2 }}>
            {/* Progress summary skeleton */}
            <Skeleton variant="rounded" height={60} sx={{ borderRadius: 1 }} />
            {/* Filter bar skeleton */}
            <Skeleton variant="rounded" height={52} sx={{ borderRadius: 1 }} />
            {/* Three-panel workspace skeleton */}
            <Grid container spacing={1} sx={{ flex: 1, minHeight: 0 }}>
              {/* Left panel: Student queue */}
              <Grid size={2.75}>
                <Stack spacing={1} sx={{ p: 1 }}>
                  <Skeleton variant="rounded" height={36} sx={{ borderRadius: 1 }} />
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <Stack key={i} direction="row" alignItems="center" spacing={1} sx={{ p: 1 }}>
                      <Skeleton variant="circular" width={28} height={28} />
                      <Stack spacing={0.5} sx={{ flex: 1 }}>
                        <Skeleton variant="text" width="70%" sx={{ height: 14 }} />
                        <Skeleton variant="text" width="40%" sx={{ height: 12 }} />
                      </Stack>
                    </Stack>
                  ))}
                </Stack>
              </Grid>
              {/* Center panel: Seat layout grid */}
              <Grid size={7}>
                <Stack spacing={1.5} sx={{ p: 1 }}>
                  <Skeleton variant="rounded" height={36} sx={{ borderRadius: 1 }} />
                  <Grid container spacing={1.5}>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                      // eslint-disable-next-line react/no-array-index-key
                      <Grid key={i} size={{ xs: 6, sm: 4, md: 3 }}>
                        <Skeleton variant="rounded" height={72} sx={{ borderRadius: 1 }} />
                      </Grid>
                    ))}
                  </Grid>
                </Stack>
              </Grid>
              {/* Right panel: Inspector */}
              <Grid size={2.25}>
                <Stack spacing={1} sx={{ p: 1.5 }}>
                  <Skeleton variant="rounded" height={28} sx={{ borderRadius: 1 }} />
                  {[1, 2, 3].map((i) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <Skeleton key={i} variant="rounded" height={48} sx={{ borderRadius: 1 }} />
                  ))}
                </Stack>
              </Grid>
            </Grid>
          </Stack>
        ) : (
          <>
            {seatingAllocation.isPlanDraftDataLoading || seatingAllocation.isScopesDataLoading ? (
              <Skeleton variant="rounded" height={60} sx={{ mx: 2, mt: 1, borderRadius: 1 }} />
            ) : (
              <AllocationProgressSummary
                totalStudents={seatingAllocation.workspaceCounters.totalStudents}
                allocatedCount={seatingAllocation.workspaceCounters.allocatedCount}
                pendingCount={seatingAllocation.workspaceCounters.pendingCount}
                emptySeats={seatingAllocation.emptySeats}
                roomsUsed={seatingAllocation.workspaceDraft.rooms.length}
                utilization={seatingAllocation.overallUtilization}
                conflicts={seatingAllocation.validation.blockers.length}
                progress={seatingAllocation.workspaceCounters.allocationProgress}
              />
            )}

            <Paper sx={{ mx: 2, mt: 1, p: 1, boxShadow: 'var(--shadows-2)' }}>
              <Stack
                direction={{ xs: 'column', md: 'row' }}
                spacing={1}
                alignItems={{ xs: 'stretch', md: 'center' }}
                flexWrap="wrap"
              >
                {/* Seating Plan Select with built-in skeleton */}
                <CustomSelect
                  options={seatingAllocation.seatingPlanOptions}
                  label="Seating Plan"
                  value={seatingAllocation.selectedPlanId}
                  onChange={(val) => seatingAllocation.setSelectedPlanId(val as string)}
                  labelKey="name"
                  valueKey="seatingPlanId"
                  isLoading={seatingAllocation.isScopesDataLoading}
                  formControlProps={{ sx: { minWidth: 200 } }}
                />
                {/* Division Select with built-in skeleton */}
                <CustomSelect
                  options={seatingAllocation.divisionsData?.items || []}
                  label="Division"
                  value={seatingAllocation.division}
                  onChange={(val) => {
                    seatingAllocation.setDivision(val as string);
                    seatingAllocation.setActiveRoomId('');
                  }}
                  labelKey="name"
                  valueKey="id"
                  isLoading={seatingAllocation.isDivisionsDataLoading}
                  formControlProps={{ sx: { minWidth: 160 } }}
                />
                {/* Room Select with built-in skeleton */}
                <CustomSelect
                  options={seatingAllocation.roomsData?.items || []}
                  label="Room"
                  value={seatingAllocation.activeRoomId}
                  onChange={(val) => val && seatingAllocation.setActiveRoomId(val as string)}
                  labelKey="roomName"
                  valueKey="id"
                  isLoading={seatingAllocation.isRoomsDataLoading}
                  formControlProps={{ sx: { minWidth: 160 } }}
                  disabled={!seatingAllocation.division || seatingAllocation.isRoomsDataLoading}
                />
                <TextField
                  label="Subject"
                  size="small"
                  value={
                    seatingAllocation.selectedScope?.subjects
                      ?.map((subject: SeatingPlanSubject) => subject.subjectName)
                      .join(', ') || 'No subjects selected'
                  }
                  slotProps={{
                    input: { readOnly: true },
                    htmlInput: { 'aria-label': 'Allocated subjects' },
                  }}
                  sx={{ flex: 1, minWidth: 180 }}
                />
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => seatingAllocation.setScopeDialogOpen(true)}
                  disabled={seatingAllocation.selectedPlanIsLocked}
                >
                  Selected Subjects
                </Button>
                <SubmitButton
                  variant="outlined"
                  buttonText="Subject Wise"
                  loading={seatingAllocation.isSavingScope}
                  onClick={seatingAllocation.handleCreateIndividualScopes}
                  disabled={
                    seatingAllocation.isSavingScope || seatingAllocation.selectedPlanIsLocked
                  }
                  type="button"
                  sx={{
                    ...(seatingAllocation.isSubjectWiseActive && {
                      bgcolor: 'primary.lighter',
                      borderColor: 'primary.main',
                      color: 'primary.darker',
                      fontWeight: 600,
                      '&:hover': {
                        bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16),
                        borderColor: 'primary.dark',
                      },
                    }),
                  }}
                />
              </Stack>
              {(seatingAllocation.selectedPlanIsLocked ||
                seatingAllocation.selectedPlanHasAllocations ||
                seatingAllocation.allSubjectPlanWithAllocations) && (
                <Stack spacing={1} sx={{ mt: 1 }}>
                  {seatingAllocation.selectedPlanIsLocked && (
                    <Alert severity="warning">
                      This seating plan is finalized. Unlock it before changing seats, rooms, rules,
                      or subjects.
                    </Alert>
                  )}
                  {!seatingAllocation.selectedPlanIsLocked &&
                    seatingAllocation.selectedPlanHasAllocations && (
                      <Alert severity="info">
                        This plan already has allocations. Remove allocations before changing its
                        subject scope.
                      </Alert>
                    )}
                  {!seatingAllocation.selectedPlanIsLocked &&
                    seatingAllocation.selectedScope?.scopeType !== 0 &&
                    seatingAllocation.allSubjectPlanWithAllocations &&
                    seatingAllocation.allSubjectPlanWithAllocations.seatingPlanId !==
                      seatingAllocation.selectedPlanId && (
                      <Alert severity="warning">
                        The all-subject plan already has allocations. Review validation before
                        finalizing this subject plan.
                      </Alert>
                    )}
                </Stack>
              )}
            </Paper>

            {seatingAllocation.workspaceDraft.rooms.length > 0 && (
              <RoomSwitcher
                rooms={seatingAllocation.workspaceRoomUtilization}
                activeRoomId={seatingAllocation.activeRoomId}
                onSwitch={seatingAllocation.setActiveRoomId}
              />
            )}

            <Grid container spacing={1} sx={{ flex: 1, minHeight: 0, p: 1 }}>
              {/* Left Panel: Student Queue */}
              <Grid size={2.75} sx={{ height: '100%' }}>
                <Paper elevation={2} sx={{ p: 1, height: '100%' }}>
                  <StudentQueuePanel
                    students={seatingAllocation.draft.students}
                    assignments={seatingAllocation.draft.assignments}
                    excludedStudentIds={seatingAllocation.draft.excludedStudentIds}
                    conflictStudentIds={seatingAllocation.conflictStudentIds}
                    multiSelectedIds={seatingAllocation.multiSelectedIds}
                    isLoading={seatingAllocation.isStudentsDataLoading}
                    onToggleMultiSelect={(id) =>
                      seatingAllocation.setMultiSelectedIds((prev) => {
                        if (seatingAllocation.selectedPlanIsLocked) return prev;
                        const next = new Set(prev);
                        if (next.has(id)) next.delete(id);
                        else next.add(id);
                        return next;
                      })
                    }
                    onSelectAll={(ids) => {
                      if (seatingAllocation.selectedPlanIsLocked) return;
                      seatingAllocation.setMultiSelectedIds(new Set(ids));
                    }}
                    onDeselectAll={() => {
                      if (seatingAllocation.selectedPlanIsLocked) return;
                      seatingAllocation.setMultiSelectedIds(new Set());
                    }}
                    onBulkAllocateSequential={seatingAllocation.handleBulkAllocateSequential}
                    onBulkExclude={(ids) => {
                      if (seatingAllocation.selectedPlanIsLocked) return;
                      seatingAllocation.actions.excludeStudents(ids);
                      seatingAllocation.setMultiSelectedIds(new Set());
                      shikshaMitraToast.success({
                        message: `${ids.length} student${ids.length > 1 ? 's' : ''} excluded from seating plan.`,
                      });
                    }}
                    onBulkInclude={(ids) => {
                      if (seatingAllocation.selectedPlanIsLocked) return;
                      seatingAllocation.actions.includeStudents(ids);
                      seatingAllocation.setMultiSelectedIds(new Set());
                      shikshaMitraToast.success({
                        message: `${ids.length} student${ids.length > 1 ? 's' : ''} re-included in seating plan.`,
                      });
                    }}
                    isReadOnly={seatingAllocation.selectedPlanIsLocked}
                  />
                </Paper>
              </Grid>

              {/* Center Panel: Seat Layout Canvas */}
              <Grid size={7} sx={{ height: '100%' }}>
                <Paper elevation={2} sx={{ p: 1, height: '100%' }}>
                  {seatingAllocation.isSeatLayoutDataLoading ? (
                    <Box
                      sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1.5,
                        p: 2,
                        height: '100%',
                      }}
                    >
                      <Skeleton variant="rounded" height={36} />
                      <Grid container spacing={1.5} sx={{ flex: 1 }}>
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                          <Grid key={i} size={{ xs: 6, sm: 4, md: 3 }}>
                            <Skeleton variant="rounded" height={72} />
                          </Grid>
                        ))}
                      </Grid>
                    </Box>
                  ) : !seatingAllocation.activeRoom ? (
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '100%',
                      }}
                    >
                      <Chip label="Select a division and add a room to begin" variant="outlined" />
                    </Box>
                  ) : (
                    <SeatLayoutCanvas
                      room={seatingAllocation.activeRoom}
                      assignments={seatingAllocation.draft.assignments}
                      studentsById={seatingAllocation.studentsById}
                      conflictSeatIds={seatingAllocation.conflictSeatIds}
                      onAssign={seatingAllocation.actions.assignStudent}
                      onUnassign={seatingAllocation.actions.unassignStudent}
                      onToggleReserve={(roomId, seat) =>
                        seatingAllocation.handleToggleReserveSeat(roomId, seat.seatNumber)
                      }
                      isReadOnly={seatingAllocation.selectedPlanIsLocked}
                    />
                  )}
                </Paper>
              </Grid>

              {/* Right Panel: Seat Inspector / Rules */}
              <Grid size={2.25} sx={{ height: '100%' }}>
                <Paper elevation={2} sx={{ height: '100%' }}>
                  <SeatInspectorPanel
                    blockers={seatingAllocation.validation.blockers}
                    warnings={seatingAllocation.validation.warnings}
                    isLoading={
                      seatingAllocation.isPlanDraftDataLoading ||
                      seatingAllocation.isScopesDataLoading
                    }
                    onOpenRules={() => seatingAllocation.setRulesOpen(true)}
                  />
                </Paper>
              </Grid>
            </Grid>
          </>
        )}

        <AllocationRuleDrawer
          open={seatingAllocation.rulesOpen}
          rules={seatingAllocation.draft.allocationRules}
          onClose={() => seatingAllocation.setRulesOpen(false)}
          onPreview={(rules) => {
            if (seatingAllocation.selectedPlanIsLocked) {
              return {
                totalStudents: seatingAllocation.workspaceCounters.totalStudents,
                allocated: seatingAllocation.workspaceCounters.allocatedCount,
                roomsUsed: seatingAllocation.workspaceDraft.rooms.length,
                remaining: seatingAllocation.workspaceCounters.pendingCount,
                emptySeats: seatingAllocation.emptySeats,
                utilization: seatingAllocation.overallUtilization,
              };
            }
            return seatingAllocation.handleAutoAllocatePreview(rules);
          }}
          onApply={seatingAllocation.applyAutoAllocate}
          onCancelPreview={() => {}}
        />

        {/* Scope Creation Dialog */}
        <CreateSeatingPlanDialog
          open={seatingAllocation.scopeDialogOpen}
          onClose={() => seatingAllocation.setScopeDialogOpen(false)}
          availableSubjects={seatingAllocation.scopesData?.availableSubjects || []}
          subjectWiseSubjectOwners={seatingAllocation.subjectWiseSubjectOwners}
          allSubjectPlanWithAllocations={seatingAllocation.allSubjectPlanWithAllocations}
          isSaving={seatingAllocation.isSavingScope}
          onSubmit={seatingAllocation.handleCreatePlanScope}
          initialPlanName={seatingAllocation.scopeName}
          initialSubjectIds={seatingAllocation.scopeSubjectIds}
        />

        {/* Reset Confirmation Dialog */}
        <ConfirmDialog
          open={seatingAllocation.resetConfirmOpen}
          onClose={() => seatingAllocation.setResetConfirmOpen(false)}
          title="Reset Seating Plan"
          content="Are you sure you want to reset the seating plan? All assigned seats in the workspace will be cleared and the plan will return to All Subjects. You can click 'Save Draft' to save your changes."
          icon="warning"
          action={
            <Button
              variant="contained"
              color="error"
              size="small"
              onClick={seatingAllocation.handleConfirmReset}
            >
              Reset
            </Button>
          }
        />
      </Box>
    </DndContext>
  );
}
