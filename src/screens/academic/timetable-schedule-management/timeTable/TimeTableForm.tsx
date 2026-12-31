import { LoadingButton } from '@mui/lab';
import { varAlpha } from 'src/theme/styles';
import { alpha } from '@mui/material/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomDialog from 'src/components/customDialog';
import CustomTooltip from 'src/components/custom-tooltip';
import TimetableBoard from 'src/components/timetable/TimetableBoard';
import {
  Box,
  Card,
  Chip,
  Grid,
  Alert,
  Paper,
  Stack,
  Button,
  Divider,
  Typography,
  IconButton,
  DialogContent,
  DialogActions,
  LinearProgress,
} from '@mui/material';

import { useTimetableEditor } from './useTimetableEditor';
import { DISPLAY_STATUS_COLORS } from './timetable-validation';
import { TimetableBoardSkeleton } from './TimetableBoardSkeleton';
import { TimetablePreviewDialog } from './component/TimetablePreviewDialog';

export const TimeTableForm = (props: Parameters<typeof useTimetableEditor>[0]) => {
  const timetableEditor = useTimetableEditor(props);

  return (
    <DialogContent
      sx={{
        display: 'flex',
        flexDirection: 'column',
        p: { xs: 1, sm: 2 },
        minHeight: 0,
        overflowX: 'hidden',
      }}
    >
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}>
        {/* Enhanced header bar */}
        <Box
          sx={{
            px: { xs: 1, sm: 2 },
            py: 1.25,
            mb: 1.5,
            borderRadius: 1.5,
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: (theme) => varAlpha(theme.vars.palette.background.paperChannel, 0.8),
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 2,
            flexWrap: 'wrap',
            flexShrink: 0,
          }}
        >
          {/* Class + Division context */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Iconify
                icon="mdi:school-outline"
                sx={{ width: 18, height: 18, color: 'primary.main' }}
              />
              <Typography
                variant="subtitle2"
                sx={{ fontWeight: 700, color: 'text.primary', fontSize: '0.9rem' }}
              >
                {timetableEditor.selectedClass}
              </Typography>
            </Box>
            <Typography variant="subtitle2" sx={{ color: 'text.disabled', mx: 0.25 }}>
              •
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Iconify icon="mdi:door-open" sx={{ width: 16, height: 16, color: 'primary.main' }} />
              <Typography
                variant="subtitle2"
                sx={{ fontWeight: 700, color: 'text.primary', fontSize: '0.9rem' }}
              >
                Division {timetableEditor.selectedDivision}
              </Typography>
            </Box>

            <Divider
              orientation="vertical"
              flexItem
              sx={{ mx: 0.5, height: 18, alignSelf: 'center' }}
            />

            {/* Slot summary pills */}
            <Chip
              icon={<Iconify icon="mdi:check-circle-outline" sx={{ width: 14, height: 14 }} />}
              label={`${timetableEditor.slotSummary.filled}/${timetableEditor.slotSummary.total} filled`}
              size="small"
              color={timetableEditor.slotSummary.filled > 0 ? 'success' : 'default'}
              variant="soft"
              sx={{
                height: 24,
                fontSize: '0.75rem',
                fontWeight: 600,
                '& .MuiChip-label': { px: 0.75 },
              }}
            />
            {timetableEditor.slotSummary.remaining > 0 && (
              <Chip
                icon={<Iconify icon="mdi:clock-outline" sx={{ width: 14, height: 14 }} />}
                label={`${timetableEditor.slotSummary.remaining} remaining`}
                size="small"
                color="warning"
                variant="soft"
                sx={{
                  height: 24,
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  '& .MuiChip-label': { px: 0.75 },
                }}
              />
            )}
            <Chip
              icon={<Iconify icon="solar:book-bold" sx={{ width: 14, height: 14 }} />}
              label={`${timetableEditor.subjectProgress.completed}/${timetableEditor.subjectProgress.total} subjects`}
              size="small"
              color={
                timetableEditor.subjectProgress.completed === timetableEditor.subjectProgress.total
                  ? 'success'
                  : 'default'
              }
              variant="soft"
              sx={{
                height: 24,
                fontSize: '0.75rem',
                fontWeight: 600,
                '& .MuiChip-label': { px: 0.75 },
              }}
            />
            <Chip
              icon={<Iconify icon="mdi:account-tie" sx={{ width: 14, height: 14 }} />}
              label={`Teachers: ${timetableEditor.assignmentProgress.teacherAssigned}/${timetableEditor.assignmentProgress.totalFilledSubjects}`}
              size="small"
              color={
                timetableEditor.assignmentProgress.teacherAssigned ===
                  timetableEditor.assignmentProgress.totalFilledSubjects &&
                timetableEditor.assignmentProgress.totalFilledSubjects > 0
                  ? 'success'
                  : 'default'
              }
              variant="soft"
              sx={{
                height: 24,
                fontSize: '0.75rem',
                fontWeight: 600,
                '& .MuiChip-label': { px: 0.75 },
              }}
            />
            <Chip
              icon={<Iconify icon="mdi:door-closed" sx={{ width: 14, height: 14 }} />}
              label={`Rooms: ${timetableEditor.assignmentProgress.roomAssigned}/${timetableEditor.assignmentProgress.totalFilledSubjects}`}
              size="small"
              color={
                timetableEditor.assignmentProgress.roomAssigned ===
                  timetableEditor.assignmentProgress.totalFilledSubjects &&
                timetableEditor.assignmentProgress.totalFilledSubjects > 0
                  ? 'success'
                  : 'default'
              }
              variant="soft"
              sx={{
                height: 24,
                fontSize: '0.75rem',
                fontWeight: 600,
                '& .MuiChip-label': { px: 0.75 },
              }}
            />
            {timetableEditor.conflicts.length > 0 && (
              <Chip
                icon={<Iconify icon="mdi:alert-circle-outline" sx={{ width: 14, height: 14 }} />}
                label={`${timetableEditor.conflicts.length} conflicts`}
                size="small"
                color="error"
                variant="soft"
                sx={{
                  height: 24,
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  '& .MuiChip-label': { px: 0.75 },
                }}
              />
            )}
            <Chip
              label={timetableEditor.editorDisplayStatus}
              size="small"
              color={DISPLAY_STATUS_COLORS[timetableEditor.editorDisplayStatus]}
              variant="soft"
              sx={{
                height: 24,
                fontSize: '0.75rem',
                fontWeight: 700,
                px: 0.5,
              }}
            />
          </Box>

          {/* Actions */}
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
              gap: 1,
              alignItems: 'center',
              ml: 'auto',
              minWidth: 0,
              maxWidth: '100%',
            }}
          >
            {/* Progress indicator */}
            {timetableEditor.slotSummary.total > 0 && (
              <Box
                sx={{
                  display: { xs: 'none', md: 'flex' },
                  alignItems: 'center',
                  gap: 1,
                  minWidth: 110,
                  mr: 0.5,
                }}
              >
                <LinearProgress
                  variant="determinate"
                  value={
                    (timetableEditor.slotSummary.filled / timetableEditor.slotSummary.total) * 100
                  }
                  sx={{
                    flex: 1,
                    height: 6,
                    borderRadius: 3,
                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.12),
                    '& .MuiLinearProgress-bar': {
                      borderRadius: 3,
                      bgcolor:
                        timetableEditor.slotSummary.remaining === 0
                          ? 'success.main'
                          : 'primary.main',
                    },
                  }}
                />
                <Typography
                  variant="caption"
                  fontWeight={700}
                  color="text.secondary"
                  sx={{ whiteSpace: 'nowrap' }}
                >
                  {Math.round(
                    (timetableEditor.slotSummary.filled / timetableEditor.slotSummary.total) * 100
                  )}
                  %
                </Typography>
              </Box>
            )}

            <LoadingButton
              variant="outlined"
              size="small"
              color="inherit"
              startIcon={<Iconify icon="lucide:check-square" />}
              onClick={timetableEditor.handleValidate}
              loading={timetableEditor.isValidating}
              disabled={timetableEditor.isSubmitting}
              sx={{
                borderColor: 'divider',
                color: 'text.primary',
                fontWeight: 600,
                '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
              }}
            >
              Validate
            </LoadingButton>

            <Button
              variant="outlined"
              size="small"
              color="inherit"
              startIcon={<Iconify icon={GlobalIcons.eye} />}
              onClick={() => timetableEditor.setPreviewOpen(true)}
              disabled={timetableEditor.isSubmitting || timetableEditor.isValidating}
              sx={{
                borderColor: 'divider',
                color: 'text.primary',
                fontWeight: 600,
                '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
              }}
            >
              Preview
            </Button>

            <LoadingButton
              variant="outlined"
              size="small"
              color="inherit"
              startIcon={<Iconify icon={GlobalIcons.draftIcon} />}
              onClick={() => timetableEditor.handleSubmit(timetableEditor.formik.values.slots, 1)}
              loading={timetableEditor.isSubmitting}
              disabled={timetableEditor.isValidating}
              sx={{
                borderColor: 'divider',
                color: 'text.primary',
                fontWeight: 600,
                '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
              }}
            >
              Draft
            </LoadingButton>

            <LoadingButton
              variant="contained"
              size="small"
              color="primary"
              startIcon={<Iconify icon={GlobalIcons.publish} />}
              onClick={timetableEditor.handlePublishClick}
              loading={timetableEditor.isSubmitting}
              disabled={timetableEditor.isValidating}
              sx={{ fontWeight: 600 }}
            >
              Publish
            </LoadingButton>
          </Box>
        </Box>
        <Box sx={{ flex: '1 1 0', minHeight: 220, minWidth: 0 }}>
          {timetableEditor.isSlotConfigLoading || timetableEditor.isSlotConfigFetching ? (
            <TimetableBoardSkeleton />
          ) : (
            <TimetableBoard
              slots={timetableEditor.formik.values.slots}
              onChange={(value) => {
                timetableEditor.formik.setFieldValue('slots', value);
                timetableEditor.setIsDirty(true);
              }}
              subjects={timetableEditor.subjects}
              readOnly={false}
              selectedClass={timetableEditor.selectedClass}
              selectedDivision={timetableEditor.selectedDivision}
              standardId={timetableEditor.standardId}
              divisionId={timetableEditor.divisionId}
              timetableStatus={timetableEditor.timetableStatus}
              validateSlots={timetableEditor.validateProspectiveSlots}
            />
          )}
        </Box>
      </Box>

      {/* Validation Dialog */}
      <CustomDialog
        open={Boolean(timetableEditor.validationResult)}
        handleClose={() => timetableEditor.setValidationResult(null)}
        maxWidth="md"
        hasForm={false}
        title={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: 32,
                height: 32,
                borderRadius: 1,
                display: 'grid',
                placeItems: 'center',
                color: timetableEditor.validationResult?.passed ? 'success.main' : 'error.main',
                bgcolor: (theme) =>
                  varAlpha(
                    timetableEditor.validationResult?.passed
                      ? theme.vars.palette.success.mainChannel
                      : theme.vars.palette.error.mainChannel,
                    0.1
                  ),
              }}
            >
              <Iconify
                icon={
                  timetableEditor.validationResult?.passed
                    ? 'mdi:check-circle-outline'
                    : 'mdi:alert-circle-outline'
                }
                width={20}
              />
            </Box>
            <Box sx={{ flex: 1 }}>
              <Typography component="span" sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
                {timetableEditor.validationResult?.passed
                  ? 'Validation Passed'
                  : 'Validation Failed'}
              </Typography>
            </Box>
          </Box>
        }
      >
        <DialogContent sx={{ p: 2 }}>
          {timetableEditor.validationResult && (
            <Stack spacing={2}>
              {timetableEditor.validationResult.passed ? (
                <Stack spacing={2}>
                  <Grid container spacing={1}>
                    {[
                      {
                        label: 'Slots filled',
                        value: `${timetableEditor.slotSummary.filled}/${timetableEditor.slotSummary.total}`,
                        helper:
                          timetableEditor.slotSummary.remaining === 0
                            ? 'All lecture periods assigned'
                            : `${timetableEditor.slotSummary.remaining} periods remaining`,
                      },
                      {
                        label: 'Subjects complete',
                        value: `${timetableEditor.subjectProgress.completed}/${timetableEditor.subjectProgress.total}`,
                        helper: 'Required subject load is balanced',
                      },
                      {
                        label: 'Conflicts found',
                        value: '0',
                        helper: 'Teacher and room checks are clear',
                      },
                    ].map((item) => (
                      <Grid key={item.label} size={{ xs: 12, sm: 4 }}>
                        <Paper
                          variant="outlined"
                          sx={{
                            p: 1.5,
                            height: '100%',
                            borderRadius: 1,
                            borderColor: 'divider',
                            bgcolor: (theme) =>
                              varAlpha(theme.vars.palette.background.neutralChannel, 0.6),
                          }}
                        >
                          <Stack spacing={1}>
                            <Typography variant="caption" color="text.secondary">
                              {item.label}
                            </Typography>
                            <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1 }}>
                              {item.value}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {item.helper}
                            </Typography>
                          </Stack>
                        </Paper>
                      </Grid>
                    ))}
                  </Grid>

                  <Alert severity="info" icon={false}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Publish now to make this timetable visible to teachers, students, and parents.
                    </Typography>
                  </Alert>
                </Stack>
              ) : (
                <Box>
                  <Stack spacing={1}>
                    {[
                      ...timetableEditor.validationResult.conflicts,
                      ...timetableEditor.validationResult.incompleteSubjects,
                    ].map((err, idx) => (
                      <Card
                        key={`${err.title}-${idx}`}
                        variant="outlined"
                        sx={{
                          p: 1.5,
                          borderColor: 'error.light',
                          bgcolor: (theme) => varAlpha(theme.vars.palette.error.mainChannel, 0.04),
                        }}
                      >
                        <Stack direction="row" spacing={1.25} alignItems="flex-start">
                          <Iconify
                            icon="lucide:x-circle"
                            color="error.main"
                            sx={{ mt: 0.25, flexShrink: 0 }}
                          />
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="subtitle2">{err.title}</Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                              {err.description}
                            </Typography>
                            {err.details && Object.keys(err.details).length > 0 && (
                              <Stack
                                direction="row"
                                spacing={0.75}
                                useFlexGap
                                flexWrap="wrap"
                                sx={{ mt: 1 }}
                              >
                                {Object.entries(err.details).map(([label, value]) => (
                                  <Chip
                                    key={`${label}-${value}`}
                                    size="small"
                                    variant="soft"
                                    color="error"
                                    label={`${label}: ${value}`}
                                  />
                                ))}
                              </Stack>
                            )}
                          </Box>
                        </Stack>
                      </Card>
                    ))}
                  </Stack>
                </Box>
              )}
            </Stack>
          )}
        </DialogContent>
        {timetableEditor.validationResult?.passed && (
          <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
            <Button
              onClick={() => timetableEditor.setValidationResult(null)}
              variant="outlined"
              color="inherit"
              size="small"
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              disabled={timetableEditor.isSubmitting || timetableEditor.isValidating}
            >
              Close
            </Button>
            <LoadingButton
              onClick={timetableEditor.handlePublishFromValidation}
              variant="contained"
              color="inherit"
              size="small"
              startIcon={<Iconify icon={GlobalIcons.publish} />}
              loading={timetableEditor.isSubmitting}
              disabled={timetableEditor.isValidating}
            >
              Publish Now
            </LoadingButton>
          </DialogActions>
        )}
      </CustomDialog>

      {/* Publish Confirmation Dialog */}
      <CustomDialog
        open={timetableEditor.publishConfirmOpen}
        handleClose={() => timetableEditor.setPublishConfirmOpen(false)}
        maxWidth="xs"
        hasForm={false}
        disableClose={timetableEditor.isSubmitting}
        title={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Iconify icon="mdi:cloud-upload-outline" color="primary.main" width={22} />
            Publish Timetable
            <CustomTooltip
              arrow
              placement="right"
              title="Publishing will update the timetable status to Active, making it visible to teachers, students, and parents."
            >
              <IconButton size="small" color="info" sx={{ p: 0.5 }}>
                <Iconify icon="lucide:info" width={18} />
              </IconButton>
            </CustomTooltip>
          </Box>
        }
      >
        <DialogContent sx={{ p: 2 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
            Ready to publish Class {timetableEditor.selectedClass} Division{' '}
            {timetableEditor.selectedDivision}
          </Typography>
          <Alert severity="success" sx={{ mb: 2 }}>
            Validation is complete. Publishing will make this timetable visible to teachers,
            students, and parents.
          </Alert>
          <Typography variant="body2" color="text.secondary">
            This action updates the timetable status to Published. Continue?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
          <Button
            onClick={() => timetableEditor.setPublishConfirmOpen(false)}
            variant="outlined"
            color="inherit"
            size="small"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            disabled={timetableEditor.isSubmitting}
          >
            Cancel
          </Button>
          <LoadingButton
            onClick={async () => {
              const published = await timetableEditor.handleSubmit(
                timetableEditor.formik.values.slots,
                2
              );
              if (published) timetableEditor.setPublishConfirmOpen(false);
            }}
            variant="outlined"
            color="inherit"
            size="small"
            loading={timetableEditor.isSubmitting}
            disabled={timetableEditor.isValidating}
            startIcon={<Iconify icon={GlobalIcons.publish} />}
          >
            Publish
          </LoadingButton>
        </DialogActions>
      </CustomDialog>

      <TimetablePreviewDialog
        open={timetableEditor.previewOpen}
        onClose={() => timetableEditor.setPreviewOpen(false)}
        slots={timetableEditor.formik.values.slots}
        subjects={timetableEditor.subjects}
        selectedClass={timetableEditor.selectedClass}
        selectedDivision={timetableEditor.selectedDivision}
        standardId={timetableEditor.standardId}
        divisionId={timetableEditor.divisionId}
        timetableStatus={timetableEditor.timetableStatus}
      />
    </DialogContent>
  );
};
