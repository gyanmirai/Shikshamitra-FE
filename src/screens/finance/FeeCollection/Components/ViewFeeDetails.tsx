import type { RootState } from 'src/redux/store';
import type { UseBooleanReturn } from 'src/hooks/use-boolean';

import { useSelector } from 'react-redux';
import { Scrollbar } from 'src/components/scrollbar';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Box, Alert, Stack, Button, Skeleton } from '@mui/material';
import { useGetStudentFeeDetailsQuery } from 'src/redux/feeCollection/feeCollection';

import { StudentFeeDetailsContent } from './ViewDetailsComponent/StudentFeeDetailsContent';

import type { IStudentFee } from './type';

const ViewFeeDetails = ({
  student,
  collectFeesDialog,
  viewDialog,
}: {
  student: IStudentFee | null;
  collectFeesDialog: UseBooleanReturn;
  viewDialog: UseBooleanReturn;
}) => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const {
    currentData: feeDetails,
    isLoading: isFeeDetailsLoading,
    isFetching: isFeeDetailsFetching,
    isError: isFeeDetailsError,
    refetch: refetchFeeDetails,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetStudentFeeDetailsQuery,
    params: {
      studentId: String(student?.studentId ?? ''),
      academicYearId: currentYear?.id ?? '',
    },
    options: {
      skip: !student?.studentId || !currentYear?.id,
    },
    popupConfig: { error: false },
  });

  if (!currentYear?.id) {
    return <Box>Select an academic year to view fee details.</Box>;
  }

  if (isFeeDetailsError) {
    return (
      <Alert
        severity="error"
        action={
          <Button
            color="inherit"
            size="small"
            disabled={isFeeDetailsFetching}
            onClick={refetchFeeDetails}
          >
            Retry
          </Button>
        }
      >
        Fee details could not be loaded. Please try again.
      </Alert>
    );
  }

  if (isFeeDetailsLoading || (!feeDetails && isFeeDetailsFetching)) {
    return (
      <Stack
        spacing={1}
        sx={{ px: 1, pt: 0.5, pb: 1 }}
        role="status"
        aria-label="Loading fee details"
      >
        <Skeleton variant="rounded" sx={{ height: { xs: 176, md: 104 } }} />
        <Skeleton variant="rounded" height={240} />
        <Skeleton variant="rounded" height={200} />
      </Stack>
    );
  }

  if (!feeDetails) {
    return <Box>Fee details are unavailable for this student.</Box>;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <Scrollbar
        key={`${currentYear.id}:${student?.studentId}`}
        sx={{ flex: 1, minHeight: 0, px: 1, pt: 0.5, pb: 1 }}
      >
        <StudentFeeDetailsContent details={feeDetails} />
      </Scrollbar>
    </Box>
  );
};

export default ViewFeeDetails;
