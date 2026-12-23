'use client';

import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { View403 } from 'src/sections/error';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'src/routes/hooks';
import { RouterLink } from 'src/routes/components';
import { CustomTabs } from 'src/components/custom-tabs';
import { Box, Tab, Paper, Button } from '@mui/material';
import { SplashScreen } from 'src/components/loading-screen';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import {
  transportPaths,
  transportVehicleSetupTitle,
  transportVehicleSettingTasks,
} from 'src/constants/transport-menu';

import VehicleTypes from './VehicleType';
import ServicingTypes from './ServiceType';
import VehicleDocuments from './VehicleDocument';
import { settingCopy } from './vehicle-settings-model';
import { useTransportSettingsBack } from './use-transport-settings-back';
import SeatLayoutsScreen from '../seat-layouts/seat-layouts-screen';

const screens = {
  vehicle: VehicleTypes,
  documents: VehicleDocuments,
  servicing: ServicingTypes,
  layouts: SeatLayoutsScreen,
};
const documentCopy = {
  title: 'Vehicle Document',
  description: 'Configure the optional documents staff can upload for vehicles.',
};

export default function VehicleSettingsWorkspace() {
  const params = useSearchParams();
  const goBack = useTransportSettingsBack(transportPaths.setup);
  const { permissions, loading, permissionsInitialized } = useSelector(
    (state: RootState) => state.auth
  );
  const yearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const [addingTo, setAddingTo] = useState<string | null>(null);

  const tabs = transportVehicleSettingTasks.filter((task) =>
    hasGrantedPermission(permissions, task.viewPermission)
  );
  const selected = tabs.find((task) => task.key === params.get('tab')) ?? tabs[0];
  const ready = !loading && permissionsInitialized;
  const canWrite = ready && hasGrantedPermission(permissions, selected?.writePermission);
  const canDelete = ready && hasGrantedPermission(permissions, selected?.deletePermission);
  const catalog = selected && yearId && canWrite ? `${selected.key}:${yearId}` : null;
  if (addingTo && addingTo !== catalog) setAddingTo(null);

  if (!ready) return <SplashScreen />;
  if (!selected) return <View403 />;
  const Screen = screens[selected.key];
  const copy =
    selected.key === 'documents'
      ? documentCopy
      : selected.key === 'layouts'
        ? {
            title: 'Seat Layout',
            description: 'Configure reusable seating layouts for your vehicles.',
          }
        : settingCopy[selected.key];

  return (
    <Box sx={{ height: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <CustomBreadcrumbs
        heading={transportVehicleSetupTitle}
        layout="inline"
        isBack
        onBack={goBack}
        description={copy.description}
        links={[
          { name: 'Transport', href: transportPaths.dashboard },
          { name: 'Settings', href: transportPaths.settings.root },
          { name: transportVehicleSetupTitle },
        ]}
      />
      <Paper
        variant="outlined"
        sx={{
          flexShrink: 0,
          overflow: 'hidden',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          mb: 1,
        }}
      >
        <CustomTabs
          value={selected.key}
          density="compact"
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          aria-label="Vehicle setup tasks"
          sx={{ flex: '1 1 460px', minWidth: 0, '& .MuiTabs-flexContainer': { gap: 1 } }}
        >
          {tabs.map((task) => (
            <Tab
              key={task.key}
              component={RouterLink}
              href={task.path}
              prefetch={false}
              value={task.key}
              id={`vehicle-settings-${task.key}-tab`}
              aria-controls={`vehicle-settings-${task.key}-panel`}
              icon={task.icon}
              iconPosition="start"
              label={task.title}
              sx={{ textDecoration: 'none' }}
            />
          ))}
        </CustomTabs>
        {catalog && (
          <Box
            role="group"
            aria-label={`${selected.title} controls`}
            sx={{ p: 1, ml: 'auto', minWidth: 0, maxWidth: 1 }}
          >
            <Button
              type="button"
              size="small"
              variant="contained"
              color="inherit"
              aria-label={`Add ${copy.title}`}
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              onClick={() => setAddingTo(catalog)}
              sx={{ flexShrink: 0 }}
            >
              {copy.title}
            </Button>
          </Box>
        )}
      </Paper>
      <Box
        role="tabpanel"
        id={`vehicle-settings-${selected.key}-panel`}
        aria-labelledby={`vehicle-settings-${selected.key}-tab`}
        sx={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}
      >
        <Screen
          key={`${selected.key}:${yearId ?? ''}`}
          yearId={yearId}
          canWrite={canWrite}
          canDelete={canDelete}
          addOpen={Boolean(catalog && catalog === addingTo)}
          onCloseAdd={() => setAddingTo(null)}
        />
      </Box>
    </Box>
  );
}
