import { varAlpha } from 'src/theme/styles';
import { alpha } from '@mui/material/styles';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Box, Stack, Button, Divider, Typography, IconButton } from '@mui/material';

import { useSubstitutionBoard } from './useSubstitutionBoard';

export function SubstitutionReviewDialog({
  model,
}: {
  model: ReturnType<typeof useSubstitutionBoard>;
}) {
  const { auditDialogOpen, setAuditDialogOpen, selectedSubstitution } = model;
  return (
    <>
      {' '}
      <CustomDialog
        open={auditDialogOpen}
        title={
          <Box display="flex" flexDirection="row" gap={1} alignItems="center">
            <Typography variant="h6" fontWeight={700}>
              Audit &amp; Activity Log
            </Typography>
            <CustomTooltip
              arrow
              title="Track all historical changes, status transitions, and user actions for this substitution duty."
            >
              <IconButton size="small" color="info">
                <Iconify icon="lucide:info" width={18} />
              </IconButton>
            </CustomTooltip>
          </Box>
        }
        maxWidth="sm"
        handleClose={() => setAuditDialogOpen(false)}
      >
        <DialogScrollContent>
          {selectedSubstitution && (
            <Box
              sx={{
                p: 1.75,
                mb: 2,
                borderRadius: 1.5,
                bgcolor: (theme) => alpha(theme.palette.info.main, 0.08),
                border: (theme) => `1px solid ${alpha(theme.palette.info.main, 0.18)}`,
              }}
            >
              <Typography variant="subtitle2" fontWeight={700}>
                {selectedSubstitution.period} • Class {selectedSubstitution.className}-
                {selectedSubstitution.divisionName} • {selectedSubstitution.subjectName}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Original Teacher: {selectedSubstitution.originalTeacherName} | Room{' '}
                {selectedSubstitution.roomName}
              </Typography>
            </Box>
          )}

          <Stack spacing={2} sx={{ position: 'relative', px: 1, py: 0.5 }}>
            {(!selectedSubstitution?.auditLog || selectedSubstitution.auditLog.length === 0) && (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ textAlign: 'center', py: 3 }}
              >
                No audit log entries available for this duty.
              </Typography>
            )}

            {selectedSubstitution?.auditLog.map((entry, index, array) => {
              const actionLower = entry.action.toLowerCase();
              let icon = 'solar:history-bold';
              let color: 'error' | 'warning' | 'success' | 'info' | 'primary' = 'primary';

              if (actionLower.includes('rejected') || actionLower.includes('cancelled')) {
                icon = 'solar:close-circle-bold';
                color = 'error';
              } else if (
                actionLower.includes('change requested') ||
                actionLower.includes('conflict')
              ) {
                icon = 'solar:swap-horizontal-bold';
                color = 'warning';
              } else if (
                actionLower.includes('assigned') ||
                actionLower.includes('accepted') ||
                actionLower.includes('completed')
              ) {
                icon = 'solar:user-check-bold';
                color = 'success';
              } else if (actionLower.includes('created') || actionLower.includes('notification')) {
                icon = 'solar:add-circle-bold';
                color = 'info';
              }

              const isLast = index === array.length - 1;

              return (
                <Stack
                  key={`${entry.at}-${index}`}
                  direction="row"
                  spacing={2}
                  sx={{ position: 'relative' }}
                >
                  {/* Connecting Vertical Line */}
                  {!isLast && (
                    <Box
                      sx={{
                        position: 'absolute',
                        left: 17,
                        top: 36,
                        bottom: -16,
                        width: 2,
                        bgcolor: 'divider',
                      }}
                    />
                  )}

                  {/* Status Node Icon */}
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      bgcolor: (theme) => varAlpha(theme.vars.palette[color].mainChannel, 0.12),
                      color: `${color}.main`,
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                      zIndex: 1,
                    }}
                  >
                    <Iconify icon={icon} width={18} />
                  </Box>

                  {/* Entry Card */}
                  <Box
                    sx={{
                      flex: 1,
                      p: 1.75,
                      borderRadius: 1.5,
                      border: (theme) => `1px solid ${theme.palette.divider}`,
                      bgcolor: 'background.paper',
                      boxShadow: (theme) => `0 1px 3px ${alpha(theme.palette.common.black, 0.04)}`,
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      sx={{ mb: 0.75 }}
                    >
                      <Label
                        color="default"
                        variant="soft"
                        sx={{ height: 20, fontSize: 10, fontWeight: 700 }}
                      >
                        {entry.actor}
                      </Label>
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>
                        {entry.at}
                      </Typography>
                    </Stack>
                    <Typography
                      variant="body2"
                      sx={{
                        fontSize: '0.8125rem',
                        color: 'text.primary',
                        fontWeight: 500,
                        lineHeight: 1.4,
                      }}
                    >
                      {entry.action}
                    </Typography>
                  </Box>
                </Stack>
              );
            })}
          </Stack>
        </DialogScrollContent>
        <Divider />
        <Stack direction="row" justifyContent="flex-end" sx={{ p: 2, bgcolor: 'background.paper' }}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<Iconify icon={GlobalIcons.cancel} width={16} />}
            onClick={() => setAuditDialogOpen(false)}
          >
            Close
          </Button>
        </Stack>
      </CustomDialog>
    </>
  );
}
