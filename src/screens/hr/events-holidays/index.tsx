'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { Add } from '@mui/icons-material';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { DatePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { LoadingButton } from 'src/components/loading-button';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ThreeDotsActions from 'src/components/three-dots-actions';
import ShakingTextField from 'src/components/shaking-text-field';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { dateFormat, dateConvertor } from 'src/utils/dateConvertor';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import {
  Box,
  Grid,
  Card,
  Switch,
  Button,
  TextField,
  Typography,
  DialogActions,
  FormControlLabel,
} from '@mui/material';
import {
  useAddEventHolidayMutation,
  useDeleteEventHolidayMutation,
  useUpdateEventHolidayMutation,
  useLazyGetEventHolidayByDateQuery,
} from 'src/redux/eventHoliday/eventHolidayApi';

import { eventAndHolidayInitialValues } from './initialValue';
import { eventAndHolidayValidationSchema } from './validationSchema';

export interface IEventHoliday {
  id: string;
  creationTime: string;
  creatorId: string;
  lastModificationTime: string;
  lastModifierId: string;
  tenantId: string;
  startDate: string;
  endDate: string;
  reason: string;
  isHoliday: boolean;
  name: string;
  documentSize?: number;
}
const HrEventsAndHolidaysScreen = () => {
  const dialog = useBoolean();

  const confirm = useBoolean(false);
  const [date, setDate] = React.useState<Dayjs | null>(dayjs);
  const [editData, setEditData] = useState<null | IEventHoliday>(null);
  const dispatch = useDispatch();
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);

  const [fetchEvent, { data: eventHolidayData, isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useLazyGetEventHolidayByDateQuery,
  });

  const [deleteEventHoliday, { isLoading: isEventHolidayDeleteLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteEventHolidayMutation,
  });

  useEffect(() => {
    if (date) {
      fetchEvent(date.format('YYYY-MM-DD'));
    }
  }, [date, fetchEvent]);

  const handleClose = (_e: unknown, isSubmit?: boolean): void => {
    if (isSubmit || (isChanges && window.confirm('Are you sure you want to leave this page?'))) {
      dispatch(setIsChanges(false));
      dialog.onFalse();
      setEditData(null);
    } else if (!isChanges) {
      dialog.onFalse();
      setEditData(null);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0 }}>
      <CustomBreadcrumbs
        heading="Events & Holidays"
        hideRedundantLink
        links={[{ name: 'Events & Holidays' }]}
        description="Review and add events and holidays for the selected month."
      />
      <Card
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          p: 1,
          gap: 1,
          mb: 1,
        }}
      >
        <DatePicker
          format="MMM-YYYY"
          views={['year', 'month']}
          label="Month-Year"
          value={date}
          onChange={(newValue) => {
            setDate(newValue);
          }}
          slotProps={{ textField: { size: 'small' } }}
        />
        <Button onClick={dialog.onTrue} startIcon={<Add />} variant="contained" size="small">
          Add event or holiday
        </Button>
      </Card>
      <CustomizableTable
        noDataText="No events or holidays for this month."
        emptyAction={
          <Button size="small" variant="outlined" onClick={dialog.onTrue}>
            Add event or holiday
          </Button>
        }
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
        tableId="events-holidays-table"
        tableTitle="Events and holidays"
        isLoading={isLoading}
        columns={[
          { id: 'name', label: 'Title', minWidth: '10vw', align: 'left' },
          {
            id: 'sDate',
            label: 'Start Date',
            filterType: 'date',
            align: 'left',
            minWidth: '9vw',
          },
          { id: 'eDate', label: 'End Date', filterType: 'date', align: 'left', minWidth: '9vw' },
          {
            id: 'totalDays',
            filterType: 'number',
            label: 'Total Days',
            align: 'left',
            minWidth: '8vw',
          },
          {
            id: 'reason',
            label: 'Description',
            minWidth: '15vw',
            align: 'left',
            render(value, row) {
              return (
                <CustomTooltip title={value} arrow>
                  <Typography
                    component="span"
                    noWrap
                    sx={{
                      textOverflow: 'ellipsis',
                      overflow: 'hidden',
                      width: '100%',
                      fontSize: 'unset',
                    }}
                  >
                    {value}
                  </Typography>
                </CustomTooltip>
              );
            },
          },
          {
            id: 'title',
            label: 'Type',
            filterType: 'enum',
            sticky: true,
            align: 'left',
            minWidth: '6vw',
            enumOptions: [
              { value: 'Event', label: 'Event' },
              { value: 'Holiday', label: 'Holiday' },
            ],
            render: (value) => (
              <Label variant="soft" color={value === 'Holiday' ? 'error' : 'success'}>
                {value}
              </Label>
            ),
          },
          {
            id: 'actions',
            label: 'Actions',
            isFilter: false,
            align: 'left',
            minWidth: 60,
            sticky: true,
            isSort: false,
            render(value, row) {
              return (
                <ThreeDotsActions
                  showEditIcon
                  showDeleteIcon
                  showThreeDots={false}
                  handleDeleteClick={() => {
                    confirm.onTrue();
                    setEditData(row as IEventHoliday);
                  }}
                  handleEditClick={() => {
                    dialog.onTrue();
                    setEditData(row as IEventHoliday);
                  }}
                />
              );
            },
          },
        ]}
        data={
          eventHolidayData?.items?.map((item: IEventHoliday) => ({
            ...item,
            sDate: dayjs(item.startDate).format('DD-MM-YYYY'),
            eDate: dayjs(item.endDate).format('DD-MM-YYYY'),
            title: item.isHoliday ? 'Holiday' : 'Event',
            totalDays: dayjs(item.endDate).diff(dayjs(item.startDate), 'day') + 1,
          })) || []
        }
      />
      <ConfirmDialog
        open={confirm.value}
        onClose={() => {
          setEditData(null);
          confirm.onFalse();
        }}
        title="Delete"
        content={`Are you sure you want to delete ${editData?.name} ${editData?.isHoliday ? 'Holiday' : 'Event'}?`}
        action={
          <LoadingButton
            variant="contained"
            loading={isEventHolidayDeleteLoading}
            color="error"
            onClick={async () => {
              await deleteEventHoliday(editData?.id || '');
              shikshaMitraToast.success({
                message: editData?.isHoliday
                  ? `${editData?.name || ''} holiday deleted successfully`
                  : `${editData?.name || ''} event  deleted successfully`,
              });
              confirm.onFalse();
              setEditData(null);
            }}
          >
            Yes
          </LoadingButton>
        }
      />
      <CustomDialog
        open={dialog.value}
        handleClose={(e) => handleClose(e)}
        title={
          <Box display="flex" flexDirection="row" gap={1} alignItems="center">
            <Typography variant="h5">
              {editData ? 'Update Event or Holiday' : 'Create Event or Holiday'}
            </Typography>
            <CustomTooltip
              arrow
              placement="right"
              title="Create events for special occasions, meetings, or activities. Mark holidays to indicate non-working days. Set start/end dates, add descriptions, and toggle between events and holidays as needed."
            >
              <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
            </CustomTooltip>
          </Box>
        }
      >
        <HrEventsAndHolidaysForm handleClose={handleClose} editData={editData} />
      </CustomDialog>
    </Box>
  );
};

