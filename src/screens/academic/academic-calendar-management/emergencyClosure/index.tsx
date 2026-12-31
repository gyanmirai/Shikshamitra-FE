'use client';

import type { LabelColor } from 'src/components/label';

import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { alpha } from '@mui/material/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import SubmitButton from 'src/components/submit-button';
import CancelButton from 'src/components/cancel-button';
import CustomTooltip from 'src/components/custom-tooltip';
import { academicPaths } from 'src/constants/academic-menu';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { TimePicker, renderTimeViewClock } from '@mui/x-date-pickers';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { AcademicDatePicker as DatePicker } from 'src/components/academic-date-picker';
import { CalendarDayStatus, CALENDAR_DAY_STATUS_LABELS } from 'src/enums/academic-calendar';
import {
  Box,
  Tab,
  Tabs,
  Grid,
  Stack,
  Alert,
  Paper,
  Switch,
  Button,
  Divider,
  Checkbox,
  TextField,
  FormLabel,
  FormGroup,
  Typography,
  FormControl,
  DialogActions,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import { useEmergencyClosures } from './useEmergencyClosures';
import { statusColor, shakeKeyframes, closureAudiences } from './closure-fields';

const EmergencyClosureScreen = () => {
  const {
    theme,
    addDialog,
    cancelDialog,
    viewDialog,
    confirmDiscardDialog,
    selectedClosure,
    viewingClosure,
    editingClosureId,
    activeStatusTab,
    setActiveStatusTab,
    standards,
    canDeclare,
    isLoading,
    creating,
    updating,
    cancelling,
    formik,
    statusTabs,
    filteredData,
    getScopeLabel,
    formatTimeRange,
    handleAttemptCloseAddDialog,
    handleConfirmDiscard,
    handleDeclareClick,
    handleCancelClosure,
    columns,
  } = useEmergencyClosures();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, height: '100%' }}>
      <CustomBreadcrumbs
        heading="Emergency Closure"
        description="Review declared emergency closures and add a new closure when school operations need to pause."
        links={[
          { name: 'Academics', href: academicPaths.dashboard },
          { name: 'Academic Calendar', href: academicPaths.academicCalendar.dashboard },
          { name: 'Emergency Closure' },
        ]}
        action={
          <SubmitButton
            type="button"
            buttonText="Declare Closure"
            disabled={!canDeclare}
            startIcon={<Iconify icon="mdi:alert-octagon-outline" width={18} />}
            onClick={handleDeclareClick}
          />
        }
      />

      {!canDeclare && (
        <Alert
          severity="warning"
          icon={<Iconify icon="mdi:lock-outline" />}
          sx={{ borderRadius: 2 }}
        >
          You do not have permission to declare an emergency closure.
        </Alert>
      )}

      {/* Status Filter Tab Bar (SKILL.md Section 2.9.5) */}
      <Tabs
        value={activeStatusTab}
        onChange={(_, v) => setActiveStatusTab(v)}
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          mb: 0.5,
        }}
      >
        {statusTabs.map((tab) => (
          <Tab
            key={String(tab.value)}
            value={tab.value}
            label={
              <Box display="flex" gap={1} alignItems="center">
                <span>{tab.label}</span>
                <Label color={tab.color as LabelColor}>{tab.count}</Label>
              </Box>
            }
          />
        ))}
      </Tabs>

      <CustomizableTable
        tableTitle="Emergency Closures"
        tableId="emergency-closure-table"
        isLoading={isLoading}
        isPagination
        isSearch
        isFilter
        isShowedDense
        columns={columns}
        data={filteredData}
        noDataText=" No emergency closures declared yet"
      />

      <CustomDialog
        open={addDialog.value}
        handleClose={handleAttemptCloseAddDialog}
        title={
          <Box display="flex" flexDirection="row" gap={1} alignItems="center" component="span">
            <Typography variant="h6" fontWeight={700}>
              {editingClosureId ? 'Edit Emergency Closure' : 'Declare Emergency Closure'}
            </Typography>
            <CustomTooltip
              arrow
              placement="right"
              title="Declaring a closure marks the selected date range as emergency non-working time, notifies the selected audiences, and flags affected academic activities when auto-scan is on."
            >
              <Iconify
                icon={GlobalIcons.info}
                color="info.main"
                width={16}
                height={16}
                sx={{ cursor: 'pointer' }}
              />
            </CustomTooltip>
          </Box>
        }
        maxWidth="md"
      >
        <DialogScrollContent>
          <Grid container spacing={2}>
            <Grid
              size={{ xs: 12, sm: 6 }}
              sx={{
                animation:
                  formik.touched.startDate && Boolean(formik.errors.startDate)
                    ? `${shakeKeyframes} 0.4s ease-in-out`
                    : 'none',
              }}
            >
              <DatePicker
                label="Start Date *"
                value={formik.values.startDate ? dayjs(formik.values.startDate) : null}
                blockedDayTypes={[]}
                helperText={
                  formik.touched.startDate ? (formik.errors.startDate as string) : undefined
                }
                onChange={(val) => {
                  const nextValue = val ? val.format('YYYY-MM-DDTHH:mm:ssZ') : null;
                  formik.setFieldValue('date', nextValue);
                  formik.setFieldValue('startDate', nextValue);
                  if (
                    !formik.values.endDate ||
                    (nextValue && dayjs(formik.values.endDate).isBefore(val, 'day'))
                  ) {
                    formik.setFieldValue('endDate', nextValue);
                  }
                }}
                disablePast
                slotProps={{
                  textField: {
                    fullWidth: true,
                    size: 'small',
                    error: formik.touched.startDate && Boolean(formik.errors.startDate),
                    helperText: formik.touched.startDate
                      ? (formik.errors.startDate as string)
                      : undefined,
                  },
                }}
              />
            </Grid>

            <Grid
              size={{ xs: 12, sm: 6 }}
              sx={{
                animation:
                  formik.touched.endDate && Boolean(formik.errors.endDate)
                    ? `${shakeKeyframes} 0.4s ease-in-out`
                    : 'none',
              }}
            >
              <DatePicker
                label="End Date *"
                value={formik.values.endDate ? dayjs(formik.values.endDate) : null}
                blockedDayTypes={[]}
                helperText={formik.touched.endDate ? (formik.errors.endDate as string) : undefined}
                onChange={(val) =>
                  formik.setFieldValue('endDate', val ? val.format('YYYY-MM-DDTHH:mm:ssZ') : null)
                }
                disablePast
                minDate={formik.values.startDate ? dayjs(formik.values.startDate) : undefined}
                slotProps={{
                  textField: {
                    fullWidth: true,
                    size: 'small',
                    error: formik.touched.endDate && Boolean(formik.errors.endDate),
                    helperText: formik.touched.endDate
                      ? (formik.errors.endDate as string)
                      : undefined,
                  },
                }}
              />
            </Grid>

            <Grid
              size={{ xs: 12 }}
              sx={{
                animation:
                  formik.touched.title && Boolean(formik.errors.title)
                    ? `${shakeKeyframes} 0.4s ease-in-out`
                    : 'none',
              }}
            >
              <TextField
                fullWidth
                size="small"
                label="Title *"
                name="title"
                value={formik.values.title}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={formik.touched.title && Boolean(formik.errors.title)}
                helperText={formik.touched.title && formik.errors.title}
              />
            </Grid>

            <Grid
              size={{ xs: 12 }}
              sx={{
                animation:
                  formik.touched.description && Boolean(formik.errors.description)
                    ? `${shakeKeyframes} 0.4s ease-in-out`
                    : 'none',
              }}
            >
              <TextField
                fullWidth
                size="small"
                multiline
                rows={3}
                label="Reason / Description *"
                name="description"
                value={formik.values.description}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={formik.touched.description && Boolean(formik.errors.description)}
                helperText={formik.touched.description && formik.errors.description}
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Stack spacing={1.5}>
                  <FormControlLabel
                    sx={{ m: 0 }}
                    control={
                      <Switch
                        checked={formik.values.hasTimeRange}
                        onChange={(e) => {
                          formik.setFieldValue('hasTimeRange', e.target.checked);
                          if (!e.target.checked) {
                            formik.setFieldValue('startTime', '');
                            formik.setFieldValue('endTime', '');
                          }
                        }}
                        color="warning"
                      />
                    }
                    label={
                      <Box ml={1}>
                        <Typography variant="body2" fontWeight={700}>
                          Partial-day closure
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Turn on when school is closed only for selected hours.
                        </Typography>
                      </Box>
                    }
                  />

                  {formik.values.hasTimeRange && (
                    <Grid container spacing={2}>
                      <Grid
                        size={{ xs: 12, sm: 6 }}
                        sx={{
                          animation:
                            formik.touched.startTime && Boolean(formik.errors.startTime)
                              ? `${shakeKeyframes} 0.4s ease-in-out`
                              : 'none',
                        }}
                      >
                        <TimePicker
                          label="Start Time *"
                          value={
                            formik.values.startTime
                              ? dayjs(`2000-01-01T${formik.values.startTime}`)
                              : null
                          }
                          onChange={(val) =>
                            formik.setFieldValue(
                              'startTime',
                              val && val.isValid() ? val.format('HH:mm') : ''
                            )
                          }
                          viewRenderers={{
                            hours: renderTimeViewClock,
                            minutes: renderTimeViewClock,
                          }}
                          slotProps={{
                            textField: {
                              fullWidth: true,
                              size: 'small',
                              name: 'startTime',
                              onBlur: formik.handleBlur,
                              error: formik.touched.startTime && Boolean(formik.errors.startTime),
                              helperText: formik.touched.startTime
                                ? (formik.errors.startTime as string)
                                : undefined,
                            },
                          }}
                        />
                      </Grid>
                      <Grid
                        size={{ xs: 12, sm: 6 }}
                        sx={{
                          animation:
                            formik.touched.endTime && Boolean(formik.errors.endTime)
                              ? `${shakeKeyframes} 0.4s ease-in-out`
                              : 'none',
                        }}
                      >
                        <TimePicker
                          label="End Time *"
                          value={
                            formik.values.endTime
                              ? dayjs(`2000-01-01T${formik.values.endTime}`)
                              : null
                          }
                          onChange={(val) =>
                            formik.setFieldValue(
                              'endTime',
                              val && val.isValid() ? val.format('HH:mm') : ''
                            )
                          }
                          viewRenderers={{
                            hours: renderTimeViewClock,
                            minutes: renderTimeViewClock,
                          }}
                          slotProps={{
                            textField: {
                              fullWidth: true,
                              size: 'small',
                              name: 'endTime',
                              onBlur: formik.handleBlur,
                              error: formik.touched.endTime && Boolean(formik.errors.endTime),
                              helperText: formik.touched.endTime
                                ? (formik.errors.endTime as string)
                                : undefined,
                            },
                          }}
                        />
                      </Grid>
                    </Grid>
                  )}
                </Stack>
              </Paper>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
                <FormControlLabel
                  sx={{ m: 0 }}
                  control={
                    <Switch
                      checked={formik.values.appliesToAll}
                      onChange={(e) => {
                        formik.setFieldValue('appliesToAll', e.target.checked);
                        if (e.target.checked) formik.setFieldValue('standardIds', []);
                      }}
                      color="success"
                    />
                  }
                  label={
                    <Box ml={1}>
                      <Typography variant="body2" fontWeight={700}>
                        Applies to entire school
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Turn off to restrict this closure to selected classes.
                      </Typography>
                    </Box>
                  }
                />
              </Paper>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
                <FormControlLabel
                  sx={{ m: 0 }}
                  control={
                    <Switch
                      checked={formik.values.autoScanImpacts}
                      onChange={(e) => formik.setFieldValue('autoScanImpacts', e.target.checked)}
                      color="info"
                    />
                  }
                  label={
                    <Box ml={1}>
                      <Typography variant="body2" fontWeight={700}>
                        Auto-scan activities
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Create impact logs for affected academic activities.
                      </Typography>
                    </Box>
                  }
                />
              </Paper>
            </Grid>

            {!formik.values.appliesToAll && (
              <Grid
                size={{ xs: 12 }}
                sx={{
                  animation:
                    formik.touched.standardIds && Boolean(formik.errors.standardIds)
                      ? `${shakeKeyframes} 0.4s ease-in-out`
                      : 'none',
                }}
              >
                <CustomSelect<'name' | 'id', true>
                  label="Classes *"
                  options={standards}
                  labelKey="name"
                  valueKey="id"
                  multiple
                  value={formik.values.standardIds}
                  onChange={(selected) => formik.setFieldValue('standardIds', selected)}
                  error={formik.touched.standardIds && Boolean(formik.errors.standardIds)}
                  helperText={
                    formik.touched.standardIds ? (formik.errors.standardIds as string) : undefined
                  }
                  formControlProps={{ fullWidth: true, size: 'small' }}
                />
              </Grid>
            )}

            <Grid size={12}>
              <FormControl
                component="fieldset"
                disabled={creating || updating}
                aria-describedby="closure-notification-audience-help"
              >
                <FormLabel component="legend">Notify</FormLabel>
                <FormGroup row>
                  {closureAudiences.map(([key, label]) => (
                    <FormControlLabel
                      key={key}
                      label={label}
                      control={
                        <Checkbox
                          size="small"
                          name={key}
                          checked={formik.values[key]}
                          onChange={formik.handleChange}
                        />
                      }
                    />
                  ))}
                </FormGroup>
                <FormHelperText id="closure-notification-audience-help">
                  Enabled notification rules determine eligible recipients and channels.
                </FormHelperText>
              </FormControl>
            </Grid>
          </Grid>
        </DialogScrollContent>

        <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
          <CancelButton onClick={handleAttemptCloseAddDialog} />
          <SubmitButton
            type="button"
            buttonText={editingClosureId ? 'Update Closure' : 'Declare Closure'}
            loading={creating || updating}
            startIcon={
              <Iconify icon={editingClosureId ? GlobalIcons.edit : 'mdi:alert-octagon-outline'} />
            }
            onClick={() => formik.handleSubmit()}
          />
        </DialogActions>
      </CustomDialog>

      <CustomDialog
        open={viewDialog.value}
        handleClose={viewDialog.onFalse}
        title={
          <Box display="flex" flexDirection="row" gap={1} alignItems="center" component="span">
            <Typography variant="h6" fontWeight={700}>
              Emergency Closure Details
            </Typography>
            <CustomTooltip
              arrow
              placement="right"
              title="View details and notified audiences for this emergency closure."
            >
              <Iconify
                icon={GlobalIcons.info}
                color="info.main"
                width={16}
                height={16}
                sx={{ cursor: 'pointer' }}
              />
            </CustomTooltip>
          </Box>
        }
        maxWidth="sm"
      >
        <DialogScrollContent>
          {viewingClosure && (
            <Stack spacing={1.5}>
              {(() => {
                const sColor = statusColor[Number(viewingClosure.status)] ?? 'default';
                const accentColor =
                  sColor === 'success'
                    ? theme.palette.success.main
                    : sColor === 'warning'
                      ? theme.palette.warning.main
                      : theme.palette.grey[400];

                return (
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 2,
                      borderRadius: 1.5,
                      bgcolor: alpha(accentColor, 0.04),
                      borderColor: alpha(accentColor, 0.2),
                      boxShadow: `inset 3px 0 0 ${accentColor}`,
                    }}
                  >
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="space-between"
                      alignItems={{ xs: 'flex-start', sm: 'center' }}
                      gap={1}
                    >
                      <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary">
                          Closure Title
                        </Typography>
                        <Typography
                          variant="subtitle1"
                          fontWeight={700}
                          sx={{ wordBreak: 'break-word' }}
                        >
                          {viewingClosure.title}
                        </Typography>
                      </Stack>
                      <Label color={sColor} sx={{ flexShrink: 0 }}>
                        {CALENDAR_DAY_STATUS_LABELS[
                          Number(viewingClosure.status) as CalendarDayStatus
                        ] ?? 'Unknown'}
                      </Label>
                    </Stack>
                  </Paper>
                );
              })()}

              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: 1.5,
                  bgcolor: alpha(theme.palette.background.neutral, 0.3),
                }}
              >
                <Stack spacing={2}>
                  <Grid container spacing={2}>
                    {[
                      {
                        icon: 'mdi:calendar-alert-outline',
                        label: 'Closure Date',
                        value: dayjs(viewingClosure.date).format('DD MMM YYYY'),
                      },
                      {
                        icon: 'mdi:account-school-outline',
                        label: 'Scope',
                        value: getScopeLabel(viewingClosure),
                      },
                      {
                        icon: 'mdi:clock-time-four-outline',
                        label: 'Time',
                        value: formatTimeRange(viewingClosure),
                      },
                      {
                        icon: 'mdi:radar',
                        label: 'Impact Scan',
                        value:
                          viewingClosure.autoScanImpacts === false
                            ? 'Manual review'
                            : 'Auto-scan on',
                      },
                    ].map((item) => (
                      <Grid key={item.label} size={{ xs: 12, sm: 6 }}>
                        <Stack direction="row" spacing={1.25} alignItems="flex-start">
                          <Box
                            sx={{
                              width: 32,
                              height: 32,
                              borderRadius: 1,
                              display: 'grid',
                              placeItems: 'center',
                              color: 'info.main',
                              bgcolor: alpha(theme.palette.info.main, 0.08),
                              flexShrink: 0,
                            }}
                          >
                            <Iconify icon={item.icon} width={18} />
                          </Box>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="caption" color="text.secondary" display="block">
                              {item.label}
                            </Typography>
                            <Typography
                              variant="body2"
                              fontWeight={600}
                              sx={{ wordBreak: 'break-word' }}
                            >
                              {item.value}
                            </Typography>
                          </Box>
                        </Stack>
                      </Grid>
                    ))}
                  </Grid>

                  <Divider />

                  <Stack spacing={0.5}>
                    <Typography variant="caption" color="text.secondary">
                      Reason / Description
                    </Typography>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                      {viewingClosure.description || 'No reason provided'}
                    </Typography>
                  </Stack>

                  <Divider />

                  <Stack spacing={1}>
                    <Typography variant="caption" color="text.secondary">
                      Selected audiences
                    </Typography>
                    <Stack direction="row" gap={1} flexWrap="wrap">
                      {closureAudiences.map(([key, label, icon]) => {
                        const isSelected = viewingClosure[key] === true;
                        return (
                          <Label
                            key={key}
                            color={isSelected ? 'success' : 'default'}
                            variant="soft"
                            startIcon={<Iconify icon={icon} width={15} />}
                            sx={{
                              py: 0.75,
                              px: 1.25,
                              borderRadius: 1,
                              fontWeight: isSelected ? 600 : 400,
                              opacity: isSelected ? 1 : 0.6,
                            }}
                          >
                            {label}
                          </Label>
                        );
                      })}
                    </Stack>
                  </Stack>
                </Stack>
              </Paper>
            </Stack>
          )}
        </DialogScrollContent>
        <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
          <CancelButton buttonText="Close" onClick={viewDialog.onFalse} />
        </DialogActions>
      </CustomDialog>

      <ConfirmDialog
        open={cancelDialog.value}
        onClose={cancelDialog.onFalse}
        title="Cancel Closure"
        content={
          <>
            Are you sure you want to cancel <strong>{selectedClosure?.title}</strong>?
          </>
        }
        action={
          <SubmitButton
            buttonText="Cancel Closure"
            loading={cancelling}
            variant="contained"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={handleCancelClosure}
          />
        }
      />

      <ConfirmDialog
        open={confirmDiscardDialog.value}
        onClose={confirmDiscardDialog.onFalse}
        title="Unsaved Changes"
        content="You have unsaved changes in this form. Closing now will discard all your edits. Are you sure you want to proceed?"
        action={
          <Button variant="contained" color="error" onClick={handleConfirmDiscard}>
            Discard Changes
          </Button>
        }
      />
    </Box>
  );
};

export default EmergencyClosureScreen;
