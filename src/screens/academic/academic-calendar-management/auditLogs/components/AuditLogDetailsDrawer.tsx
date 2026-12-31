'use client';

import { LoadingButton } from '@mui/lab';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { alpha, useTheme } from '@mui/material/styles';
import { shikshaMitraToast } from 'src/components/toast';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { Box, Stack, Drawer, Avatar, Tooltip, IconButton, Typography } from '@mui/material';

import AuditDiffViewer from './AuditDiffViewer';
import AuditImpactPanel from './AuditImpactPanel';
import AuditReviewNotes from './AuditReviewNotes';
import AuditRiskBadge from './badges/AuditRiskBadge';
import AuditMetadataPanel from './AuditMetadataPanel';
import AuditApprovalTrail from './AuditApprovalTrail';
import { getAuditActionAppearance } from './badges/AuditActionBadge';
import { AuditApprovalStatus } from '../types/auditLogs.types';
import { AuditDetailSection as Section } from './AuditDetailSection';
import { getUserInitials, formatAuditTimestamp } from '../utils/auditFormatters';
import { APPROVAL_LABELS, APPROVAL_COLOR_KEYS } from '../constants/auditLogs.constants';

import type { AuditLog } from '../types/auditLogs.types';

interface Props {
  open: boolean;
  onClose: () => void;
  log?: AuditLog | null;
  loading?: boolean;
  // Permissions
  canViewSensitiveMetadata?: boolean;
  canRestore?: boolean;
  canAddReviewNote?: boolean;
  canViewAIInsights?: boolean;
  // Handlers
  onRestore?: (log: AuditLog) => void;
  onAddNote?: (log: AuditLog, note: string) => Promise<void> | void;
  onAIExplain?: (log: AuditLog) => void;
}

