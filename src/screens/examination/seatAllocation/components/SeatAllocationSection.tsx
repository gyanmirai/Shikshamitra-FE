import { motion } from 'framer-motion';
import React, { useState } from 'react';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Box, Chip, Grid, Paper, Skeleton, Typography } from '@mui/material';
import {
  useGetSeatLayoutQuery,
  useGetSeatAllocationStudentsQuery,
} from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/seat-allocationApi';

import StudentCard from './StudentCard';
import SeatManagement from './SeatManagement';

import type {
  IDroppedData,
  IDroppedStudent,
  IExamAllocation,
  ISeatAllocation,
  IStudentRoomAssignment,
} from '../type';

const listVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, x: -20 },
  show: { opacity: 1, x: 0 },
};

// ── Empty state shown before division + room are both selected ─────────────────
const SeatAllocationEmptyState = ({
  division: div,
  classRoom: room,
}: {
  division: string;
  classRoom: string;
}) => (
  <Box
    sx={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      height: 'calc(100vh - 150px)',
      gap: 1,
      px: 2,
    }}
  >
    <Box
      sx={{
        width: 80,
        height: 80,
        borderRadius: '50%',
        bgcolor: 'action.hover',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Iconify
        icon={!div ? 'mdi:table-chair' : 'mdi:door-open'}
        width={40}
        sx={{ color: 'text.disabled' }}
      />
    </Box>
    <Typography variant="h6" color="text.disabled" textAlign="center">
      {!div ? 'Select a Division and Room to begin' : 'Select a Room to view the seat layout'}
    </Typography>
    <Typography
      variant="body2"
      color="text.disabled"
      textAlign="center"
      maxWidth={400}
      lineHeight={1.6}
    >
      {!div
        ? 'Choose a division from the toolbar above to load students, then select a room to view and manage the seat layout.'
        : 'Choose a room from the toolbar above to load the seat layout and begin allocating seats.'}
    </Typography>
    <Box sx={{ display: 'flex', gap: 1, mt: 1, flexWrap: 'wrap', justifyContent: 'center' }}>
      <Chip
        icon={<Iconify icon="mdi:numeric-1-circle-outline" width={16} />}
        label="Select Division"
        size="small"
        color={div ? 'success' : 'default'}
        variant={div ? 'soft' : 'outlined'}
      />
      <Chip
        icon={<Iconify icon="mdi:numeric-2-circle-outline" width={16} />}
        label="Select Room"
        size="small"
        color={room ? 'success' : 'default'}
        variant={room ? 'soft' : 'outlined'}
      />
    </Box>
  </Box>
);

// ── Skeleton shown while seat-layout / student data is fetching ────────────────
const SeatAllocationLoadingSkeleton = () => (
  <Grid container spacing={1} height="calc(100vh - 150px)" p={1}>
    {/* Sidebar skeleton */}
    <Grid size={2.5} height="100%">
      <Paper
        elevation={3}
        sx={{ p: 1.5, height: '100%', display: 'flex', flexDirection: 'column' }}
      >
        {/* Header stats */}
        <Box sx={{ pb: 1.5, mb: 1, borderBottom: '1px dashed', borderColor: 'divider' }}>
          <Skeleton variant="text" width="55%" height={22} sx={{ mb: 1 }} />
          {[0, 1, 2].map((i) => (
            <Box
              key={i}
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                mb: 0.75,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Skeleton variant="circular" width={14} height={14} />
                <Skeleton variant="text" width={56} height={16} />
              </Box>
              <Skeleton variant="rounded" width={28} height={20} />
            </Box>
          ))}
        </Box>
        {/* Student card skeletons */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, pt: 0.5 }}>
          {Array.from({ length: 8 }).map((_, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <Box
              key={i}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                p: 1,
                borderRadius: 1,
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Skeleton variant="circular" width={32} height={32} sx={{ flexShrink: 0 }} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Skeleton variant="text" width="75%" height={14} />
                <Skeleton variant="text" width="45%" height={12} />
              </Box>
            </Box>
          ))}
        </Box>
      </Paper>
    </Grid>

    {/* Main area skeleton */}
    <Grid size={9} height="100%">
      <Paper
        elevation={3}
        sx={{ p: 1, height: '100%', display: 'flex', flexDirection: 'column', gap: 1 }}
      >
        {/* Seat layout header */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1 }}>
          <Skeleton variant="text" width={120} height={32} />
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              px: 2,
              py: 1,
              borderRadius: 1,
              border: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Skeleton variant="text" width={90} height={20} />
            <Skeleton variant="text" width={70} height={20} />
          </Box>
        </Box>

        {/* Board indicator */}
        <Box sx={{ textAlign: 'center' }}>
          <Skeleton
            variant="rounded"
            width={140}
            height={28}
            sx={{ mx: 'auto', borderRadius: 1 }}
          />
        </Box>

        {/* Seat grid — 2 columns of bench rows */}
        <Grid container spacing={1} justifyContent="center" sx={{ flex: 1, overflow: 'hidden' }}>
          {[0, 1].map((col) => (
            <Grid key={col} size={{ xs: 12, md: 6 }}>
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1,
                  p: 2,
                  borderRadius: 2,
                  bgcolor: 'background.neutral',
                  border: '1px dashed',
                  borderColor: 'divider',
                }}
              >
                {/* Column label */}
                <Skeleton variant="text" width="35%" height={18} sx={{ mx: 'auto' }} />
                {/* Bench rows */}
                {Array.from({ length: 6 }).map((_, row) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <Box key={row} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Skeleton variant="text" width={30} height={18} sx={{ flexShrink: 0 }} />
                    <Box
                      sx={{
                        flex: 1,
                        display: 'flex',
                        gap: 1,
                        p: 1.5,
                        borderRadius: 1.5,
                        bgcolor: 'background.paper',
                        boxShadow: '0px 2px 4px -1px rgba(0,0,0,0.06)',
                      }}
                    >
                      <Skeleton variant="rounded" height={68} sx={{ flex: 1, borderRadius: 1.5 }} />
                      <Skeleton variant="rounded" height={68} sx={{ flex: 1, borderRadius: 1.5 }} />
                    </Box>
                  </Box>
                ))}
              </Box>
            </Grid>
          ))}
        </Grid>
      </Paper>
    </Grid>
  </Grid>
);

