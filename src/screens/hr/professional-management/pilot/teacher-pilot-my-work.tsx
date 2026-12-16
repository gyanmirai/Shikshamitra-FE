'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { Tab, Tabs, Alert } from '@mui/material';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrPaths, hrPilotPermissions } from 'src/constants/hr-menus';

import { PilotPageFrame } from './teacher-pilot-ui';
import { TeacherPilotClaims } from './teacher-pilot-cpd';
import { TeacherPilotGrowth } from './teacher-pilot-growth';

export default function TeacherPilotMyWork() {
  const granted = useSelector((state: RootState) => state.auth.permissions);
  const params = useSearchParams();
  const router = useRouter();
  const growth = hasGrantedPermission(granted, [hrPilotPermissions.growthSelf, hrPilotPermissions.growthMentor]);
  const cpd = hasGrantedPermission(granted, hrPilotPermissions.cpdSelf);

  return (
    <PilotPageFrame title="My Work" description="Manage coaching goals, classroom follow-up, and professional development claims.">
      {(context, owner) => {
        const showGrowth = growth && context.coaching;
        const showCpd = cpd && context.cpd;
        if (!showGrowth && !showCpd) return <Alert severity="info">The school has no enabled pilot activities for your role.</Alert>;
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
            {active === 'growth' ? <TeacherPilotGrowth owner={owner} paused={context.paused} /> :
              <TeacherPilotClaims owner={owner} paused={context.paused} verify={false} canCreate={context.ownEnrollmentActive} />}
          </>
        );
      }}
    </PilotPageFrame>
  );
}
