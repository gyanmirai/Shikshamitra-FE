'use client';

import dayjs from 'dayjs';
import { useState, useEffect } from 'react';
import { Alert, Stack, Button, Typography, LinearProgress, TablePagination } from '@mui/material';
import {
  useGetMyIssuedPayslipsQuery,
  useDownloadMyIssuedPayslipMutation,
} from 'src/redux/hr/staff-self-service-api';

import { useStaffSessionOwner } from './use-staff-session-owner';

const pageSize = 12;

export default function MyPayslips() {
  const owner = useStaffSessionOwner();
  return owner ? (
    <PayslipsContent key={owner} owner={owner} />
  ) : (
    <Alert severity="info">A staff session is required to view your payslips.</Alert>
  );
}

function PayslipsContent({ owner }: { owner: string }) {
  const [page, setPage] = useState(0);
  const { currentData, isFetching, isError, refetch } = useGetMyIssuedPayslipsQuery(
    { owner, skipCount: page * pageSize, maxResultCount: pageSize },
    { refetchOnMountOrArgChange: true }
  );
  const [download, { isLoading: downloading, isError: downloadError }] =
    useDownloadMyIssuedPayslipMutation();

  const total = currentData?.totalCount;
  const lastPage = total === undefined ? page : Math.max(0, Math.ceil(total / pageSize) - 1);
  const outOfRange = !isFetching && !isError && page > lastPage;
  useEffect(() => {
    if (outOfRange) setPage(lastPage);
  }, [outOfRange, lastPage]);
  const visible = !isFetching && !isError && !outOfRange ? currentData : undefined;

  return (
    <Stack gap={2} sx={{ p: { xs: 2, md: 3 }, maxWidth: 840 }}>
      <Typography variant="h4" component="h1">
        My payslips
      </Typography>
      {(isFetching || outOfRange) && <LinearProgress aria-label="Loading payslips" />}
      {isError && (
        <Alert severity="error" action={<Button onClick={() => refetch()}>Retry</Button>}>
          Your issued payslips could not be retrieved.
        </Alert>
      )}
      {visible && downloadError && (
        <Alert severity="error">The payslip could not be downloaded. Try again.</Alert>
      )}
      {visible?.totalCount === 0 && <Alert severity="info">You have no issued payslips.</Alert>}
      {visible?.items.map((item) => {
        const month = dayjs(`${item.monthYear}-01`).format('MMMM YYYY');
        return (
          <Stack
            key={item.monthYear}
            direction="row"
            gap={2}
            alignItems="center"
            justifyContent="space-between"
            sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider' }}
          >
            <Typography>{month}</Typography>
            <Button
              disabled={downloading}
              aria-label={`Download ${month} payslip`}
              onClick={() => download({ owner, monthYear: item.monthYear })}
            >
              Download PDF
            </Button>
          </Stack>
        );
      })}
      {!!visible?.totalCount && visible.totalCount > pageSize && (
        <TablePagination
          component="div"
          page={page}
          count={visible.totalCount}
          onPageChange={(_event, next) => setPage(next)}
          rowsPerPage={pageSize}
          rowsPerPageOptions={[]}
        />
      )}
    </Stack>
  );
}
