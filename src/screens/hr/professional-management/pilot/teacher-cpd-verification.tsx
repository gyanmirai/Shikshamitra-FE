'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrPaths, hrPilotPermissions } from 'src/constants/hr-menus';
import { useGetTeacherCpdWorksheetQuery } from 'src/redux/hr/teacher-performance-pilot-api';
import { Card, Alert, Stack, Button, Skeleton, Typography, CardContent } from '@mui/material';

import { ClaimsTable, domainNames, channelNames, deliveryNames, TeacherPilotClaims } from './teacher-pilot-cpd';
import { PilotFacts, PilotPageFrame, firstPilotPage, PilotQueryError, freshPilotQuery } from './teacher-pilot-ui';

function Worksheet({ owner }: { owner: string }) {
  const query = useGetTeacherCpdWorksheetQuery(owner, freshPilotQuery);
  if (query.isError) return <PilotQueryError error={query.error} retry={query.refetch} />;
  const worksheet = query.currentData;
  return (
    <Card variant="outlined" aria-busy={!worksheet}>
      <CardContent>
        <Stack spacing={2}>
          <Typography variant="h6">School-Reviewed CPD Worksheet</Typography>
          <PilotFacts items={[
            { label: 'School worksheet', value: worksheet?.reference ?? <Skeleton /> },
            { label: 'Reporting period', value: worksheet ? `${worksheet.startsOn} to ${worksheet.endsOn}` : <Skeleton /> },
            { label: 'Staff in your scope', value: worksheet?.staffCount ?? <Skeleton /> },
            { label: 'Verified claims', value: worksheet?.verifiedClaimCount ?? <Skeleton /> },
            ...(worksheet?.totals ?? []).map(({ channel, domain, mode, minutes }) => ({
              label: `${channelNames[channel]} · ${domainNames[domain]} · ${deliveryNames[mode]}`,
              value: `${minutes} minutes`,
            })),
          ]} />
          {worksheet?.totals.length === 0 && <Alert severity="info">No eligible credit has been verified for this period.</Alert>}
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function TeacherCpdVerification() {
  const granted = useSelector((state: RootState) => state.auth.permissions);
  const verify = hasGrantedPermission(granted, hrPilotPermissions.cpdVerify);
  const worksheet = hasGrantedPermission(granted, hrPilotPermissions.cpdWorksheetView);
  return (
    <PilotPageFrame pending={verify ? <ClaimsTable verify rows={[]} total={0} page={firstPilotPage} loading /> : undefined} title="CPD Verification" description="Review submissions and reconcile credits with the school worksheet.">
      {(context, owner) => context.schoolCpd ? (
        <Alert severity="info" action={<Button color="inherit" href={hrPaths.professionalManagement.schoolCpd}>School CPD</Button>}>
          Your school tracks training by reporting period. Review submissions and progress in School CPD.
        </Alert>
      ) : context.cpd ? (
        <Stack spacing={3}>
          {verify && <TeacherPilotClaims owner={owner} verify paused={context.paused} />}
          {worksheet && context.cohortName && <Worksheet owner={owner} />}
        </Stack>
      ) : <Alert severity="info">CPD verification is unavailable for this school.</Alert>}
    </PilotPageFrame>
  );
}