const SeatAllocationSection = ({
  division,
  classRoom,
  selectedExam,
  setDroppedData,
}: {
  division: string;
  classRoom: string;
  selectedExam: IExamAllocation | null;
  setDroppedData: React.Dispatch<React.SetStateAction<IDroppedData>>;
}) => {
  // Material-UI theme hook for accessing theme colors and styling properties
  const theme = useTheme();

  const {
    data: seatAllocationStudentsData,
    isLoading: seatAllocationStudentsLoading,
    isFetching: seatAllocationStudentsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSeatAllocationStudentsQuery,
    params: {
      examId: selectedExam?.examId,
      divisionId: division,
    },
    options: {
      skip: !selectedExam?.examId || !division, // Skip the query if examId or division is not selected
    },
  });

  const {
    data: seatLayoutData,
    isLoading: seatLayoutLoading,
    isFetching: seatLayoutFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSeatLayoutQuery,
    params: { examId: selectedExam?.examId, divisionId: division, roomId: classRoom },
    options: {
      skip: !selectedExam?.examId || !division || !classRoom, // Skip the query if any of the required parameters is missing
    },
  });

  // State to manage seat assignment data, tracking which students are assigned to which seats
  // Initialized with mock data from JSON file for seat allocation information
  const [assignedData, setAssignedData] = useState<ISeatAllocation[]>([]);
  // Tracks student details including assignment status and bench allocation
  const [students, setStudents] = useState<IStudentRoomAssignment[]>([]);

  // Reset assigned data when room changes
  React.useEffect(() => {
    setAssignedData([]);
  }, [classRoom]);

  // Reset students when division changes
  React.useEffect(() => {
    setStudents([]);
  }, [division]);

  React.useEffect(() => {
    if (seatLayoutFetching) return;

    if (seatLayoutData?.items) {
      const allocated = seatLayoutData.items.filter(
        (item: ISeatAllocation) => item.studentId !== null
      );
      setAssignedData(allocated);
      // Initialise droppedData from the API so removes + submits work correctly
      setDroppedData({
        roomId: classRoom,
        students: allocated.map((item: ISeatAllocation) => ({
          studentId: item.studentId as string,
          seatNumber: item.seatNumber,
          benchId: item.benchId ?? null,
          isRoomAssign: item.isRoomAssign,
        })),
      });
    } else {
      setAssignedData([]);
      setDroppedData({ roomId: classRoom, students: [] });
    }
  }, [seatLayoutData, seatLayoutFetching, classRoom, setDroppedData]);

  React.useEffect(() => {
    if (seatAllocationStudentsData?.items) {
      setStudents(
        seatAllocationStudentsData.items.map(
          (s: {
            studentId: string;
            studentName: string;
            rollNo: string;
            standardName: string;
            isSeatAllocate: boolean;
            seatNumber: string;
          }) => ({
            studentId: s.studentId,
            studentName: s.studentName,
            rollNo: s.rollNo,
            standardName: s.standardName,
            isSeatAllocate: s.isSeatAllocate,
            seatNumber: s.seatNumber,
          })
        )
      );
    }
  }, [seatAllocationStudentsData]);

  const handleStudentRemove = (studentId: string | null) => {
    // Remove from assigned seats
    setAssignedData((prev) => prev.filter((seat) => seat.studentId !== studentId));

    // Update student status
    setStudents((prev) =>
      prev?.map((s) =>
        s.studentId === studentId ? { ...s, isSeatAllocate: false, bench: undefined } : s
      )
    );

    // Sync droppedData
    setDroppedData((prev) => ({
      ...prev,
      students: (prev?.students || []).filter((s: IDroppedStudent) => s.studentId !== studentId),
    }));
  };

  const handleStudentDrop = (student: IStudentRoomAssignment, seatNumber: number) => {
    // Check if seat is already assigned
    const isAlreadyAssigned = assignedData.some((seat) => seat.seatNumber === seatNumber);
    if (isAlreadyAssigned) {
      return; // Don't allow drop on occupied seat
    }
    // Add new assignment
    const newAssignment: ISeatAllocation = {
      seatNumber,
      studentName: student.studentName,
      standardName: student.standardName,
      rollNo: student.rollNo,
      studentId: student.studentId,
      isRoomAssign: false,
    };

    setAssignedData((prev) => [...prev, newAssignment]);

    // Update student status
    setStudents((prev) =>
      prev.map((s) =>
        s.studentId === student.studentId
          ? { ...s, isSeatAllocate: true, bench: String(seatNumber) }
          : s
      )
    );

    setDroppedData((prev) => ({
      roomId: classRoom,
      students: [
        ...(prev?.students || []),
        {
          studentId: student.studentId,
          seatNumber,
          benchId: null,
          isRoomAssign: true,
        },
      ],
    }));
  };

  const handleSeatSwap = (fromSeat: number, toSeat: number) => {
    setAssignedData((prev) => {
      const updated = [...prev];
      const fromIndex = updated.findIndex((s) => s.seatNumber === fromSeat);
      const toIndex = updated.findIndex((s) => s.seatNumber === toSeat);

      if (fromIndex === -1 || toIndex === -1) return prev;

      const temp = updated[fromIndex].seatNumber;
      updated[fromIndex].seatNumber = updated[toIndex].seatNumber;
      updated[toIndex].seatNumber = temp;

      return updated;
    });
  };

  // Show skeleton while either dataset is in-flight (only relevant once both division + room are set,
  // since queries are skipped until then)
  const isDataLoading =
    seatAllocationStudentsLoading ||
    seatAllocationStudentsFetching ||
    seatLayoutLoading ||
    seatLayoutFetching;

  return (
    <>
      {/* ── Gate 1: prompt user to select division / room ── */}
      {(!division || !classRoom) && (
        <SeatAllocationEmptyState division={division} classRoom={classRoom} />
      )}

      {/* ── Gate 2: skeleton while data fetches ── */}
      {division && classRoom && isDataLoading && <SeatAllocationLoadingSkeleton />}

      {/* ── Gate 3: full UI only when both selections are made and data is ready ── */}
      {division && classRoom && !isDataLoading && (
        <Grid container spacing={1} height="calc(100vh - 150px)" p={1}>
          <Grid size={2.5} height="100%">
            <Paper
              elevation={3}
              sx={{ p: 1.5, height: '100%', display: 'flex', flexDirection: 'column' }}
            >
              {/* NON-BREAKING: enhanced sidebar header with stats */}
              <Box sx={{ pb: 1.5, mb: 1, borderBottom: '1px dashed', borderColor: 'divider' }}>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Students
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                  {/* Total */}
                  <Box
                    sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Iconify
                        icon="mdi:account-group-outline"
                        width={14}
                        sx={{ color: 'text.secondary' }}
                      />
                      <Typography variant="caption" color="text.secondary">
                        Total
                      </Typography>
                    </Box>
                    <Chip
                      label={seatAllocationStudentsData?.totalCount ?? 0}
                      size="small"
                      sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                    />
                  </Box>
                  {/* Allocated */}
                  <Box
                    sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Iconify
                        icon="mdi:check-circle-outline"
                        width={14}
                        sx={{ color: 'success.main' }}
                      />
                      <Typography variant="caption" color="text.secondary">
                        Allocated
                      </Typography>
                    </Box>
                    <Chip
                      label={students.filter((s) => s.isSeatAllocate).length}
                      size="small"
                      color="success"
                      variant="soft"
                      sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                    />
                  </Box>
                  {/* Unassigned */}
                  <Box
                    sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Iconify icon="mdi:clock-outline" width={14} sx={{ color: 'warning.main' }} />
                      <Typography variant="caption" color="text.secondary">
                        Pending
                      </Typography>
                    </Box>
                    <Chip
                      label={students.filter((s) => !s.isSeatAllocate).length}
                      size="small"
                      color="warning"
                      variant="soft"
                      sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                    />
                  </Box>
                </Box>
              </Box>
              <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
                <motion.div
                  variants={listVariants}
                  initial="hidden"
                  animate="show"
                  style={{
                    marginTop: '8px',
                    padding: '4px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  {[...students]
                    .sort((a, b) => Number(a.isSeatAllocate) - Number(b.isSeatAllocate))
                    .map((student) => (
                      <motion.div key={student.studentId} variants={itemVariants}>
                        <StudentCard student={student} theme={theme} />
                      </motion.div>
                    ))}
                </motion.div>
              </Scrollbar>
            </Paper>
          </Grid>
          <Grid size={9} height="100%">
            <Paper elevation={3} sx={{ p: 1, height: '100%' }}>
              <SeatManagement
                selectedRoom={{
                  id: classRoom,
                  roomName: seatLayoutData?.roomId ?? classRoom,
                  capacity: seatLayoutData?.room?.capacity ?? 0,
                  rows: seatLayoutData?.room?.benchesPerRow ?? 0,
                  columns: seatLayoutData?.room?.benchesPerColumn ?? 0,
                  benchCapacity: seatLayoutData?.room?.benchCapacity ?? 0,
                }}
                onStudentRemove={handleStudentRemove}
                assignedData={assignedData}
                onStudentDrop={handleStudentDrop}
                onSeatSwap={handleSeatSwap}
              />
            </Paper>
          </Grid>
        </Grid>
      )}
    </>
  );
};

export default SeatAllocationSection;
