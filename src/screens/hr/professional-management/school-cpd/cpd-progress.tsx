'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';

import { useState } from 'react';
import { Alert, Stack, Typography } from '@mui/material';
import { useGetSchoolCpdProgressQuery } from 'src/redux/hr/school-cpd-api';

import { PilotTable, firstPilotPage, PilotQueryError } from '../pilot/teacher-pilot-ui';

const fields: IColumn[] = [
  { id: 'name', label: 'Staff member', rowHeader: true },
  { id: 'code', label: 'Staff code' },
  { id: 'creditedMinutes', label: 'Reviewed minutes' },
  { id: 'boardMinutes', label: 'Board or government' },
  { id: 'schoolMinutes', label: 'School' },
  { id: 'openItems', label: 'Open items' },
];

export function CpdProgress({ owner, periodId, isCbse }: { owner: string; periodId: string; isCbse: boolean }) {
  const [page, setPage] = useState(firstPilotPage);
  const query = useGetSchoolCpdProgressQuery({ owner, periodId }, { refetchOnMountOrArgChange: true });
  if (query.isError) return <PilotQueryError error={query.error} retry={query.refetch} />;
  const rows = query.currentData ?? [];
  const columns = isCbse ? fields : fields.filter((field) => field.id !== 'boardMinutes' && field.id !== 'schoolMinutes');

  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h2">Staff totals</Typography>
      {isCbse && <Alert severity="info">Amounts reflect school-reviewed credit. Use the workbook to reconcile CBSE categories.</Alert>}
      <PilotTable title="School CPD progress" id="school-cpd-progress" columns={columns}
        rows={rows.slice(page.skipCount, page.skipCount + page.maxResultCount)} total={rows.length}
        page={page} setPage={setPage} loading={query.isFetching && !query.currentData}
        empty="There are no eligible staff for this period." />
    </Stack>
  );
}
