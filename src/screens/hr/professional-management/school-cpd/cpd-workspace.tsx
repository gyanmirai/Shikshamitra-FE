'use client';

import type { CpdAccess } from 'src/redux/hr/school-cpd-api';

import { useState } from 'react';
import { hrPaths } from 'src/constants/hr-menus';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Alert, Stack, Button, MenuItem, TextField } from '@mui/material';
import {
  useGetSchoolCpdAccessQuery, useGetSchoolCpdPeriodsQuery, useDownloadSchoolCpdWorkbookMutation,
} from 'src/redux/hr/school-cpd-api';

import { CpdSetup } from './cpd-setup';
import { CpdRoster } from './cpd-roster';
import { formatPeriod } from './cpd-fields';
import { CpdProgress } from './cpd-progress';
import { PilotQueryError } from '../pilot/teacher-pilot-ui';
import { useStaffSessionOwner } from '../../staff-self-service/use-staff-session-owner';
import { CpdRecords, TrainingPeriodRequired, TrainingRecordsLoading } from './cpd-records';

type View = 'records' | 'setup' | 'roster' | 'legacy' | 'progress';

function WorkspaceContent({ owner, access, own }: { owner: string; access: CpdAccess; own: boolean }) {
  const [view, setView] = useState<View>('records');
  const [periodId, setPeriodId] = useState('');
  const periodsQuery = useGetSchoolCpdPeriodsQuery({ owner, own }, { refetchOnMountOrArgChange: true });
  const [download, { isLoading: downloading, isError: exportError }] = useDownloadSchoolCpdWorkbookMutation();
  const periods = periodsQuery.currentData ?? [];
  const period = periods.find((item) => item.id === periodId) ?? periods[0];
  if (periodsQuery.isError) return <PilotQueryError error={periodsQuery.error} retry={periodsQuery.refetch} />;
  if (!periodsQuery.currentData) return <TrainingRecordsLoading own={own} />;

  if (own) return <CpdRecords owner={owner} access={access} periods={periods} own />;

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}>
        <TextField select label="Workspace" value={view} sx={{ minWidth: 200 }}
          onChange={(event) => setView(event.target.value as View)}>
          <MenuItem value="records">Training records</MenuItem>
          {access.report && <MenuItem value="progress">Staff totals</MenuItem>}
          {access.record && <MenuItem value="roster">Record training</MenuItem>}
          {access.setup && <MenuItem value="setup">Periods and staff</MenuItem>}
          {access.setup && <MenuItem value="legacy">Legacy records</MenuItem>}
        </TextField>
        {period && (view === 'records' || view === 'setup' || view === 'progress') && (
          <TextField select label="Reporting period" value={period.id} fullWidth
            onChange={(event) => setPeriodId(event.target.value)}>
            {periods.map((item) => <MenuItem key={item.id} value={item.id}>{formatPeriod(item)}</MenuItem>)}
          </TextField>
        )}
        {access.report && period && (view === 'records' || view === 'progress') && (
          <Button variant="outlined" loading={downloading}
            onClick={() => download({ owner, periodId: period.id })}>Download inspection workbook</Button>
        )}
      </Stack>
      {exportError && <Alert severity="error">The inspection workbook could not be downloaded.</Alert>}
      {period && view === 'records' && (
        <Alert severity="info">
          {period.isCbse
            ? 'CBSE annual guidance: 25 board/government hours and 25 school hours. Use the workbook for category and delivery totals.'
            : 'This GSEB reporting period uses the school policy reference shown in the workbook.'}
        </Alert>
      )}
      {!period && view === 'records' && <TrainingPeriodRequired />}
      {!period && view !== 'records' && view !== 'setup' && view !== 'legacy' &&
        <Alert severity="info">Set up a reporting period and its eligible staff to start recording training.</Alert>}
      {view === 'records' && period &&
        <CpdRecords key={period.id} owner={owner} access={access} periods={periods} periodId={period.id} />}
      {view === 'progress' && period && access.report &&
        <CpdProgress key={period.id} owner={owner} periodId={period.id} isCbse={period.isCbse} />}
      {view === 'roster' && access.record && !!periods.length && <CpdRoster owner={owner} periods={periods} />}
      {view === 'setup' && access.setup && <CpdSetup key={period?.id ?? 'new'} owner={owner} period={period} />}
      {view === 'legacy' && access.setup && <CpdRecords owner={owner} access={access} periods={periods} unassigned />}
    </Stack>
  );
}

export default function CpdWorkspace({ own = false }: { own?: boolean }) {
  const owner = useStaffSessionOwner();
  const access = useGetSchoolCpdAccessQuery(owner ?? '', { skip: !owner, refetchOnMountOrArgChange: true });
  const grants = access.currentData;
  const usable = own ? grants?.own : grants && (grants.setup || grants.record || grants.review || grants.report);
  const heading = own ? 'My training' : 'School CPD';

  return (
    <Stack spacing={2.5} sx={{ px: { xs: 1, sm: own ? 2 : 0 }, py: own ? 2 : 0 }}>
      <CustomBreadcrumbs heading={heading} links={[
        own ? { name: 'Dashboard', href: '/dashboard' } :
          { name: 'Performance Management', href: hrPaths.professionalManagement.root },
        { name: heading },
      ]} />
      {owner && !access.isError && !grants && <TrainingRecordsLoading own={own} />}
      {access.isError && <PilotQueryError error={access.error} retry={access.refetch} />}
      {grants && !usable && <Alert severity="info">Training is unavailable for this account or school.</Alert>}
      {owner && grants && usable && !access.isError &&
        <Box sx={{ minWidth: 0 }}><WorkspaceContent key={owner} owner={owner} access={grants} own={own} /></Box>}
    </Stack>
  );
}
