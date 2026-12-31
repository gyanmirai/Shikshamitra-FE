import type { FormikProps } from 'formik';
import type { Variants } from 'framer-motion';
import type { RootState } from 'src/redux/store';
import type { Division , Standards } from 'src/types/school';
import type { RoomOption } from 'src/components/room-selection/roomOptions';

import dayjs from 'dayjs';
import { getIn } from 'formik';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useMemo, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';
import { useGetRoomsQuery } from 'src/redux/InstituteSetup/RoomApi/RoomApi';
import { GroupedRoomSelector } from 'src/components/room-selection/GroupedRoomSelector';
import { sortRoomOptions, createRoomOption } from 'src/components/room-selection/roomOptions';
import { Box, Grid, Chip, Menu, Alert, Stack, Button, MenuItem, Typography } from '@mui/material';
import { useGetExamRoomCapacityQuery } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/schedule-examApi';

import { RoomAssignmentToggle } from './RoomAssignmentToggle';

import type { IExamSubject, IExamFormValues } from '../type';

// Stagger variants for room assignment cards
const cardListVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.09, ease: 'easeOut' },
  },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

const cardItemVariants: Variants = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
  exit: { opacity: 0, y: -10, transition: { duration: 0.18 } },
};

const RoomDetails = (props: FormikProps<IExamFormValues>) => {
  const formik = props;
  const { examId, isRoomAssign } = formik.values;
  const capacityQuery = useGetExamRoomCapacityQuery(examId, {
    skip: !examId || !isRoomAssign,
    refetchOnMountOrArgChange: true,
  });
  const roomQuery = useGetRoomsQuery({ maxResultCount: 1000 }, { skip: !isRoomAssign });
  const capacity = capacityQuery.currentData;
  const roomOptions = useMemo(
    () =>
      sortRoomOptions(
        (roomQuery.currentData?.items ?? []).map((room) =>
          createRoomOption({ ...room, capacity: capacity?.usableSeats[room.id] ?? room.capacity })
        )
      ),
    [capacity, roomQuery.currentData]
  );
  const isRoomsLoading = roomQuery.isLoading || capacityQuery.isLoading;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
      <RoomAssignmentToggle
        checked={Boolean(formik.values.isRoomAssign)}
        onChange={(checked) => {
          formik.setStatus(undefined);
          formik.setFieldValue('isRoomAssign', checked);
        }}
      />
      {formik.status && <Alert severity="error">{formik.status}</Alert>}
      {isRoomAssign && (capacityQuery.isError || roomQuery.isError) && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                if (capacityQuery.isError) capacityQuery.refetch();
                if (roomQuery.isError) roomQuery.refetch();
              }}
            >
              Retry
            </Button>
          }
        >
          Unable to load current room capacity.
        </Alert>
      )}

      {/* Render Subject Cards if functionality is enabled */}
      <AnimatePresence>
        {formik.values.isRoomAssign && (
          <motion.div
            key="room-cards"
            variants={cardListVariants}
            initial="hidden"
            animate="show"
            exit="exit"
          >
            <Grid container spacing={2}>
              {(formik.values.subjects ?? []).flatMap((subject) => {
                if (subject.electiveGroupId && Array.isArray(subject.subjects)) {
                  return subject.subjects.flatMap((s, sIdx: number) => {
                    if (s.isExamSelectionDisabled || !s.examDate || !s.startTime || !s.endTime)
                      return [];
                    const resolvedElectiveGroupName =
                      subject.electiveGroupName ||
                      s.electiveGroupName ||
                      (subject.subjectName !== (s.subjectName || s.name)
                        ? subject.subjectName
                        : undefined);
                    return (
                      <Grid
                        size={{ xs: 12 }}
                        key={`${subject.electiveGroupId}-${s.subjectId || sIdx}`}
                      >
                        <motion.div variants={cardItemVariants} style={{ width: '100%' }}>
                          <RoomAssignmentCard
                            subject={{
                              subjectId: s.subjectId ?? s.id ?? '',
                              subjectName: s.subjectName || s.name || '',
                              examDate: s.examDate || null,
                              startTime: s.startTime || null,
                              endTime: s.endTime || null,
                              electiveGroupName: resolvedElectiveGroupName,
                            }}
                            formik={formik}
                            roomOptions={roomOptions}
                            isRoomsLoading={isRoomsLoading}
                            requiredSeats={capacity?.requiredSeats[s.subjectId ?? s.id ?? '']}
                          />
                        </motion.div>
                      </Grid>
                    );
                  });
                }
                return [
                  <Grid size={{ xs: 12 }} key={subject.subjectId}>
                    <motion.div variants={cardItemVariants} style={{ width: '100%' }}>
                      <RoomAssignmentCard
                        subject={{
                          ...subject,
                          electiveGroupName: subject.electiveGroupId
                            ? subject.electiveGroupName
                            : undefined,
                        }}
                        formik={formik}
                        roomOptions={roomOptions}
                        isRoomsLoading={isRoomsLoading}
                        requiredSeats={capacity?.requiredSeats[subject.subjectId]}
                      />
                    </motion.div>
                  </Grid>,
                ];
              })}
            </Grid>
          </motion.div>
        )}
      </AnimatePresence>
    </Box>
  );
};
export default RoomDetails;