export default HrEventsAndHolidaysScreen;

export const HrEventsAndHolidaysForm = ({
  handleClose,
  editData,
}: {
  handleClose: (e: unknown, isSubmit?: boolean) => void;
  editData: IEventHoliday | null;
}) => {
  const [addHoliday, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddEventHolidayMutation,
  });

  const [updateHoliday, { isLoading: isUpdatePFLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateEventHolidayMutation,
  });

  const formik = useFormik({
    initialValues: eventAndHolidayInitialValues(editData),
    validationSchema: eventAndHolidayValidationSchema,
    onSubmit: async (value) => {
      try {
        const body = {
          startDate: dateConvertor(dayjs(value.startDate, 'DD-MM-YYYY').format(dateFormat)) || '',
          endDate: dateConvertor(dayjs(value.endDate, 'DD-MM-YYYY').format(dateFormat)) || '',
          reason: value.reason.trim(),
          isHoliday: value.isHoliday,
          name: value.name.trim(),
        };
        if (editData) {
          await updateHoliday({ id: editData.id, body }).unwrap();
        } else {
          await addHoliday(body).unwrap();
        }
        shikshaMitraToast.success({
          message: `${value.isHoliday ? 'Holiday' : 'Event'} ${editData ? 'updated' : 'created'} successfully`,
        });
        handleClose(null, true);
      } catch (error) {
        console.error(error);
      }
    },
  });
  return (
    <>
      <DialogScrollContent>
        <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
          <Grid container spacing={2}>
            <Grid size={12}>
              <ShakingTextField error={formik.touched.name && Boolean(formik.errors.name)}>
                <TextField
                  fullWidth
                  size="small"
                  label="Name *"
                  name="name"
                  value={formik.values.name}
                  onChange={(e) => formik.setFieldValue('name', e.target.value)}
                  error={formik.touched.name && Boolean(formik.errors.name)}
                  helperText={formik.touched.name && formik.errors.name}
                />
              </ShakingTextField>
            </Grid>
            <Grid size={12}>
              <ShakingTextField
                error={formik.touched.startDate && Boolean(formik.errors.startDate)}
              >
                <DatePicker
                  format="DD-MM-YYYY"
                  label="Start Date *"
                  value={formik.values.startDate}
                  onChange={(value) => formik.setFieldValue('startDate', value)}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      size: 'small',
                      helperText: formik.touched.startDate && formik.errors.startDate,
                      error: formik.touched.startDate && Boolean(formik.errors.startDate),
                    },
                  }}
                />
              </ShakingTextField>
            </Grid>
            <Grid size={12}>
              <ShakingTextField error={formik.touched.endDate && Boolean(formik.errors.endDate)}>
                <DatePicker
                  format="DD-MM-YYYY"
                  label="End Date *"
                  value={formik.values.endDate}
                  onChange={(value) => formik.setFieldValue('endDate', value)}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      size: 'small',
                      helperText: formik.touched.endDate && formik.errors.endDate,
                      error: formik.touched.endDate && Boolean(formik.errors.endDate),
                    },
                  }}
                />
              </ShakingTextField>
            </Grid>
            <Grid size={12}>
              <ShakingTextField error={formik.touched.reason && Boolean(formik.errors.reason)}>
                <TextField
                  label="Description *"
                  value={formik.values.reason}
                  size="small"
                  name="reason"
                  fullWidth
                  rows={3}
                  multiline
                  onChange={formik.handleChange}
                  helperText={formik.touched.reason && formik.errors.reason}
                  error={formik.touched.reason && Boolean(formik.errors.reason)}
                />
              </ShakingTextField>
            </Grid>
            <Grid size={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formik.values.isHoliday}
                    onChange={(e) => formik.setFieldValue('isHoliday', e.target.checked)}
                    name="isHoliday"
                  />
                }
                label="Is Holiday"
              />
            </Grid>
          </Grid>
        </BackPopUpChecked>
      </DialogScrollContent>
      <DialogActions sx={{ p: 2 }}>
        <Button
          size="small"
          onClick={handleClose}
          variant="outlined"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>

        <LoadingButton
          size="small"
          loading={isUpdatePFLoading || isLoading}
          variant="contained"
          startIcon={<Iconify icon={GlobalIcons.submit} />}
          onClick={() => formik.handleSubmit()}
        >
          Submit
        </LoadingButton>
      </DialogActions>
    </>
  );
};
