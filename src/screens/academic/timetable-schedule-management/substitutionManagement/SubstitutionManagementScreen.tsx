'use client';

import dayjs from 'dayjs';
import { alpha } from '@mui/material/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { CustomTabs } from 'src/components/custom-tabs';
import { shikshaMitraToast } from 'src/components/toast';
import { academicPaths } from 'src/constants/academic-menu';
import { Add, FactCheck, PersonOff } from '@mui/icons-material';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { AcademicDatePicker as DatePicker } from 'src/components/academic-date-picker';
import { TimetableSettingsSummaryCards } from 'src/screens/academic/components/AcademicSummaryInsights';
import {
  Box,
  Tab,
  Card,
  Menu,
  Stack,
  Button,
  Tooltip,
  MenuItem,
  IconButton,
  ListItemIcon,
  ListItemText,
} from '@mui/material';

import { todayIso } from './substitutionData';
import { SubstitutionEditor } from './SubstitutionEditor';
import { AvailabilityEditor } from './AvailabilityEditor';
import { useSubstitutionBoard } from './useSubstitutionBoard';
import { DutyActionDialog } from './components/DutyActionDialog';
import { SubstitutionReviewDialog } from './SubstitutionReviewDialog';
import { SubstitutionDetailsDrawer } from './SubstitutionDetailsDrawer';
import { createDefaultTeacherOrigin } from './services/create-substitution-origin';
import { QuickSubstitutionDrawer } from './quick-substitution/QuickSubstitutionDrawer';
import { canSendSubstitutionReminder, substitutionReminderFeedback } from './substitutionReminder';
import {
  mapApiSubstitution,
  defaultSubstitutionForm,
  defaultAvailabilityForm,
} from './substitution-model';
import {
  getActiveFilters,
  SubstitutionActiveFilters,
  SubstitutionFilters as FiltersBar,
} from './components/SubstitutionFilters';

