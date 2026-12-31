'use client';

import type { LabelColor } from 'src/components/label';

import React from 'react';
import { LoadingButton } from '@mui/lab';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CustomSelect from 'src/components/custom-select';
import CancelButton from 'src/components/cancel-button';
import SubmitButton from 'src/components/submit-button';
import CustomTooltip from 'src/components/custom-tooltip';
import { EmptyContent } from 'src/components/empty-content';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  GradeEntryWorkflowStatusColor,
  GradeEntryWorkflowStatusLabel,
} from 'src/enums/grade-entry-status';
import {
  Box,
  Card,
  List,
  Chip,
  Paper,
  Stack,
  Alert,
  Button,
  ListItem,
  TextField,
  Typography,
  Autocomplete,
  ListItemText,
  DialogActions,
} from '@mui/material';

import { useGradeEntry } from './useGradeEntry';
import AssignGrade from './components/assignGradeForm';
import GradeEntryTable from './components/GradeEntryTable';
import { type GradeEntryProps } from './grade-entry-props';
import { GradeEntryInsights } from './components/GradeEntryInsights';
import { BulkGradeEntryToolbar } from './components/BulkGradeEntryToolbar';
import { GradeEntryReviewDialog } from './components/GradeEntryReviewDialog';
import { GradeEntryToolbarActions } from './components/GradeEntryToolbarActions';
import { ImportMarksPreviewDialog } from './components/ImportMarksPreviewDialog';

