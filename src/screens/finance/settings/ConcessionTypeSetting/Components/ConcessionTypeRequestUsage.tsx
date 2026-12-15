import type { RootState } from 'src/redux/store';

import { skipToken } from '@reduxjs/toolkit/query';
import { useId, useState } from 'react';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { fDate } from 'src/utils/format-time';
import { hasGrantedPermission } from 'src/utils/permissions';
import { financePermissions } from 'src/constants/finance-menu';
import { ConcessionStatusTypeColors } from 'src/enums/concession-status-type';
import { Alert, Box, Button, Pagination, Stack, Typography } from '@mui/material';
import { useGetConcessionTypeRequestsQuery } from 'src/redux/finance/ConcessionManagement/concessionManagementApi';

const PAGE_SIZE = 5;

export function ConcessionTypeRequestUsage({ concessionTypeId }: { concessionTypeId: string }) {
  const headingId = useId();
  const [page, setPage] = useState(1);
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canView = hasGrantedPermission(permissions, financePermissions.fees.concessionActions.view);
  const { currentData, data, isFetching, isError, refetch } = useGetConcessionTypeRequestsQuery(
    canView && academicYearId
      ? { concessionTypeId, academicYearId, page, pageSize: PAGE_SIZE }
      : skipToken,
    { refetchOnMountOrArgChange: true }
  );
  const totalPages = Math.max(page, Math.ceil((data?.totalCount ?? 0) / PAGE_SIZE));

  return (
    <Stack spacing={0.5} component="section" aria-labelledby={headingId}>
      <Typography id={headingId} component="h3" variant="subtitle2">
        Concession requests using this type
      </Typography>
      {!canView && (
        <Typography variant="body2" color="text.secondary">
          You need permission to view concession requests.
        </Typography>
      )}
      {canView && !academicYearId && (
        <Typography variant="body2" color="text.secondary">
          Select an academic year to view concession requests.
        </Typography>
      )}
      {canView && isFetching && !currentData && (
        <Typography variant="body2" color="text.secondary" role="status">
          Loading concession requests…
        </Typography>
      )}
      {canView && isError && (
        <Alert
          severity="error"
          action={
            <Button size="small" onClick={() => refetch()}>
              Retry
            </Button>
          }
        >
          Couldn’t load concession requests.
        </Alert>
      )}
      {canView && !isError && currentData && (
        <>
          {currentData.items.length > 0 ? (
            <Stack
              component="ul"
              role="list"
              sx={{
                m: 0,
                px: 1.5,
                listStyle: 'none',
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
              }}
            >
              {currentData.items.map(
                ({ id, studentName, grNumber, status, statusName, createdAt }) => (
                  <Stack
                    component="li"
                    key={id}
                    direction="row"
                    alignItems="flex-start"
                    justifyContent="space-between"
                    gap={1}
                    sx={{ py: 0.75, '& + &': { borderTop: 1, borderColor: 'divider' } }}
                  >
                    <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      <Typography variant="body2" fontWeight="fontWeightSemiBold">
                        {studentName || 'Student name unavailable'}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {[grNumber && `GR ${grNumber}`, fDate(createdAt)]
                          .filter(Boolean)
                          .join(' · ')}
                      </Typography>
                    </Box>
                    <Label
                      color={ConcessionStatusTypeColors[status] ?? 'default'}
                      sx={{ flexShrink: 0 }}
                    >
                      {statusName.replace(/([a-z])([A-Z])/g, '$1 $2')}
                    </Label>
                  </Stack>
                )
              )}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              {page > 1
                ? 'No concession requests on this page.'
                : 'No concession requests for this type are visible in your current scope.'}
            </Typography>
          )}
        </>
      )}
      {canView && academicYearId && totalPages > 1 && (
        <Pagination
          aria-label="Concession request pages"
          count={totalPages}
          page={page}
          size="small"
          siblingCount={0}
          onChange={(_event, nextPage) => setPage(nextPage)}
        />
      )}
    </Stack>
  );
}