const SubstitutionManagementScreen = () => {
  const model = useSubstitutionBoard();
  const {
    activeTab,
    setActiveTab,
    filters,
    setFilters,
    availabilityDate,
    setAvailabilityDate,
    teacherAvailability,
    setCreateDialogOpen,
    quickSubstitution,
    setQuickSubstitution,
    setAvailabilityDialogOpen,
    setAuditDialogOpen,
    setCameFromAvailability,
    setSelectedSubstitutionId,
    setFormError,
    setAvailabilityError,
    setSubstitutionForm,
    setCreateOriginMode,
    setCreateTeacherOrigin,
    setAvailabilityForm,
    actionAnchor,
    currentEmployee,
    canManageSubstitutions,
    isMyDutiesLoading,
    isMyDutiesFetching,
    isAvailabilityLoading,
    isAvailabilityFetching,
    sendSubstitutionReminder,
    isSendingReminder,
    dutyActions,
    myDutyRows,
    summaryCards,
    actionRow,
    clearFilters,
    updateSubstitution,
    updateSubstitutionStatus,
    closeActionMenu,
    availabilityColumns,
    myDutyColumns,
    renderBoardContent,
  } = model;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <CustomBreadcrumbs
        sx={{ flexShrink: 0 }}
        heading="Substitution Management"
        description="Manage teacher unavailability, substitution duties and daily coverage."
        links={[
          { name: 'Academics', href: academicPaths.dashboard },
          { name: 'Timetable', href: academicPaths.timetable.management },
          { name: 'Substitution Management' },
        ]}
        action={
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <TimetableSettingsSummaryCards cards={summaryCards} buttonSx={{ mb: 0 }} />
            {canManageSubstitutions && (
              <>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<PersonOff />}
                  onClick={() => {
                    setAvailabilityError('');
                    setAvailabilityForm(defaultAvailabilityForm);
                    setAvailabilityDialogOpen(true);
                  }}
                >
                  Mark Unavailable
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Add />}
                  onClick={() => {
                    setFormError('');
                    setSubstitutionForm(defaultSubstitutionForm);
                    setCreateOriginMode('teacher');
                    setCreateTeacherOrigin(createDefaultTeacherOrigin());
                    setCameFromAvailability(false);
                    setCreateDialogOpen(true);
                  }}
                >
                  Create Substitution
                </Button>
              </>
            )}
          </Stack>
        }
      />

      {/* ── Sticky Tabs Card ─────────────────────────────── */}
      <Card
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 10,
          borderRadius: 1,
          flexShrink: 0,
          overflow: 'visible',
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <CustomTabs
            value={activeTab}
            onChange={(_, value) => setActiveTab(value)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ '& .MuiTabs-flexContainer': { gap: 1 } }}
          >
            <Tab
              value="board"
              label="Substitution Board"
              icon={<Iconify icon="mdi:view-dashboard-outline" width={20} />}
              iconPosition="start"
            />
            <Tab
              value="availability"
              label="Teacher Availability"
              icon={<Iconify icon="mdi:account-off-outline" width={20} />}
              iconPosition="start"
            />
            <Tab value="myDuties" label="My Duties" icon={<FactCheck />} iconPosition="start" />
          </CustomTabs>

          {/* Date Picker & Filters Button aligned on the right side of the Tabs row */}
          {(activeTab === 'board' || activeTab === 'availability') && (
            <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2 }}>
              <Stack direction="row" alignItems="center" spacing={0.5}>
                <Tooltip title="Previous Day">
                  <span>
                    <IconButton
                      aria-label="Previous date"
                      size="small"
                      onClick={() =>
                        activeTab === 'board'
                          ? setFilters((current) => ({
                              ...current,
                              filterDate: (current.filterDate || dayjs(todayIso)).subtract(
                                1,
                                'day'
                              ),
                            }))
                          : setAvailabilityDate((current) => current.subtract(1, 'day'))
                      }
                    >
                      <Iconify icon="solar:alt-arrow-left-bold" width={18} />
                    </IconButton>
                  </span>
                </Tooltip>
                <DatePicker
                  label=""
                  showCalendarMarkers={false}
                  value={activeTab === 'board' ? filters.filterDate : availabilityDate}
                  onChange={(newValue) =>
                    activeTab === 'board'
                      ? setFilters((current) => ({ ...current, filterDate: newValue }))
                      : newValue && setAvailabilityDate(newValue.startOf('day'))
                  }
                  slotProps={{
                    textField: {
                      size: 'small',
                      placeholder: 'Select Date',
                      sx: { width: 145 },
                    },
                  }}
                />
                <Tooltip title="Next Day">
                  <span>
                    <IconButton
                      aria-label="Next date"
                      size="small"
                      onClick={() =>
                        activeTab === 'board'
                          ? setFilters((current) => ({
                              ...current,
                              filterDate: (current.filterDate || dayjs(todayIso)).add(1, 'day'),
                            }))
                          : setAvailabilityDate((current) => current.add(1, 'day'))
                      }
                    >
                      <Iconify icon="solar:alt-arrow-right-bold" width={18} />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
              <Button
                size="small"
                variant={
                  (activeTab === 'board' ? filters.filterDate : availabilityDate) &&
                  dayjs(activeTab === 'board' ? filters.filterDate : availabilityDate).isSame(
                    dayjs(todayIso),
                    'day'
                  )
                    ? 'soft'
                    : 'outlined'
                }
                color="primary"
                startIcon={<Iconify icon="mdi:calendar-today" width={16} />}
                onClick={() =>
                  activeTab === 'board'
                    ? setFilters((current) => ({ ...current, filterDate: dayjs(todayIso) }))
                    : setAvailabilityDate(dayjs(todayIso))
                }
                sx={{
                  flexShrink: 0,
                  boxShadow: 'none',
                  '&:hover': {
                    boxShadow: 'none',
                  },
                }}
              >
                Today
              </Button>
              {activeTab === 'board' && (
                <FiltersBar
                  filters={filters}
                  onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
                  onReset={clearFilters}
                />
              )}
            </Stack>
          )}
        </Stack>

        {activeTab === 'board' && getActiveFilters(filters).length > 0 && (
          <Box
            sx={{
              p: 1.5,
              borderTop: (theme) => `1px solid ${theme.palette.divider}`,
              bgcolor: (theme) => alpha(theme.palette.background.neutral, 0.4),
            }}
          >
            <SubstitutionActiveFilters
              filters={filters}
              onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
              onReset={clearFilters}
            />
          </Box>
        )}
      </Card>

      {/* ── Scrollable Tab Content ───────────────────────── */}
      <Scrollbar
        fillContent
        sx={{ flex: 1, minHeight: 0 }}
        slotProps={{
          content: { display: 'flex', flexDirection: 'column', gap: '12px' },
        }}
      >
        {activeTab === 'board' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            {renderBoardContent()}
          </Box>
        )}

        {activeTab === 'availability' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            <CustomizableTable
              tableId="teacher-availability-table"
              tableTitle="Teacher Availability"
              isLoading={isAvailabilityLoading || isAvailabilityFetching}
              data={teacherAvailability}
              columns={availabilityColumns}
            />
          </Box>
        )}

        {activeTab === 'myDuties' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            <CustomizableTable
              tableId="my-duties-table"
              tableTitle="My Substitution Duties"
              data={myDutyRows}
              isLoading={isMyDutiesLoading || isMyDutiesFetching}
              columns={myDutyColumns}
            />
          </Box>
        )}

        {/* ── Action Menu ───────────────────────────── */}
        <Menu
          anchorEl={actionAnchor}
          open={Boolean(actionAnchor)}
          onClose={closeActionMenu}
          PaperProps={{ sx: { maxWidth: 300 } }}
        >
          <MenuItem
            onClick={() => {
              if (actionRow) {
                setSelectedSubstitutionId(actionRow.id);
                setAuditDialogOpen(true);
              }
              closeActionMenu();
            }}
          >
            <ListItemIcon>
              <Iconify icon="mdi:history" />
            </ListItemIcon>
            <ListItemText>View audit log</ListItemText>
          </MenuItem>
          <MenuItem
            disabled={
              !actionRow ||
              !actionRow.isResponseWindowOpen ||
              !['Waiting Ack', 'Assigned'].includes(actionRow.status) ||
              (!canManageSubstitutions &&
                actionRow.substituteTeacherName !== currentEmployee?.employeeName)
            }
            onClick={() => {
              if (actionRow) updateSubstitutionStatus(actionRow.id, 'Acknowledged');
              closeActionMenu();
            }}
          >
            <ListItemIcon>
              <Iconify icon={GlobalIcons.tick} />
            </ListItemIcon>
            <ListItemText>Mark acknowledged</ListItemText>
          </MenuItem>
          <MenuItem
            disabled={
              !actionRow ||
              !['Assigned', 'Waiting Ack', 'Acknowledged'].includes(actionRow.status) ||
              (!canManageSubstitutions &&
                actionRow.substituteTeacherName !== currentEmployee?.employeeName)
            }
            onClick={() => {
              if (actionRow) updateSubstitutionStatus(actionRow.id, 'Completed');
              closeActionMenu();
            }}
          >
            <ListItemIcon>
              <Iconify icon="mdi:check-decagram-outline" />
            </ListItemIcon>
            <ListItemText>Mark completed</ListItemText>
          </MenuItem>
          <MenuItem
            disabled={
              !actionRow ||
              !canManageSubstitutions ||
              isSendingReminder ||
              !canSendSubstitutionReminder(actionRow)
            }
            onClick={async () => {
              if (actionRow) {
                try {
                  const updated = await sendSubstitutionReminder(actionRow.id).unwrap();
                  updateSubstitution(actionRow.id, () => mapApiSubstitution(updated));
                  const { tone, message } = substitutionReminderFeedback(
                    updated.notificationStatus
                  );
                  shikshaMitraToast[tone]({ message });
                } catch {
                  shikshaMitraToast.error({
                    message:
                      'Unable to queue the reminder. Check that the duty is awaiting acknowledgement.',
                  });
                }
              }
              closeActionMenu();
            }}
          >
            <ListItemIcon>
              <Iconify icon="mdi:bell-ring-outline" />
            </ListItemIcon>
            <ListItemText>Send reminder</ListItemText>
          </MenuItem>
          <MenuItem
            disabled={
              !actionRow ||
              ['Completed', 'Cancelled'].includes(actionRow.status) ||
              !canManageSubstitutions
            }
            onClick={() => {
              if (actionRow) updateSubstitutionStatus(actionRow.id, 'Cancelled');
              closeActionMenu();
            }}
          >
            <ListItemIcon>
              <Iconify icon={GlobalIcons.cancel} />
            </ListItemIcon>
            <ListItemText>Cancel substitution</ListItemText>
          </MenuItem>
        </Menu>

        {quickSubstitution && (
          <QuickSubstitutionDrawer
            context={quickSubstitution}
            onClose={() => setQuickSubstitution(null)}
          />
        )}
        <SubstitutionEditor model={model} />
        <SubstitutionDetailsDrawer model={model} />
        <AvailabilityEditor model={model} />
        <SubstitutionReviewDialog model={model} />
        <DutyActionDialog controller={dutyActions} />
      </Scrollbar>
    </Box>
  );
};

export default SubstitutionManagementScreen;