const RoomAssignmentCard = ({
  subject,
  formik,
  roomOptions,
  isRoomsLoading,
  requiredSeats,
}: {
  subject: Pick<
    IExamSubject,
    'subjectId' | 'subjectName' | 'examDate' | 'startTime' | 'endTime' | 'electiveGroupName'
  >;
  formik: FormikProps<IExamFormValues>;
  roomOptions: RoomOption[];
  isRoomsLoading: boolean;
  requiredSeats?: Record<string, number>;
}) => {
  const { subjectId, subjectName, examDate, startTime, endTime, electiveGroupName } = subject;
  const { currentMedium: medium } = useSelector((state: RootState) => state.globalState);
  const [bulkAnchorEl, setBulkAnchorEl] = useState<null | HTMLElement>(null);

  const allClass = useMemo(
    () =>
      medium?.educationMediumStages?.flatMap(
        (stage: { standards?: Standards[] }) => stage.standards || []
      ) || [],
    [medium]
  );

  const classDivisions = useMemo(
    () => allClass.find((cls: Standards) => cls.id === formik.values.className)?.divisions || [],
    [allClass, formik.values.className]
  );

  const selectedDivisions = useMemo(
    () =>
      classDivisions.filter(
        (div: Division) => formik.values.divisions?.includes(div.id) && div.id !== 'all'
      ),
    [classDivisions, formik.values.divisions]
  );

  const seatsByRoom = useMemo(
    () => new Map(roomOptions.map((room) => [room.id, room.capacity ?? 0])),
    [roomOptions]
  );

  // Handle "Apply to All Divisions" action
  const handleApplyToAllDivisions = useCallback(
    (room: RoomOption) => {
      setBulkAnchorEl(null);
      formik.setStatus(undefined);
      formik.setFieldValue(
        `roomDetails.${subjectId}`,
        Object.fromEntries(
          selectedDivisions.map((div: Division) => [
            div.id,
            { roomIds: [room.id], capacity: room.capacity ?? 0 },
          ])
        )
      );
      selectedDivisions.forEach((div: Division) => {
        formik.setFieldTouched(`roomDetails.${subjectId}.${div.id}.roomIds`, true, false);
        formik.setFieldError(`roomDetails.${subjectId}.${div.id}.roomIds`, undefined);
      });
      shikshaMitraToast.success({
        message: `Applied room "${room.roomName}" to all divisions`,
      });
    },
    [formik, subjectId, selectedDivisions]
  );

  const tableData = useMemo(
    () =>
      selectedDivisions.map((div: Division) => {
        const selection = formik.values.roomDetails?.[subjectId]?.[div.id];
        const roomIds = selection?.roomIds ?? [];
        const seatCount = [...new Set(roomIds)].reduce(
          (sum, id) => sum + (seatsByRoom.get(id) ?? 0),
          0
        );
        return {
          divisionId: div.id,
          division: div.name,
          roomIds,
          capacity: seatCount,
          required: requiredSeats?.[div.id],
        };
      }),
    [selectedDivisions, formik.values.roomDetails, subjectId, requiredSeats, seatsByRoom]
  );

  return (
    <FormSectionCard
      title={subjectName}
      icon={GlobalIcons.building}
      titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
      descriptionTooltip="Assign rooms to each selected division. Capacity counts usable seats in the selected rooms."
      action={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          {electiveGroupName && (
            <Chip
              label={electiveGroupName}
              size="small"
              variant="soft"
              color="warning"
              sx={{ fontWeight: 600, borderRadius: 1 }}
            />
          )}
          {examDate && (
            <Chip
              label={dayjs(examDate).format('dddd, DD MMM YYYY')}
              size="small"
              variant="soft"
              color="primary"
              sx={{ fontWeight: 600, borderRadius: 1 }}
            />
          )}
          {startTime && endTime && (
            <Chip
              label={`${dayjs(startTime).format('hh:mm A')} – ${dayjs(endTime).format('hh:mm A')}`}
              size="small"
              variant="soft"
              color="default"
              sx={{ fontWeight: 600, borderRadius: 1 }}
            />
          )}
          <Button
            size="small"
            variant="contained"
            color="inherit"
            type="button"
            disabled={isRoomsLoading || roomOptions.length === 0}
            startIcon={<Iconify icon={GlobalIcons.building} />}
            onClick={(e) => setBulkAnchorEl(e.currentTarget)}
          >
            Apply room to all divisions
          </Button>

          <Menu
            anchorEl={bulkAnchorEl}
            open={Boolean(bulkAnchorEl)}
            onClose={() => setBulkAnchorEl(null)}
            PaperProps={{ sx: { minWidth: 260, maxHeight: 320 } }}
          >
            <Box sx={{ px: 2, py: 1 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                Select room to apply
              </Typography>
            </Box>
            {roomOptions.map((opt) => (
              <MenuItem
                key={opt.id}
                onClick={() => handleApplyToAllDivisions(opt)}
                sx={{ fontSize: '0.82rem', py: 1 }}
              >
                <Stack spacing={0.25}>
                  <Typography variant="body2" fontWeight={600}>
                    {opt.label}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {opt.capacity ?? 0} usable seats
                  </Typography>
                </Stack>
              </MenuItem>
            ))}
          </Menu>
        </Box>
      }
    >
      <Grid size={{ xs: 12 }}>
        <CustomizableTable
          tableTitle="Exam Room Assignments"
          tableId={`room-assignment-${subjectName}`}
          isLoading={isRoomsLoading}
          isSearch={false}
          isPagination={false}
          isFilter={false}
          columns={[
            {
              id: 'division',
              label: 'Division',
              minWidth: 100,
              align: 'left',
              render: (value) => (
                <Typography variant="body2" fontWeight={700}>
                  {value}
                </Typography>
              ),
            },
            {
              id: 'roomIds',
              label: 'Room assignment',
              isFilter: false,
              isSort: false,
              render: (_value, row) => {
                const fieldPath = `roomDetails.${subjectId}.${row.divisionId}.roomIds`;
                const formikError = getIn(formik.errors, fieldPath);
                const formikTouched = getIn(formik.touched, fieldPath);

                const selectedRoomIds: string[] =
                  formik.values.roomDetails?.[subjectId]?.[row.divisionId]?.roomIds ?? [];
                const selectedRooms = roomOptions.filter((r) => selectedRoomIds.includes(r.id));

                const isRequiredMissing =
                  formik.values.isRoomAssign &&
                  Boolean(formikTouched || formik.submitCount > 0) &&
                  selectedRoomIds.length === 0;

                const insufficient =
                  !isRoomsLoading &&
                  selectedRoomIds.length > 0 &&
                  typeof row.required === 'number' &&
                  row.capacity < row.required;
                const errorMessage = insufficient
                  ? 'Room capacity is less than the number of students. Add rooms with enough seats to continue.'
                  : isRequiredMissing
                    ? formikError || 'Room is required'
                    : '';
                const hasError = Boolean(errorMessage);

                return (
                  <ShakingTextField error={hasError}>
                    <GroupedRoomSelector
                      multiple
                      chipVariant="soft"
                      required={Boolean(formik.values.isRoomAssign)}
                      name={fieldPath}
                      label="Rooms"
                      loading={isRoomsLoading}
                      options={roomOptions}
                      value={selectedRooms}
                      error={hasError}
                      helperText={errorMessage || ''}
                      onChange={(newValue) => {
                        const newVal = Array.isArray(newValue) ? newValue : [];
                        const totalCapacity = newVal.reduce((sum, r) => sum + (r.capacity || 0), 0);
                        formik.setStatus(undefined);
                        formik.setFieldValue(`roomDetails.${subjectId}.${row.divisionId}`, {
                          roomIds: newVal.map((room) => room.id),
                          capacity: totalCapacity,
                        });
                        formik.setFieldTouched(fieldPath, true, false);
                        if (newVal.length > 0) {
                          formik.setFieldError(fieldPath, undefined);
                        }
                      }}
                    />
                  </ShakingTextField>
                );
              },
            },
            {
              id: 'capacity',
              label: 'Capacity',
              isFilter: false,
              isSort: false,
              render: (value, row) => (
                <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                  {typeof row.required === 'number'
                    ? `${row.capacity} ${row.capacity === 1 ? 'seat' : 'seats'} / ${row.required} ${row.required === 1 ? 'student' : 'students'}`
                    : value}
                </Typography>
              ),
            },
          ]}
          data={tableData}
        />
      </Grid>
    </FormSectionCard>
  );
};
