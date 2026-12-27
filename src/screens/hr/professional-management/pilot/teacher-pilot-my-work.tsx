'use client';

import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Tab, Tabs, Alert, Button } from '@mui/material';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrPaths, hrPilotPermissions } from 'src/constants/hr-menus';
import { staffSelfServicePaths } from 'src/constants/staff-self-service';
import { useWriteTeacherPilotMutation } from 'src/redux/hr/teacher-performance-pilot-api';

import { ClaimsTable, TeacherPilotClaims } from './teacher-pilot-cpd';
import { GrowthTable, TeacherPilotGrowth } from './teacher-pilot-growth';
import { PilotPageFrame, firstPilotPage, PilotFormDialog } from './teacher-pilot-ui';

export default function TeacherPilotMyWork() {
  const granted = useSelector((state: RootState) => state.auth.permissions);
  const [start, setStart] = useState(false);
  const [write] = useWriteTeacherPilotMutation();
  const params = useSearchParams();
  const router = useRouter();
  const growth = hasGrantedPermission(granted, [hrPilotPermissions.growthSelf, hrPilotPermissions.growthMentor]);
  const cpd = hasGrantedPermission(granted, hrPilotPermissions.cpdSelf);

  const pending = cpd && (!growth || params.get('view') === 'cpd')
    ? <ClaimsTable verify={false} rows={[]} total={0} page={firstPilotPage} loading />
    : growth ? <GrowthTable rows={[]} total={0} page={firstPilotPage} loading /> : undefined;
  return (
    <PilotPageFrame pending={pending} title="My Work" description="Manage coaching goals, classroom follow-up, and professional development claims.">
      {(context, owner) => {
        const showGrowth = growth && context.coaching;
        const showCpd = cpd && context.cpd;
        if (!showGrowth && !showCpd) return <Alert severity="info">There are no development activities available for this role.</Alert>;
        const active = showCpd && (!showGrowth || params.get('view') === 'cpd') ? 'cpd' : 'growth';
        return (
          <>
            {showGrowth && showCpd && (
              <Tabs value={active} aria-label="Teacher development work" onChange={(_event, value: string) => {
                const query = new URLSearchParams(params.toString());
                query.set('view', value);
                router.push(`${hrPaths.professionalManagement.myWork}?${query.toString()}`);
              }}>
                <Tab label="Growth and Coaching" value="growth" />
                <Tab label="CPD Claims" value="cpd" />
              </Tabs>
            )}
            {context.canStart && (active === 'growth' ? hasGrantedPermission(granted, hrPilotPermissions.growthSelf) : !context.schoolCpd) && (
              <Alert severity="info" action={<Button color="inherit" onClick={() => setStart(true)}>Start my plan</Button>}>
                Start your development record for {context.startsOn} to {context.endsOn}. A mentor is optional.
              </Alert>
            )}
            {context.canStart && start && (
              <PilotFormDialog title="Start my plan" fields={[]} initial={{}} submitLabel="Start plan"
                close={() => setStart(false)}
                submit={(_values, requestId) => write({ owner, method: 'POST', path: '/start',
                  body: { requestId, expectedRevision: 0 } }).unwrap()}>
                <Alert severity="info">Your school can assign a mentor who will see your growth goal and practice notes.</Alert>
              </PilotFormDialog>
            )}
            {context.startsOn === null && !(active === 'cpd' && context.schoolCpd) && (
              <Alert severity="info">Ask your school to configure the current academic year.</Alert>
            )}
            {active === 'growth' ? <TeacherPilotGrowth owner={owner} paused={context.paused} /> :
              <>
                {context.schoolCpd && (
                  <Alert severity="info" action={<Button color="inherit" href={staffSelfServicePaths.training}>My training</Button>}>
                    Open My training for reporting periods. Earlier claims below are read-only. Private drafts stay visible only to you.
                  </Alert>
                )}
                <TeacherPilotClaims owner={owner} paused={context.paused || context.schoolCpd}
                  verify={false} canCreate={context.ownEnrollmentActive && !context.schoolCpd} />
              </>}
          </>
        );
      }}
    </PilotPageFrame>
  );
}
