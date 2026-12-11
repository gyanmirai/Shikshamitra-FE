'use client';

import dayjs from 'dayjs';
import { useId, useMemo, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import {
  Box,
  Stack,
  Paper,
  Collapse,
  Accordion,
  ButtonBase,
  Typography,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';

import VersionDiffTable from './VersionDiffTable';
import { materializePolicyVersion } from '../../utils/policy-version-page';

import type { PolicyVersion } from '../../hooks/useFinancePolicyVersion';
import type { VersionValueContext } from './finance-policy-version-formatters';

const ACTION_LABELS: Record<string, string> = {
  created: 'Policy created',
  create: 'Policy created',
  updated: 'Policy updated',
  update: 'Policy updated',
  edited: 'Policy updated',
  cloned: 'Policy cloned',
  clone: 'Policy cloned',
  archived: 'Policy archived',
  archive: 'Policy archived',
  unarchived: 'Policy restored',
  unarchive: 'Policy restored',
  activated: 'Policy activated',
  activate: 'Policy activated',
};

const ACTION_ICONS: Record<string, string> = {
  created: 'mdi:file-document-plus-outline',
  create: 'mdi:file-document-plus-outline',
  updated: 'mdi:pencil-outline',
  update: 'mdi:pencil-outline',
  edited: 'mdi:pencil-outline',
  cloned: 'mdi:content-copy',
  clone: 'mdi:content-copy',
  archived: 'mdi:archive-outline',
  archive: 'mdi:archive-outline',
  unarchived: 'mdi:archive-arrow-up-outline',
  unarchive: 'mdi:archive-arrow-up-outline',
  activated: 'mdi:check-circle-outline',
  activate: 'mdi:check-circle-outline',
};

export default function PolicyAuditTimeline({
  versions,
  totalCount = versions.length,
  valueContext,
}: {
  versions: PolicyVersion[];
  totalCount?: number;
  valueContext: VersionValueContext;
}) {
  const id = useId();
  const singleEvent = totalCount === 1 && versions.length === 1;
  const [collapsedDates, setCollapsedDates] = useState<Set<string>>(new Set());
  const [expandedEvents, setExpandedEvents] = useState(
    () => new Set(singleEvent ? [versions[0].eventId] : [])
  );
  const grouped = useMemo(
    () =>
      versions.reduce<Record<string, PolicyVersion[]>>((groups, version) => {
        const date = dayjs(version.createdAt);
        const key = date.isValid() ? date.format('YYYY-MM-DD') : 'unknown';
        (groups[key] ||= []).push(version);
        return groups;
      }, {}),
    [versions]
  );

  const toggleDate = (date: string) => {
    setCollapsedDates((previous) => {
      const next = new Set(previous);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  };

  return (
    <Stack spacing={1.75} component="section" aria-label="Recorded activity">
      {Object.entries(grouped).map(([date, entries]) => {
        const expanded = singleEvent || !collapsedDates.has(date);
        const headingId = `${id}-date-${date}`;
        const contentId = `${id}-events-${date}`;
        const dateLabel =
          date === 'unknown' ? (
            'Date unavailable'
          ) : (
            <Box component="time" dateTime={date}>
              {dayjs(date).format('D MMM YYYY')}
            </Box>
          );
        return (
          <Stack key={date} spacing={0.75}>
            <Typography id={headingId} variant="caption" component="h3" color="text.secondary">
              {singleEvent ? (
                dateLabel
              ) : (
                <ButtonBase
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={contentId}
                  onClick={() => toggleDate(date)}
                  sx={{
                    width: 1,
                    minHeight: 32,
                    justifyContent: 'flex-start',
                    gap: 1,
                    borderRadius: 1,
                    color: 'inherit',
                    font: 'inherit',
                    '&:hover': { bgcolor: 'action.hover' },
                    '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
                    '@media (any-pointer: coarse)': { minHeight: 44 },
                  }}
                >
                  {dateLabel}
                  <Box component="span" aria-hidden>
                    ·
                  </Box>
                  <span>
                    {entries.length} {entries.length === 1 ? 'event' : 'events'}
                  </span>
                  <Iconify
                    icon="eva:arrow-ios-downward-fill"
                    width={16}
                    sx={{ ml: 'auto', transform: expanded ? 'rotate(180deg)' : 'none' }}
                  />
                </ButtonBase>
              )}
            </Typography>
            <Collapse in={expanded} unmountOnExit>
              <Paper
                id={contentId}
                role="region"
                variant="outlined"
                aria-labelledby={headingId}
                sx={{ borderRadius: 1.5, bgcolor: 'background.paper', overflow: 'hidden' }}
              >
                {entries.map((version, index) => {
                  const timestamp = dayjs(version.createdAt);
                  const actor = version.actor || 'System';
                  const action = version.action.toLowerCase();
                  const eventExpanded = expandedEvents.has(version.eventId);
                  const inspected = eventExpanded ? materializePolicyVersion(version) : version;
                  const hasChanges =
                    version.snapshotJson !== undefined || version.changedFields.length > 0;
                  const detailLabel = hasChanges ? 'changes' : 'event details';
                  const changeReason = version.changeReason?.trim();
                  const isPositive = action.startsWith('activat') || action.startsWith('creat');

                  return (
                    <Accordion
                      key={version.eventId}
                      slots={{ heading: 'h4' }}
                      disableGutters
                      expanded={eventExpanded}
                      onChange={(_event, isExpanded) =>
                        setExpandedEvents((previous) => {
                          const next = new Set(previous);
                          if (isExpanded) next.add(version.eventId);
                          else next.delete(version.eventId);
                          return next;
                        })
                      }
                      sx={{
                        boxShadow: 'none',
                        bgcolor: 'transparent',
                        borderTop: index === 0 ? 0 : 1,
                        borderColor: 'divider',
                        '&::before': { display: 'none' },
                      }}
                    >
                      <AccordionSummary
                        id={`${id}-event-${version.eventId}`}
                        aria-controls={`${id}-changes-${version.eventId}`}
                        expandIcon={<Iconify icon="eva:arrow-ios-downward-fill" width={18} />}
                        sx={{
                          minHeight: 52,
                          px: { xs: 1, sm: 1.5 },
                          gap: 1,
                          '& .MuiAccordionSummary-content': {
                            my: 1,
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 1,
                            minWidth: 0,
                          },
                        }}
                      >
                        <Box
                          component="span"
                          sx={(theme) => ({
                            width: 32,
                            height: 32,
                            borderRadius: 1,
                            display: 'grid',
                            placeItems: 'center',
                            flexShrink: 0,
                            color: isPositive ? 'success.main' : 'text.secondary',
                            bgcolor: isPositive ? 'success.lighter' : 'background.neutral',
                            ...(isPositive &&
                              theme.applyStyles('dark', {
                                bgcolor: 'success.darker',
                                color: 'success.light',
                              })),
                          })}
                        >
                          <Iconify icon={ACTION_ICONS[action] || 'mdi:history'} width={17} />
                        </Box>
                        <Stack
                          component="span"
                          sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}
                        >
                          <Typography component="span" variant="subtitle2">
                            {ACTION_LABELS[action] || 'Policy changed'}
                          </Typography>
                          <Typography component="span" variant="caption" color="text.secondary">
                            {actor}
                            {timestamp.isValid() && (
                              <>
                                {' · '}
                                <Box component="time" dateTime={timestamp.toISOString()}>
                                  {timestamp.format('hh:mm A')}
                                </Box>
                              </>
                            )}
                          </Typography>
                        </Stack>
                        <Typography
                          component="span"
                          variant="caption"
                          color="text.primary"
                          sx={{ ml: 'auto', maxWidth: '40%', fontWeight: 'fontWeightMedium' }}
                        >
                          {eventExpanded ? `Hide ${detailLabel}` : `View ${detailLabel}`}
                        </Typography>
                      </AccordionSummary>
                      <AccordionDetails
                        sx={{ px: { xs: 1, sm: 1.5 }, pl: { sm: 6.5 }, pt: 0, pb: 1 }}
                      >
                        {changeReason && (
                          <Box sx={{ mb: 1 }}>
                            <Typography variant="caption" color="text.secondary" display="block">
                              Change reason
                            </Typography>
                            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                              {changeReason}
                            </Typography>
                          </Box>
                        )}
                        {eventExpanded &&
                          (hasChanges ? (
                            <VersionDiffTable
                              selectedVersion={inspected}
                              valueContext={valueContext}
                              showSummary={false}
                              showChangesHeading={false}
                              compact
                              noChangesMessage="No changes recorded"
                            />
                          ) : (
                            <Typography variant="body2" color="text.secondary">
                              No changes recorded
                            </Typography>
                          ))}
                      </AccordionDetails>
                    </Accordion>
                  );
                })}
              </Paper>
            </Collapse>
          </Stack>
        );
      })}
    </Stack>
  );
}
