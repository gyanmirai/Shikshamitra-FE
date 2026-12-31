import React from 'react';
import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Card, Chip, Stack, Button, Typography } from '@mui/material';

import { lectureSlotOptions } from './substitutionData';
import { useSubstitutionColumns } from './useSubstitutionColumns';
import { statusColor, priorityColor, acknowledgementColor } from './substitution-model';

import type { SubstitutionStatus } from './substitutionData';

export function useSubstitutionBoard() {
  const substitutionColumnsState = useSubstitutionColumns();

  const renderSectionHeader = (icon: string, title: string, trailing?: React.ReactNode) => (
    <Stack
      direction="row"
      justifyContent="space-between"
      alignItems="center"
      sx={{ pb: 1.5, mb: 1.5, borderBottom: (theme) => `1px solid ${theme.palette.divider}` }}
    >
      <Stack direction="row" spacing={1} alignItems="center">
        <Box
          sx={{
            width: 32,
            height: 32,
            borderRadius: 1.5,
            display: 'grid',
            placeItems: 'center',
            bgcolor: (theme) => varAlpha(theme.vars.palette.primary.mainChannel, 0.08),
            color: 'primary.main',
            flexShrink: 0,
          }}
        >
          <Iconify icon={icon} width={17} />
        </Box>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
      </Stack>
      {trailing}
    </Stack>
  );

  const renderTimeline = (isBoardView = false) => (
    <Card
      sx={{
        p: 2.5,
        borderRadius: 2,
        boxShadow: 'none',
        border: (theme) => `1px solid ${theme.palette.divider}`,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box sx={isBoardView ? { flexShrink: 0 } : undefined}>
        {renderSectionHeader(
          'mdi:clock-time-four-outline',
          'Today Timeline',
          <Chip
            size="small"
            label={`${substitutionColumnsState.todayRows.length} periods`}
            variant="outlined"
          />
        )}
      </Box>
      <Stack
        spacing={1}
        sx={isBoardView ? { flex: 1, minHeight: 0, overflowY: 'auto', pr: 0.5 } : undefined}
      >
        {substitutionColumnsState.todayRows.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
            No periods scheduled for today.
          </Typography>
        )}
        {[...substitutionColumnsState.todayRows]
          .sort((a, b) => a.startTime.localeCompare(b.startTime))
          .map((item) => (
            <Box
              key={item.id}
              sx={{
                p: 1.5,
                borderRadius: 1.5,
                borderLeftWidth: 3,
                borderLeftStyle: 'solid',
                borderColor:
                  statusColor[item.status] === 'default'
                    ? 'divider'
                    : `${statusColor[item.status]}.main`,
                bgcolor: 'background.paper',
                boxShadow: (theme) => `0 0 0 1px ${theme.palette.divider}`,
                flexShrink: 0,
              }}
            >
              <Stack
                direction={{ xs: 'column', md: 'row' }}
                spacing={1}
                alignItems={{ xs: 'flex-start', md: 'center' }}
                justifyContent="space-between"
              >
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.25 }}>
                    <Typography variant="subtitle2" fontWeight={700}>
                      {item.time}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                      • {item.period} • {item.className}-{item.divisionName} • {item.subjectName}
                    </Typography>
                  </Stack>
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8125rem' }}>
                    <Box component="span" sx={{ color: 'text.primary', fontWeight: 500 }}>
                      {item.originalTeacherName}
                    </Box>{' '}
                    →{' '}
                    <Box
                      component="span"
                      sx={{
                        color: item.substituteTeacherName ? 'text.primary' : 'warning.main',
                        fontWeight: item.substituteTeacherName ? 600 : 500,
                      }}
                    >
                      {item.substituteTeacherName || 'Not assigned'}
                    </Box>
                    {' · '}
                    <Box component="span" sx={{ color: 'text.secondary' }}>
                      Room {item.assignedRoomName || item.roomName}
                    </Box>
                  </Typography>
                </Box>

                <Stack
                  direction="row"
                  spacing={0.75}
                  alignItems="center"
                  flexShrink={0}
                  flexWrap="wrap"
                >
                  <Label
                    color={statusColor[item.status]}
                    variant="soft"
                    sx={{ minWidth: 92, justifyContent: 'center', textAlign: 'center' }}
                  >
                    {item.status}
                  </Label>
                  {item.acknowledgementStatus && (
                    <Label
                      color={acknowledgementColor[item.acknowledgementStatus]}
                      variant="soft"
                      sx={{ minWidth: 92, justifyContent: 'center', textAlign: 'center' }}
                    >
                      {item.acknowledgementStatus}
                    </Label>
                  )}
                  {item.priority && (
                    <Label
                      color={priorityColor[item.priority]}
                      variant="outlined"
                      sx={{ minWidth: 72, justifyContent: 'center', textAlign: 'center' }}
                    >
                      {item.priority}
                    </Label>
                  )}
                </Stack>
              </Stack>
            </Box>
          ))}
      </Stack>
    </Card>
  );

  const renderKanban = () => {
    const columns: { key: SubstitutionStatus; label: string }[] = [
      { key: 'Pending', label: 'Uncovered' },
      { key: 'Waiting Ack', label: 'Waiting Ack' },
      { key: 'Acknowledged', label: 'Acknowledged' },
      { key: 'Completed', label: 'Completed' },
      { key: 'Rejected', label: 'Rejected' },
    ];

    return (
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        spacing={1}
        alignItems="stretch"
        sx={{ flex: 1, minHeight: 0, overflowX: 'auto', pb: 1 }}
      >
        {columns.map((column) => {
          const rows = substitutionColumnsState.filteredSubstitutions.filter(
            (item) => item.status === column.key
          );
          return (
            <Card
              key={column.key}
              sx={{
                p: 1.5,
                borderRadius: 1,
                flex: 1,
                minWidth: 220,
                display: 'flex',
                flexDirection: 'column',
                minHeight: 0,
              }}
            >
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ mb: 1.5, flexShrink: 0 }}
              >
                <Typography variant="subtitle1">{column.label}</Typography>
                <Chip size="small" label={rows.length} variant="outlined" />
              </Stack>
              <Stack spacing={1} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', pr: 0.5 }}>
                {rows.length === 0 && (
                  <Box sx={{ p: 2, textAlign: 'center', color: 'text.secondary' }}>
                    <Typography variant="body2">No duties here</Typography>
                  </Box>
                )}
                {rows.map((item) => (
                  <Box
                    key={item.id}
                    sx={{
                      p: 1.25,
                      borderRadius: 1,
                      border: (theme) => `1px solid ${theme.palette.divider}`,
                      flexShrink: 0,
                    }}
                  >
                    <Typography variant="subtitle2">
                      {item.period} | {item.className}-{item.divisionName} | {item.subjectName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      Original: {item.originalTeacherName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      Substitute: {item.substituteTeacherName || 'Not Assigned'}
                    </Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
                      <Chip
                        size="small"
                        label={item.priority}
                        color={priorityColor[item.priority]}
                        variant="outlined"
                      />
                      {substitutionColumnsState.renderConflict(
                        item.conflictStatus,
                        item.conflictReason
                      )}
                    </Stack>
                    {substitutionColumnsState.canManageSubstitutions && (
                      <Button
                        size="small"
                        fullWidth
                        variant="outlined"
                        startIcon={
                          <Iconify
                            icon={
                              item.substituteTeacherName
                                ? 'mdi:swap-horizontal'
                                : 'mdi:account-plus-outline'
                            }
                            width={16}
                          />
                        }
                        sx={{ mt: 1 }}
                        onClick={() => substitutionColumnsState.openAssignDialog(item.id)}
                      >
                        {item.substituteTeacherName ? 'Reassign' : 'Assign Teacher'}
                      </Button>
                    )}
                  </Box>
                ))}
              </Stack>
            </Card>
          );
        })}
      </Stack>
    );
  };

  const renderCalendarView = () => (
    <Card
      sx={{
        p: 2,
        borderRadius: 1,
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: 0,
      }}
    >
      <Typography variant="h6" sx={{ mb: 1.5, flexShrink: 0 }}>
        Calendar View
      </Typography>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1}
        flexWrap="wrap"
        useFlexGap
        sx={{ flex: 1, minHeight: 0, overflowY: 'auto', pr: 0.5 }}
      >
        {lectureSlotOptions.map((slot) => {
          const rows = substitutionColumnsState.filteredSubstitutions.filter(
            (item) => item.period === slot.value
          );
          return (
            <Box
              key={slot.value}
              sx={{
                p: 1.5,
                borderRadius: 1,
                border: (theme) => `1px solid ${theme.palette.divider}`,
                flex: '1 1 180px',
              }}
            >
              <Typography variant="subtitle2">{slot.label}</Typography>
              <Stack spacing={1} sx={{ mt: 1 }}>
                {rows.length === 0 ? (
                  <Typography variant="caption" color="text.secondary">
                    No substitution
                  </Typography>
                ) : (
                  rows.map((row) => (
                    <Chip
                      key={row.id}
                      label={`${row.className}-${row.divisionName} ${row.subjectName}`}
                      size="small"
                      color={statusColor[row.status]}
                      variant="outlined"
                    />
                  ))
                )}
              </Stack>
            </Box>
          );
        })}
      </Stack>
    </Card>
  );

  const renderBoardContent = () => {
    if (substitutionColumnsState.boardView === 'kanban') return renderKanban();
    if (substitutionColumnsState.boardView === 'timeline') return renderTimeline(true);
    if (substitutionColumnsState.boardView === 'calendar') return renderCalendarView();

    return (
      <CustomizableTable
        tableId="substitution-board-table"
        tableTitle="Substitution Board"
        data={substitutionColumnsState.filteredSubstitutions}
        columns={substitutionColumnsState.substitutionColumns}
        isLoading={
          substitutionColumnsState.isSubstitutionsLoading ||
          substitutionColumnsState.isSubstitutionsFetching
        }
      />
    );
  };
  return { ...substitutionColumnsState, renderBoardContent };
}
