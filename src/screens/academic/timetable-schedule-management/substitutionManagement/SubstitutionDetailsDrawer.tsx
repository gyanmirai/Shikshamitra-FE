import { LoadingButton } from '@mui/lab';
import { alpha } from '@mui/material/styles';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import CustomTooltip from 'src/components/custom-tooltip';
import { Send, Close as CloseIcon, ExpandMore as ExpandMoreIcon } from '@mui/icons-material';
import {
  Box,
  Stack,
  Drawer,
  Button,
  Divider,
  TextField,
  Accordion,
  Typography,
  IconButton,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';

import { roomOptions } from './substitutionData';
import { useSubstitutionBoard } from './useSubstitutionBoard';

export function SubstitutionDetailsDrawer({
  model,
}: {
  model: ReturnType<typeof useSubstitutionBoard>;
}) {
  const {
    assignDialogOpen,
    setAssignDialogOpen,
    selectedTeacherId,
    setSelectedTeacherId,
    assignRoom,
    setAssignRoom,
    assignRemarks,
    setAssignRemarks,
    isAssigning,
    suggestedTeacherRows,
    selectedSubstitution,
    handleAssignTeacher,
    renderConflict,
  } = model;
  return (
    <>
      {' '}
      <Drawer
        anchor="right"
        open={assignDialogOpen}
        onClose={() => setAssignDialogOpen(false)}
        PaperProps={{
          sx: {
            width: { xs: '100%', sm: 540, md: 620 },
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            bgcolor: 'background.default',
          },
        }}
      >
        {/* Drawer Header */}
        <Box
          sx={{
            p: 2.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            flexShrink: 0,
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="h6" fontWeight={700}>
              Assign Substitute Teacher
            </Typography>
            <CustomTooltip
              arrow
              placement="bottom-start"
              title={
                <Box sx={{ p: 1, maxWidth: 320 }}>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                    How Substitute Recommendations Work
                  </Typography>
                  <Typography variant="caption" display="block" sx={{ mb: 0.75 }}>
                    • <strong>Match Score:</strong> Calculated based on subject expertise, period
                    availability, and current daily/weekly workload.
                  </Typography>
                  <Typography variant="caption" display="block" sx={{ mb: 0.75 }}>
                    • <strong>Same Subject:</strong> Highlights teachers with subject specialization
                    for this class.
                  </Typography>
                  <Typography variant="caption" display="block" sx={{ mb: 0.75 }}>
                    • <strong>Free This Period:</strong> Confirms the teacher has no conflicting
                    class, meeting, or leave.
                  </Typography>
                  <Typography variant="caption" display="block">
                    • <strong>Assign &amp; Notify:</strong> Saves the substitution duty and
                    dispatches an instant notification to the teacher.
                  </Typography>
                </Box>
              }
            >
              <IconButton size="small" color="info">
                <Iconify icon="lucide:info" width={18} />
              </IconButton>
            </CustomTooltip>
          </Stack>
          <IconButton size="small" onClick={() => setAssignDialogOpen(false)}>
            <CloseIcon />
          </IconButton>
        </Box>

        {/* Selected Period Info Banner */}
        {selectedSubstitution && (
          <Box
            sx={{
              px: 2.5,
              py: 1.75,
              bgcolor: (theme) => alpha(theme.palette.info.main, 0.08),
              borderBottom: 1,
              borderColor: 'divider',
              flexShrink: 0,
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: 1,
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: (theme) => alpha(theme.palette.info.main, 0.16),
                  color: 'info.main',
                  flexShrink: 0,
                }}
              >
                <Iconify icon="mdi:clock-time-four-outline" width={20} />
              </Box>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  {selectedSubstitution.period} • Class {selectedSubstitution.className}-
                  {selectedSubstitution.divisionName} • {selectedSubstitution.subjectName}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap display="block">
                  Original Teacher: {selectedSubstitution.originalTeacherName} • Room{' '}
                  {selectedSubstitution.roomName}
                </Typography>
              </Box>
            </Stack>
          </Box>
        )}

        {/* Suggested Candidates Scrollable Area */}
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            p: 2.5,
            pb: 3.5,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Typography
            variant="overline"
            color="text.secondary"
            fontWeight={700}
            sx={{ flexShrink: 0 }}
          >
            Available Candidates ({suggestedTeacherRows.length})
          </Typography>

          {suggestedTeacherRows.map((teacher, index) => {
            const selected = selectedTeacherId === teacher.teacherId;
            return (
              <Box
                key={teacher.teacherId}
                onClick={() => {
                  if (!teacher.hasConflict) {
                    setSelectedTeacherId((prev) =>
                      prev === teacher.teacherId ? '' : teacher.teacherId
                    );
                  }
                }}
                sx={{
                  p: 2,
                  borderRadius: '12px',
                  flexShrink: 0,
                  cursor: teacher.hasConflict ? 'not-allowed' : 'pointer',
                  border: (theme) =>
                    `1.5px solid ${selected ? theme.palette.primary.main : theme.palette.divider}`,
                  bgcolor: (theme) =>
                    selected
                      ? alpha(
                          theme.palette.primary.main,
                          theme.palette.mode === 'dark' ? 0.18 : 0.04
                        )
                      : 'background.paper',
                  boxShadow: selected
                    ? (theme) => `0 4px 14px ${alpha(theme.palette.primary.main, 0.14)}`
                    : (theme) => `0 1px 3px ${alpha(theme.palette.common.black, 0.04)}`,
                  transition: 'all 0.15s ease-in-out',
                  opacity: teacher.hasConflict ? 0.6 : 1,
                  '&:hover': !teacher.hasConflict
                    ? {
                        borderColor: (theme) =>
                          selected ? theme.palette.primary.main : theme.palette.primary.light,
                        boxShadow: (theme) =>
                          `0 3px 10px ${alpha(theme.palette.common.black, 0.08)}`,
                      }
                    : undefined,
                }}
              >
                <Stack
                  direction="row"
                  spacing={1.5}
                  alignItems="flex-start"
                  justifyContent="space-between"
                >
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Box
                      sx={{
                        width: 38,
                        height: 38,
                        borderRadius: '50%',
                        bgcolor: (theme) =>
                          selected ? 'primary.main' : alpha(theme.palette.primary.main, 0.08),
                        color: selected ? 'primary.contrastText' : 'primary.main',
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 700,
                        fontSize: '0.875rem',
                        flexShrink: 0,
                      }}
                    >
                      #{index + 1}
                    </Box>
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="subtitle2" fontWeight={700}>
                          {teacher.teacherName}
                        </Typography>
                        <Label
                          color={
                            teacher.score >= 80
                              ? 'success'
                              : teacher.score >= 60
                                ? 'info'
                                : 'warning'
                          }
                          variant="soft"
                          sx={{ height: 20, fontSize: 10, fontWeight: 700 }}
                        >
                          {teacher.score}% Match
                        </Label>
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {teacher.departmentName} • Load: {teacher.loadStatus}
                      </Typography>
                    </Box>
                  </Stack>

                  <Iconify
                    icon={selected ? 'solar:check-circle-bold' : 'solar:circle-linear'}
                    width={22}
                    color={selected ? 'primary.main' : 'text.disabled'}
                    sx={{ mt: 0.5, flexShrink: 0 }}
                  />
                </Stack>

                {/* Badges Stack */}
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
                  {teacher.canTeachSubject && (
                    <Label color="success" variant="soft">
                      Same Subject
                    </Label>
                  )}
                  {!teacher.hasConflict && (
                    <Label color="info" variant="soft">
                      Free This Period
                    </Label>
                  )}
                  <Label
                    color="default"
                    variant="outlined"
                    sx={{ borderColor: 'divider', color: 'text.secondary', fontWeight: 500 }}
                  >
                    Today: {teacher.todaySubstitutionCount}
                  </Label>
                  <Label
                    color="default"
                    variant="outlined"
                    sx={{ borderColor: 'divider', color: 'text.secondary', fontWeight: 500 }}
                  >
                    Week: {teacher.weekSubstitutionCount}
                  </Label>
                  {renderConflict(teacher.conflictSeverity, teacher.conflictReason)}
                </Stack>

                <Typography
                  variant="caption"
                  color={teacher.hasConflict ? 'error.main' : 'text.secondary'}
                  sx={{ mt: 1.25, display: 'block', lineHeight: 1.3 }}
                >
                  {teacher.hasConflict ? teacher.conflictReason : teacher.recommendationReason}
                </Typography>
              </Box>
            );
          })}
        </Box>

        {/* Sticky Assignment Options Panel (Always visible above footer with solid background) */}
        <Box
          sx={{
            px: 2.5,
            py: 1.5,
            bgcolor: 'background.paper',
            borderTop: 1,
            borderColor: 'divider',
            boxShadow: (theme) => `0 -4px 16px ${alpha(theme.palette.common.black, 0.06)}`,
            flexShrink: 0,
            zIndex: 2,
          }}
        >
          <Accordion
            defaultExpanded={Boolean(assignRoom || assignRemarks)}
            disableGutters
            sx={{
              bgcolor: 'transparent',
              boxShadow: 'none',
              '&:before': { display: 'none' },
            }}
          >
            <AccordionSummary
              expandIcon={<ExpandMoreIcon />}
              sx={{
                p: 0,
                minHeight: 'auto',
                '& .MuiAccordionSummary-content': { my: 0, alignItems: 'center' },
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                justifyContent="space-between"
                width="100%"
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <Iconify icon="solar:settings-bold" color="primary.main" width={18} />
                  <Typography variant="subtitle2" fontWeight={700}>
                    Assignment Options (Room &amp; Remarks)
                  </Typography>
                </Stack>
                {(assignRoom || assignRemarks) && (
                  <Label color="primary" variant="soft" sx={{ mr: 1, fontSize: 10 }}>
                    Configured
                  </Label>
                )}
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ px: 0, pt: 1.5, pb: 0 }}>
              <Stack spacing={1.5}>
                <CustomSelect
                  label="Room Change"
                  options={[{ value: '', label: 'Keep current room' }, ...roomOptions]}
                  value={assignRoom}
                  onChange={(value) => setAssignRoom(value as string)}
                />
                <TextField
                  size="small"
                  label="Remarks / Instruction for Teacher"
                  placeholder="Add notes or specific instructions..."
                  value={assignRemarks}
                  onChange={(event) => setAssignRemarks(event.target.value)}
                  fullWidth
                  multiline
                  rows={2}
                />
              </Stack>
            </AccordionDetails>
          </Accordion>
        </Box>

        {/* Drawer Footer Actions */}
        <Divider sx={{ flexShrink: 0 }} />
        <Stack
          direction="row"
          spacing={1}
          justifyContent="flex-end"
          sx={{ p: 2.5, bgcolor: 'background.paper', flexShrink: 0 }}
        >
          <Button
            size="small"
            variant="outlined"
            disabled={isAssigning}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={() => setAssignDialogOpen(false)}
          >
            Cancel
          </Button>
          <LoadingButton
            variant="contained"
            loading={isAssigning}
            startIcon={<Send />}
            size="small"
            onClick={handleAssignTeacher}
          >
            Assign &amp; Notify
          </LoadingButton>
        </Stack>
      </Drawer>
    </>
  );
}
