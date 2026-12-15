'use client';

import type { RootState } from 'src/redux/store';

import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'src/routes/hooks';
import { View403 } from 'src/sections/error';
import { RouterLink } from 'src/routes/components';
import { Box, Stack, Button, Skeleton } from '@mui/material';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { hasGrantedPermission, hasNavigationPermission } from 'src/utils/permissions';
import {
  transportPaths,
  transportOtherSettingsTasks,
  transportVehicleSettingTasks,
} from 'src/constants/transport-menu';

export default function TransportSettingScreen() {
  const router = useRouter();
  const { permissions, loading, permissionsInitialized } = useSelector(
    (state: RootState) => state.auth
  );
  const ready = !loading && permissionsInitialized;
  const firstTask = ready
    ? transportVehicleSettingTasks.find((task) =>
        hasGrantedPermission(permissions, task.viewPermission)
      )
    : undefined;
  const taskPath = firstTask?.path;

  useEffect(() => {
    if (taskPath) router.replace(taskPath);
  }, [router, taskPath]);

  const otherTasks = ready
    ? transportOtherSettingsTasks.filter((task) =>
        hasNavigationPermission(permissions, task.permissionName)
      )
    : [];

  if (ready && !firstTask && !otherTasks.length) return <View403 />;

  return (
    <Box sx={{ minWidth: 0 }}>
      <CustomBreadcrumbs
        heading="Transport Settings"
        layout="inline"
        description="Manage reusable transport settings for your school."
        links={[{ name: 'Transport', href: transportPaths.dashboard }, { name: 'Settings' }]}
      />
      {!ready || firstTask ? (
        <Skeleton variant="rounded" height={64} aria-label="Opening transport settings" />
      ) : (
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ px: 1 }}>
          {otherTasks.map((task) => (
            <Button key={task.path} component={RouterLink} href={task.path} variant="outlined">
              {task.title}
            </Button>
          ))}
        </Stack>
      )}
    </Box>
  );
}