const GradeEntry = (props: GradeEntryProps) => {
  const gradeEntry = useGradeEntry(props);

  return (
    <Box
      sx={{ display: 'flex', flexDirection: 'column', height: { xs: 'auto', md: 1 }, minHeight: 0 }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        <CustomBreadcrumbs
          sx={{ mb: 1, flexShrink: 0 }}
          heading="Grade Entry"
          description={
            <Box sx={{ p: 1.5, maxWidth: 350 }}>
              <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                Grade Entry Workflow
              </Typography>
              <Box component="ol" sx={{ m: 0, pl: 2.5, '& li': { mb: 0.5 } }}>
                <Typography component="li" variant="caption" color="text.secondary">
                  Select the class, division, subject, month, and completed exam to load its roster.
                </Typography>
                <Typography component="li" variant="caption" color="text.secondary">
                  Enter marks or record attendance. Save a draft to continue later.
                </Typography>
                <Typography component="li" variant="caption" color="text.secondary">
                  When all students have marks or an attendance status, review and submit for
                  verification.
                </Typography>
              </Box>
            </Box>
          }
          links={[
            { name: 'Academics', href: '/academic/dashboard' },
            { name: 'Examination', href: '/academic/scheduleExam' },
            { name: 'Grade Entry' },
          ]}
        />

        <Box
          display="grid"
          sx={{
            borderRadius: 1,
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            flexShrink: 0,
            p: 1,
            gap: 1,
            mb: 1,
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              sm: 'repeat(auto-fit, minmax(min(100%, 180px), 248px))',
            },
            '& > *': { width: '100%', minWidth: 0 },
          }}
        >
          <CustomSelect
            options={gradeEntry.allClass}
            label="Class"
            value={gradeEntry.classes}
            onChange={(val) => gradeEntry.handleFilterChange('class', val as string)}
            labelKey="name"
            valueKey="id"
          />
          <CustomSelect
            options={gradeEntry.allDivision}
            label="Division"
            value={gradeEntry.division}
            onChange={(val) => gradeEntry.handleFilterChange('division', val as string)}
            labelKey="name"
            valueKey="id"
            disabled={!gradeEntry.classes}
          />
          <CustomSelect
            label="Subject"
            disabled={!gradeEntry.division}
            options={gradeEntry.subjectOptions}
            labelKey="name"
            valueKey="id"
            isLoading={gradeEntry.isSubjectsLoading || gradeEntry.isSubjectsFetching}
            onChange={(val) => gradeEntry.handleFilterChange('subject', val as string)}
            value={gradeEntry.subject}
          />
          <CustomSelect
            label="Month"
            disabled={!gradeEntry.subject || gradeEntry.monthOptions.length === 0}
            options={gradeEntry.monthOptions}
            labelKey="label"
            valueKey="value"
            onChange={(val) => gradeEntry.handleFilterChange('month', val as string)}
            value={gradeEntry.selectedMonth}
          />
          <CustomTooltip
            placement="top"
            title={
              gradeEntry.examId &&
              gradeEntry.examOptions.find((o) => o.examId === gradeEntry.examId)?.examName
            }
          >
            <Autocomplete
              disabled={!gradeEntry.subject || !gradeEntry.selectedMonth}
              loading={gradeEntry.isExamsLoading || gradeEntry.isExamsFetching}
              options={gradeEntry.examOptions}
              getOptionLabel={(option) => option.examName || ''}
              isOptionEqualToValue={(option, value) => option.examId === value.examId}
              value={gradeEntry.selectedExam ?? null}
              onChange={(_event, newValue) => {
                gradeEntry.handleFilterChange('exam', newValue?.examId || '');
              }}
              renderInput={(params) => (
                <TextField {...params} label="Exam title" size="small" fullWidth />
              )}
            />
          </CustomTooltip>
        </Box>

        {gradeEntry.linkedExamUnavailable && (
          <Alert severity="warning" sx={{ mb: 1 }}>
            This Marks Entry selection is unavailable. Choose the subject and exam from the filters.
          </Alert>
        )}

        {gradeEntry.selectedExam && (
          <Paper
            elevation={0}
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              flexShrink: 0,
              gap: 1,
              px: 1,
              py: 0.75,
              minHeight: 62,
              borderRadius: 1,
              border: '1px solid',
              borderColor: 'divider',
              mb: 1,
            }}
          >
            <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap sx={{ gap: 1.5 }}>
              {[
                {
                  icon: 'solar:diploma-bold',
                  value: gradeEntry.selectedExam.examName,
                },
                {
                  icon: 'solar:book-2-bold',
                  value: `Subject: ${gradeEntry.subjectOptions.find((option) => option.id === gradeEntry.subject)?.name ?? '—'}`,
                },
                {
                  icon: 'solar:users-group-rounded-bold',
                  value: `${gradeEntry.allClass.find((item) => item.id === gradeEntry.classes)?.name ?? '—'} / ${gradeEntry.allDivision.find((item) => item.id === gradeEntry.division)?.name ?? '—'}`,
                },
                {
                  icon: 'solar:checklist-minimalistic-bold',
                  value: `Subjects to publish: ${gradeEntry.targetSummaryData?.pendingPublishedCount ?? '—'}`,
                },
              ].map((info, index) => (
                <React.Fragment key={info.icon}>
                  {index === 2 && (
                    <Box
                      aria-hidden="true"
                      sx={{
                        alignSelf: 'stretch',
                        borderLeft: '1px solid',
                        borderColor: 'divider',
                        mx: 0.25,
                      }}
                    />
                  )}
                  <Stack direction="row" alignItems="center" spacing={0.75}>
                    <Iconify icon={info.icon} width={14} sx={{ color: 'text.disabled' }} />
                    <Typography variant="caption" color="text.secondary">
                      {info.value}
                    </Typography>
                  </Stack>
                </React.Fragment>
              ))}
              <Label
                color={GradeEntryWorkflowStatusColor[gradeEntry.workflowStatus] as LabelColor}
                variant="soft"
              >
                {GradeEntryWorkflowStatusLabel[gradeEntry.workflowStatus]}
              </Label>
            </Stack>

            <Stack
              direction="row"
              alignItems="center"
              justifyContent="flex-end"
              useFlexGap
              sx={{
                width: { xs: '100%', md: 'auto' },
                minWidth: 0,
                flexWrap: 'wrap',
                gap: 1,
                ml: 'auto',
              }}
            >
              {gradeEntry.saveState === 'failed' && gradeEntry.canManageMarks && (
                <Button size="small" color="error" onClick={gradeEntry.handleRetrySave}>
                  Retry save
                </Button>
              )}
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<Iconify icon="solar:chart-2-outline" width={18} />}
                onClick={gradeEntry.openInsights}
                disabled={!gradeEntry.tableRows.length}
              >
                View all insights
              </Button>
              <GradeEntryToolbarActions
                canManageMarks={gradeEntry.canManageMarks}
                canVerifyMarks={gradeEntry.canVerifyMarks}
                canPublishMarks={gradeEntry.canPublishMarks}
                canUnlockMarks={gradeEntry.canUnlockMarks}
                canSaveDraft={gradeEntry.tableRows.length > 0 && gradeEntry.editedRows.length > 0}
                workflowStatus={gradeEntry.workflowStatus}
                allMarksAssigned={gradeEntry.allMarksAssigned && gradeEntry.saveState !== 'saving'}
                isSaveDraftLoading={gradeEntry.isDraftActionLoading}
                isBulkSaveLoading={gradeEntry.isBulkSaveLoading}
                isReviewLoading={gradeEntry.isReviewLoading}
                isRequestChangesLoading={gradeEntry.isRequestChangesLoading}
                isVerifyLoading={gradeEntry.isVerifyLoading}
                isPublishLoading={gradeEntry.isPublishLoading}
                isUnlockLoading={gradeEntry.isUnlockLoading}
                onSaveDraft={() => gradeEntry.handleWorkflowAction('draft')}
                onReview={gradeEntry.handleTriggerReview}
                onRequestChanges={gradeEntry.requestChangesDialog.onTrue}
                onVerify={() => gradeEntry.handleWorkflowAction('verify')}
                onPublish={gradeEntry.publishMarksDialog.onTrue}
                onUnlock={gradeEntry.unlockDialog.onTrue}
              />{' '}
            </Stack>
          </Paper>
        )}
        <GradeEntryInsights
          open={gradeEntry.insightsOpen}
          onClose={gradeEntry.closeInsights}
          stats={gradeEntry.analyticsStats}
          allMarksAssigned={gradeEntry.allMarksAssigned}
          workflowStatus={gradeEntry.workflowStatus}
        />
        {gradeEntry.selectedExam ? (
          <Box
            sx={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              flex: { xs: '0 0 auto', md: 1 },
              minHeight: { xs: 'auto', md: 0 },
              overflow: 'hidden',
            }}
          >
            {/* Bulk actions toolbar */}
            {!gradeEntry.isGradeEntryLocked && gradeEntry.tableRows.length > 0 && (
              <BulkGradeEntryToolbar
                selectedCount={gradeEntry.selectedStudents.length}
                onClearSelection={gradeEntry.clearSelection}
                onMarkPresent={() => gradeEntry.handleBulkMarkAttendance(0)}
                onMarkAbsent={() => gradeEntry.handleBulkMarkAttendance(1)}
                onApplyMarks={gradeEntry.handleBulkApplyMarks}
                onApplyRemark={gradeEntry.handleBulkApplyRemark}
                onClearMarks={gradeEntry.handleBulkClearMarks}
                onExport={gradeEntry.handleExportTemplate}
                onImport={gradeEntry.importMarksDialog.onTrue}
              />
            )}

            <GradeEntryTable
              key={`${gradeEntry.classes}:${gradeEntry.division}:${gradeEntry.subject}:${gradeEntry.examId}`}
              selectedStudents={gradeEntry.selectedStudents}
              handleSelectStudent={gradeEntry.handleSelectStudent}
              actions={gradeEntry.actions}
              classId={gradeEntry.classes}
              divisionId={gradeEntry.division}
              subjectId={gradeEntry.subject}
              examId={gradeEntry.examId}
              isLocked={gradeEntry.isGradeEntryLocked || gradeEntry.saveState === 'saving'}
              onAllAssignedChange={gradeEntry.setAllMarksAssigned}
              onDirtyChange={gradeEntry.handleDirtyChange}
              onStatsChange={gradeEntry.setAnalyticsStats}
              onWorkflowFlagsChange={gradeEntry.handleWorkflowFlagsChange}
              onRowsChange={gradeEntry.handleRowsChange}
              onClearSelection={gradeEntry.clearSelection}
              resetEdits={gradeEntry.saveState === 'saved'}
              rosterPending={gradeEntry.targetSummaryData?.pending}
              bulkEditRequest={gradeEntry.bulkEditRequest}
            />
          </Box>
        ) : (
          <Card
            sx={{
              flex: 1,
              minHeight: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              border: (theme) => `1px dashed ${theme.palette.divider}`,
              bgcolor: (theme) => `rgba(${theme.palette.grey['500Channel']} / 0.03)`,
              boxShadow: 'var(--shadows-2)',
            }}
          >
            <EmptyContent
              title="Please select an exam"
              description="Choose an exam title from the filters above to view students and start entering marks."
              sx={{ maxWidth: 460, py: 3 }}
            />
          </Card>
        )}

        {/* Dialogs and drawers */}
        <CustomDialog
          open={gradeEntry.canManageMarks && gradeEntry.viewSubmissionDialog.value}
          handleClose={() => gradeEntry.handleClose()}
          hasForm={false}
          guardUnsavedChanges={false}
          disableClose={gradeEntry.isStudentFormBusy}
          title={gradeEntry.selectedStudent?.status === 1 ? 'Update Marks' : 'Assign Marks'}
          titleInfo="Enter attendance, marks, and feedback for the selected student."
          maxWidth="sm"
        >
          <AssignGrade
            data={gradeEntry.selectedStudent}
            className={gradeEntry.allClass.find((item) => item.id === gradeEntry.classes)?.name}
            divisionName={
              gradeEntry.allDivision.find((item) => item.id === gradeEntry.division)?.name
            }
            onClose={gradeEntry.handleClose}
            onBusyChange={gradeEntry.setIsStudentFormBusy}
          />
        </CustomDialog>
        {gradeEntry.studentFormClose.confirmation}

        <ImportMarksPreviewDialog
          open={gradeEntry.canManageMarks && gradeEntry.importMarksDialog.value}
          onClose={gradeEntry.importMarksDialog.onFalse}
          studentList={gradeEntry.tableRows.map((r) => ({
            studentId: r.studentId,
            studentName: r.studentName,
            rollNo: r.rollNo || '',
            totalMarks: r.totalMarks,
          }))}
          onImport={gradeEntry.handleImportSpreadsheet}
          isLoading={gradeEntry.isBulkSaveLoading}
        />

        <GradeEntryReviewDialog
          open={gradeEntry.canManageMarks && gradeEntry.reviewDialog.value}
          onClose={gradeEntry.reviewDialog.onFalse}
          stats={{
            totalCount: gradeEntry.analyticsStats?.totalCount ?? 0,
            gradedCount:
              (gradeEntry.analyticsStats?.totalCount ?? 0) -
              (gradeEntry.analyticsStats?.pendingCount ?? 0),
            pendingCount: gradeEntry.analyticsStats?.pendingCount ?? 0,
            passCount: gradeEntry.analyticsStats?.passCount ?? 0,
            failCount: gradeEntry.analyticsStats?.failCount ?? 0,
            averageMarks: gradeEntry.analyticsStats?.averageMarks ?? 0,
            highestMarks: gradeEntry.analyticsStats?.highestMarks ?? 0,
            lowestMarks: gradeEntry.analyticsStats?.lowestMarks ?? 0,
          }}
          validation={gradeEntry.resolvedValidation}
          onFix={(studentId) => {
            gradeEntry.reviewDialog.onFalse();
            setTimeout(() => {
              const el = document.querySelector(
                `input[data-student-id="${studentId}"][data-col-type="marks"]`
              ) as HTMLInputElement;
              el?.focus();
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 300);
          }}
          onSubmit={gradeEntry.handleFinalSubmit}
          submitLabel="Confirm & Submit marks"
          isSubmitLoading={gradeEntry.isSubmitLoading}
        />

        {/* Keyboard Shortcuts Dialog */}
        <CustomDialog
          open={gradeEntry.keyboardHelpDialog.value}
          handleClose={gradeEntry.keyboardHelpDialog.onFalse}
          title={
            <Box
              display="flex"
              flexDirection="row"
              gap={1}
              alignItems="center"
              component="span"
              sx={{ fontWeight: 'normal' }}
            >
              <Box component="span" sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
                Keyboard Cell Navigation Shortcuts
              </Box>
              <CustomTooltip
                arrow
                placement="right"
                title="Use these keyboard shortcuts to navigate and edit grade input fields quickly."
              >
                <Iconify
                  icon={GlobalIcons.info}
                  sx={{ cursor: 'pointer' }}
                  color="info.main"
                  width={16}
                  height={16}
                />
              </CustomTooltip>
            </Box>
          }
          maxWidth="xs"
          hasForm={false}
        >
          <Scrollbar sx={{ height: '350px' }}>
            <List>
              {[
                { key: 'Enter / ArrowDown', desc: 'Save and move to next student cell' },
                { key: 'ArrowUp', desc: 'Move to previous student cell' },
                { key: 'ArrowRight', desc: 'Move focus from marks input to remarks input' },
                { key: 'ArrowLeft', desc: 'Move focus from remarks input back to marks input' },
                { key: 'Tab', desc: 'Navigate to next control' },
                { key: 'Esc', desc: 'Revert active inline edits' },
              ].map((shortcut) => (
                <ListItem key={shortcut.key} sx={{ py: 0.75 }}>
                  <ListItemText
                    primary={
                      <Chip
                        label={shortcut.key}
                        size="small"
                        variant="soft"
                        color="primary"
                        sx={{ fontWeight: 700 }}
                      />
                    }
                    secondary={shortcut.desc}
                    secondaryTypographyProps={{ variant: 'caption', sx: { mt: 0.5 } }}
                  />
                </ListItem>
              ))}
            </List>
          </Scrollbar>
          <DialogActions>
            <SubmitButton buttonText="Got it" onClick={gradeEntry.keyboardHelpDialog.onFalse} />
          </DialogActions>
        </CustomDialog>

        {/* Audit Logs Dialog */}
        <CustomDialog
          open={gradeEntry.auditLogsDialog.value}
          handleClose={gradeEntry.auditLogsDialog.onFalse}
          title={
            <Box
              display="flex"
              flexDirection="row"
              gap={1}
              alignItems="center"
              component="span"
              sx={{ fontWeight: 'normal' }}
            >
              <Box component="span" sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
                Marks Revision Audit Logs
              </Box>
              <CustomTooltip
                arrow
                placement="right"
                title="Review grade change logs, workflow updates, and auditor comments."
              >
                <Iconify
                  icon={GlobalIcons.info}
                  sx={{ cursor: 'pointer' }}
                  color="info.main"
                  width={16}
                  height={16}
                />
              </CustomTooltip>
            </Box>
          }
          maxWidth="sm"
          hasForm={false}
        >
          <DialogScrollContent>
            <List>
              {gradeEntry.resolvedAuditLogs.length === 0 ? (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ p: 2, textAlign: 'center' }}
                >
                  No historical revision records found.
                </Typography>
              ) : (
                gradeEntry.resolvedAuditLogs.map(
                  (
                    log: { details: string; changedBy: string; action: string; timestamp: string },
                    idx: number
                  ) => (
                    <ListItem
                      key={idx}
                      sx={{
                        borderBottom: '1px solid divider',
                        '&:last-child': { borderBottom: 'none' },
                      }}
                    >
                      <ListItemText
                        primary={log.action}
                        secondary={
                          <>
                            <Typography component="span" variant="body2" color="text.primary">
                              By {log.changedBy}
                            </Typography>
                            {` — ${log.details}`}
                            <Typography
                              variant="caption"
                              display="block"
                              color="text.secondary"
                              sx={{ mt: 0.5 }}
                            >
                              {new Date(log.timestamp).toLocaleString()}
                            </Typography>
                          </>
                        }
                      />
                    </ListItem>
                  )
                )
              )}
            </List>
          </DialogScrollContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <CancelButton buttonText="Close" onClick={gradeEntry.auditLogsDialog.onFalse} />
          </DialogActions>
        </CustomDialog>

        {/* Request Changes Note Dialog */}
        <CustomDialog
          open={gradeEntry.canVerifyMarks && gradeEntry.requestChangesDialog.value}
          handleClose={gradeEntry.requestChangesDialog.onFalse}
          title={
            <Box
              display="flex"
              flexDirection="row"
              gap={1}
              alignItems="center"
              component="span"
              sx={{ fontWeight: 'normal' }}
            >
              <Box component="span" sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
                Request Grade Corrections
              </Box>
              <CustomTooltip
                arrow
                placement="right"
                title="Send the grade entry back to the teacher with reviewer notes for corrections."
              >
                <Iconify
                  icon={GlobalIcons.info}
                  sx={{ cursor: 'pointer' }}
                  color="info.main"
                  width={16}
                  height={16}
                />
              </CustomTooltip>
            </Box>
          }
          maxWidth="xs"
          hasForm={false}
        >
          <DialogScrollContent>
            <TextField
              id="reviewer-note-input"
              name="reviewer-note"
              multiline
              rows={4}
              fullWidth
              required
              label="Reviewer Note"
              placeholder="e.g. Please verify Roll #4 obtained marks, looks lower than average..."
              value={gradeEntry.reviewerNote}
              onChange={(e) => {
                gradeEntry.setReviewerNote(e.target.value);
                if (gradeEntry.reviewerNoteError) gradeEntry.setReviewerNoteError('');
              }}
              error={Boolean(gradeEntry.reviewerNoteError)}
              helperText={
                gradeEntry.reviewerNoteError ||
                'Mention the roll number and correction needed. This note is sent to the teacher.'
              }
              autoComplete="off"
              slotProps={{
                htmlInput: { maxLength: 500 },
                formHelperText: { sx: { whiteSpace: 'normal' } },
              }}
            />
          </DialogScrollContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <CancelButton
              onClick={() => {
                gradeEntry.setReviewerNoteError('');
                gradeEntry.requestChangesDialog.onFalse();
              }}
            />
            <SubmitButton
              buttonText="Request Changes"
              loading={gradeEntry.isRequestChangesLoading}
              startIcon={<Iconify icon="solar:close-circle-bold" />}
              onClick={gradeEntry.handleRequestChanges}
            />
          </DialogActions>
        </CustomDialog>

        {/* Unlock Marks Reason Dialog */}
        <CustomDialog
          open={gradeEntry.canUnlockMarks && gradeEntry.unlockDialog.value}
          handleClose={gradeEntry.unlockDialog.onFalse}
          title={
            <Box
              display="flex"
              flexDirection="row"
              gap={1}
              alignItems="center"
              component="span"
              sx={{ fontWeight: 'normal' }}
            >
              <Box component="span" sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
                Unlock Published Marks
              </Box>
              <CustomTooltip
                arrow
                placement="right"
                title="Unlock the published grades to allow editing and revision."
              >
                <Iconify
                  icon={GlobalIcons.info}
                  sx={{ cursor: 'pointer' }}
                  color="info.main"
                  width={16}
                  height={16}
                />
              </CustomTooltip>
            </Box>
          }
          maxWidth="xs"
          hasForm={false}
        >
          <DialogScrollContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2, pt: 1 }}>
              Are you sure you want to unlock published marks? Provide an unlock reason for audit
              trail:
            </Typography>
            <TextField
              id="unlock-reason-input"
              name="unlock-reason"
              multiline
              rows={3}
              fullWidth
              required
              label="Unlock Reason"
              placeholder="e.g. Correcting clerical mistake in roll #8..."
              value={gradeEntry.unlockReason}
              onChange={(e) => {
                gradeEntry.setUnlockReason(e.target.value);
                if (gradeEntry.unlockReasonError) gradeEntry.setUnlockReasonError('');
              }}
              error={Boolean(gradeEntry.unlockReasonError)}
              helperText={
                gradeEntry.unlockReasonError || 'This reason is recorded in the marks audit logs.'
              }
              autoComplete="off"
              slotProps={{
                htmlInput: { maxLength: 500 },
                formHelperText: { sx: { whiteSpace: 'normal' } },
              }}
            />
          </DialogScrollContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <CancelButton
              onClick={() => {
                gradeEntry.setUnlockReasonError('');
                gradeEntry.unlockDialog.onFalse();
              }}
            />
            <SubmitButton
              buttonText="Confirm Unlock"
              loading={gradeEntry.isUnlockLoading}
              startIcon={<Iconify icon="solar:lock-open-bold" />}
              onClick={gradeEntry.handleUnlockMarks}
            />
          </DialogActions>
        </CustomDialog>

        {/* Unsaved Changes switch confirmation */}
        <ConfirmDialog
          open={Boolean(gradeEntry.pendingFilterSwitch)}
          onClose={() => gradeEntry.setPendingFilterSwitch(null)}
          title="Discard Unsaved Changes?"
          icon="warning"
          cancelText="Keep editing"
          content="Changing the selection will discard unsaved marks in this table."
          action={
            <Button
              variant="contained"
              color="error"
              size="small"
              startIcon={<Iconify icon={GlobalIcons.delete} />}
              onClick={() => {
                if (gradeEntry.pendingFilterSwitch) {
                  gradeEntry.applyFilter(
                    gradeEntry.pendingFilterSwitch.type,
                    gradeEntry.pendingFilterSwitch.value
                  );
                  gradeEntry.setPendingFilterSwitch(null);
                }
              }}
            >
              Discard changes
            </Button>
          }
        />

        <ConfirmDialog
          open={gradeEntry.canPublishMarks && gradeEntry.publishMarksDialog.value}
          onClose={() => {
            gradeEntry.publishMarksDialog.onFalse();
          }}
          title="Publish Marks?"
          icon="warning"
          content={
            <>
              Are you sure you want to publish marks for{' '}
              <strong>
                {gradeEntry.examOptions.find((o) => o.examId === gradeEntry.examId)?.examName ??
                  gradeEntry.examId}
              </strong>
              ? This will make the marks visible to students and parents and lock editing.
            </>
          }
          action={
            <LoadingButton
              variant="contained"
              size="small"
              loading={gradeEntry.isPublishLoading}
              startIcon={<Iconify icon={GlobalIcons.publish} />}
              onClick={gradeEntry.handlePublishMarks}
            >
              Publish and lock
            </LoadingButton>
          }
        />
      </Box>
    </Box>
  );
};

export default GradeEntry;