/** Full-screen detail drawer with all audit intelligence panels. */
const AuditLogDetailsDrawer = ({
  open,
  onClose,
  log,
  loading,
  canViewSensitiveMetadata = true,
  canRestore = false,
  canAddReviewNote = false,
  canViewAIInsights = false,
  onRestore,
  onAddNote,
  onAIExplain,
}: Props) => {
  const theme = useTheme();

  const handleCopyId = () => {
    if (!log) return;
    navigator.clipboard.writeText(log.id);
    shikshaMitraToast.success({ message: 'Log ID copied' });
  };

  const handleAddNote = async (note: string) => {
    if (!log || !onAddNote) return;
    await onAddNote(log, note);
    shikshaMitraToast.success({ message: 'Review note added' });
  };

  const recordName =
    log?.entityName && log.entityName !== log.actionLabel ? log.entityName : undefined;

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        backdrop: {
          sx: {
            bgcolor: 'rgba(15, 23, 42, 0.44)',
            backdropFilter: 'blur(3px)',
          },
        },
      }}
      PaperProps={{
        role: 'dialog',
        'aria-modal': true,
        'aria-label': 'Calendar Audit Details',
        sx: {
          width: { xs: '100%', sm: 540, md: 600 },
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          boxShadow: '-8px 0 24px -4px rgba(0, 0, 0, 0.08)',
        },
      }}
    >
      {/* Header */}
      <Box
        component="header"
        sx={{
          p: 2,
          flexShrink: 0,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        {loading || !log ? (
          <Box sx={{ py: 2, textAlign: 'center' }}>
            <Iconify icon="svg-spinners:90-dots-with-circle" width={28} />
            <Typography variant="caption" color="text.secondary" display="block" mt={1}>
              Loading audit details...
            </Typography>
          </Box>
        ) : (
          <AuditRecordHeader log={log} recordName={recordName} onClose={onClose} />
        )}
      </Box>

      {/* Body */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          p: 2,
          backgroundColor: alpha(theme.palette.grey[500], 0.06),
        }}
      >
        {!loading && log && (
          <Stack spacing={1}>
            {/* Change Details */}
            <Section
              icon="mdi:clipboard-text-outline"
              title="Change Details"
              subtitle="What happened, to which record, and why"
            >
              <Stack spacing={0}>
                <DetailRow label="Action" value={log.actionLabel} />
                {recordName && <DetailRow label="Record" value={recordName} />}
                <DetailRow label="Record Type" value={log.entityType ?? undefined} />
                <DetailRow
                  label="Reason"
                  value={log.reason || 'No reason provided'}
                  muted={!log.reason}
                />
                {log.correlationId && (
                  <DetailRow label="Correlation ID" value={log.correlationId} mono last />
                )}
              </Stack>
            </Section>

            {/* Diff */}
            <Section
              icon="mdi:compare-horizontal"
              title="Before vs After"
              subtitle="Field-by-field values before and after this change"
            >
              <AuditDiffViewer diff={log.diff} variant="full" />
            </Section>

            {/* Impact */}
            <Section
              icon="mdi:radar"
              title="Calendar Impact"
              subtitle="Downstream effect on timetables, exams, students and more"
            >
              <AuditImpactPanel impact={log.impact} impactLevel={log.impactLevel} />
            </Section>

            {/* Approval Trail */}
            {log.approvalTrail && log.approvalTrail.length > 0 && (
              <Section
                icon="mdi:check-decagram-outline"
                title="Approval Trail"
                subtitle="Who reviewed and approved this change"
              >
                <AuditApprovalTrail steps={log.approvalTrail} />
              </Section>
            )}

            {/* Metadata */}
            <Section
              icon="mdi:server-network"
              title="Technical Metadata"
              subtitle="Device, network, and request details"
              defaultExpanded={false}
            >
              <AuditMetadataPanel
                metadata={log.metadata}
                showSensitive={canViewSensitiveMetadata}
              />
            </Section>

            {/* Related Records */}
            {log.relatedRecords && log.relatedRecords.length > 0 && (
              <Section
                icon="mdi:link-variant"
                title="Related Records"
                subtitle="Other records connected to this change"
                defaultExpanded={false}
              >
                <Stack spacing={1}>
                  {log.relatedRecords.map((r, i) => (
                    <Stack
                      key={`${r.name}-${i}`}
                      direction="row"
                      alignItems="center"
                      gap={1}
                      sx={{
                        py: 0.75,
                        cursor: r.href ? 'pointer' : 'default',
                        '&:hover': r.href ? { color: 'primary.main' } : {},
                      }}
                    >
                      <Iconify icon="mdi:chevron-right" width={14} color="text.secondary" />
                      <Typography variant="caption" color="text.secondary">
                        {r.type}:
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {r.name}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              </Section>
            )}

            {/* Review Notes */}
            <Section
              icon="mdi:comment-text-outline"
              title="Comments / Review Notes"
              subtitle="Discussion and follow-ups on this change"
            >
              <AuditReviewNotes
                notes={log.reviewNotes}
                canAddNote={canAddReviewNote}
                onAdd={handleAddNote}
              />
            </Section>
          </Stack>
        )}
      </Box>

      {/* Footer Actions */}
      {!loading && log && canRestore && log.isRollbackAvailable && (
        <Box
          sx={{
            p: 2,
            borderTop: `1px solid ${theme.palette.divider}`,
            backgroundColor: 'background.paper',
          }}
        >
          <Stack direction="row" justifyContent="flex-end">
            <LoadingButton
              size="small"
              variant="outlined"
              color="warning"
              startIcon={<Iconify icon="mdi:undo-variant" width={16} />}
              onClick={() => onRestore?.(log)}
            >
              Restore
            </LoadingButton>
          </Stack>
        </Box>
      )}
    </Drawer>
  );
};

function AuditRecordHeader({
  log,
  recordName,
  onClose,
}: {
  log: AuditLog;
  recordName?: string;
  onClose: () => void;
}) {
  const theme = useTheme();
  const appearance = getAuditActionAppearance(log.action);
  const actionColor =
    appearance.colorKey === 'default'
      ? theme.palette.text.secondary
      : theme.palette[appearance.colorKey].main;
  const timestamp = formatAuditTimestamp(log.timestamp);
  const actorName = log.changedByName?.trim();
  const actorRole = log.changedByRole?.trim();
  const showActorRole = actorRole && actorRole.toLowerCase() !== actorName?.toLowerCase();
  const approvalStatus = log.approvalStatus ?? AuditApprovalStatus.NotRequired;
  const approvalLabel = APPROVAL_LABELS[approvalStatus];
  const showApproval = approvalStatus !== AuditApprovalStatus.NotRequired && Boolean(approvalLabel);

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="flex-start" spacing={1.25}>
        <Avatar
          variant="circular"
          sx={{
            width: 40,
            height: 40,
            flexShrink: 0,
            bgcolor: alpha(actionColor, 0.12),
            color: actionColor,
          }}
        >
          <Iconify icon={appearance.icon} width={22} aria-hidden />
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={0.5} useFlexGap flexWrap="wrap">
            <Typography
              component="h2"
              variant="h6"
              sx={{ color: actionColor, lineHeight: 1.25, overflowWrap: 'anywhere', minWidth: 0 }}
            >
              {log.actionLabel}
            </Typography>
            <InfoTooltipIcon
              label="Calendar audit information"
              title="Review the recorded calendar change, its actor, and its timestamp."
              compact
            />
          </Stack>
          {(recordName || log.entityType) && (
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              {recordName && (
                <Box component="strong" sx={{ color: 'text.primary' }}>
                  {recordName}
                </Box>
              )}
              {recordName && log.entityType && ' · '}
              {log.entityType}
            </Typography>
          )}
        </Box>
        <IconButton
          type="button"
          aria-label="Close calendar audit details"
          onClick={onClose}
          sx={{ flexShrink: 0 }}
        >
          <Iconify icon="mdi:close" width={20} aria-hidden />
        </IconButton>
      </Stack>

      <Box
        component="dl"
        aria-label="Audit record"
        sx={{
          m: 0,
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
          border: 1,
          borderColor: 'divider',
          borderRadius: 1.25,
          bgcolor: 'background.neutral',
        }}
      >
        <Stack spacing={0.5} sx={{ p: 1.25, minWidth: 0 }}>
          <Typography component="dt" variant="caption" color="text.secondary">
            Changed by
          </Typography>
          <Stack
            component="dd"
            direction="row"
            alignItems="center"
            gap={1}
            sx={{ m: 0, minWidth: 0 }}
          >
            <Avatar
              aria-hidden
              sx={{
                width: 28,
                height: 28,
                flexShrink: 0,
                fontSize: 11,
                fontWeight: 700,
                bgcolor: alpha(theme.palette.primary.main, 0.12),
                color: 'primary.main',
              }}
            >
              {getUserInitials(actorName)}
            </Avatar>
            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography variant="subtitle2">{actorName || 'User not recorded'}</Typography>
              {showActorRole && (
                <Typography variant="caption" color="text.secondary">
                  {actorRole}
                </Typography>
              )}
            </Box>
          </Stack>
        </Stack>
        <Stack
          spacing={0.5}
          sx={{
            p: 1.25,
            minWidth: 0,
            borderTop: { xs: 1, sm: 0 },
            borderInlineStartWidth: { xs: 0, sm: 1 },
            borderInlineStartStyle: 'solid',
            borderColor: 'divider',
          }}
        >
          <Typography component="dt" variant="caption" color="text.secondary">
            Recorded at
          </Typography>
          <Box component="dd" sx={{ m: 0, minHeight: 28, display: 'flex', alignItems: 'center' }}>
            <Tooltip title={timestamp.full}>
              <Typography
                component="time"
                dateTime={log.timestamp}
                variant="body2"
                sx={{ overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' }}
              >
                {timestamp.label}
              </Typography>
            </Tooltip>
          </Box>
        </Stack>
      </Box>

      {(log.riskLevel != null || showApproval) && (
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
          <AuditRiskBadge level={log.riskLevel} />
          {showApproval && (
            <Label
              variant="soft"
              color={APPROVAL_COLOR_KEYS[approvalStatus] as any}
              sx={{ fontWeight: 600, fontSize: 10 }}
            >
              {approvalLabel}
            </Label>
          )}
        </Stack>
      )}
    </Stack>
  );
}

const DetailRow = ({
  label,
  value,
  children,
  mono,
  muted,
  last,
}: {
  label: string;
  value?: string;
  children?: React.ReactNode;
  mono?: boolean;
  muted?: boolean;
  last?: boolean;
}) => {
  const isEmpty = !children && !value;
  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={1}
      sx={{
        py: 1,
        minHeight: 34,
        borderBottom: last ? 'none' : (theme) => `1px dashed ${theme.palette.divider}`,
      }}
    >
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ width: 110, flexShrink: 0, fontWeight: 500 }}
      >
        {label}
      </Typography>
      {children ||
        (isEmpty ? (
          <Typography variant="caption" color="text.disabled">
            —
          </Typography>
        ) : (
          <Tooltip title={mono ? value : ''} placement="top">
            <Typography
              variant="caption"
              fontWeight={600}
              sx={{
                fontFamily: mono ? 'monospace' : 'inherit',
                fontSize: mono ? 11 : undefined,
                color: muted ? 'text.disabled' : 'text.primary',
                minWidth: 0,
              }}
              noWrap
            >
              {value}
            </Typography>
          </Tooltip>
        ))}
    </Stack>
  );
};

export default AuditLogDetailsDrawer;
