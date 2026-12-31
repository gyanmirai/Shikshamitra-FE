'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { useState, useCallback } from 'react';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { Box, Stack, Button, Skeleton, Typography } from '@mui/material';
import { transportPaths, transportPermissions } from 'src/constants/transport-menu';
import { useGetDriverConductorByIdQuery } from 'src/redux/transport/vehicle-management/driver-conductor-api';

import DriverConductorForm from './Components/DriverConductorForm';
import DriverConductorTable from './Components/DriverManagementTable';
import { normalizeStaffRow } from './Components/transport-staff-model';

import type { IDriverConductor } from './Components/type';

type StaffProfileLink = {
  linkedStaffId?: string;
  linkedAction?: string;
};

function StaffWorkspace({
  academicYearId,
  linkedStaffId,
  linkedAction,
}: StaffProfileLink & { academicYearId: string }) {
  const [editor, setEditor] = useState<IDriverConductor | null>(null);
  const router = useRouter();
  const canEdit = useSelector((state: RootState) =>
    hasGrantedPermission(state.auth.permissions, transportPermissions.driverManagement)
  );
  const linkedEdit = Boolean(linkedStaffId && linkedAction === 'edit' && canEdit);
  const linked = useGetDriverConductorByIdQuery(
    { staffId: linkedStaffId ?? '', academicYearId },
    { skip: !linkedEdit }
  );
  const linkedEditor =
    linkedEdit && !linked.isError && linked.currentData
      ? normalizeStaffRow(linked.currentData)
      : undefined;

  const closeLinkedProfile = useCallback(() => {
    router.replace(transportPaths.driverManagement, { scroll: false });
  }, [router]);

  return (
    <>
      <DriverConductorTable
        academicYearId={academicYearId}
        linkedStaffId={linkedEdit ? undefined : linkedStaffId}
        onCloseLinkedProfile={closeLinkedProfile}
        onEdit={setEditor}
      />
      {linkedEdit &&
        !linkedEditor &&
        (linked.isError ? (
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="body2">Staff details could not load.</Typography>
            <Button size="small" onClick={linked.refetch}>
              Retry
            </Button>
            <Button size="small" onClick={closeLinkedProfile}>
              Close
            </Button>
          </Stack>
        ) : (
          <Skeleton variant="rounded" height={48} aria-label="Loading staff details" />
        ))}
      {(editor || linkedEditor) && (
        <DriverConductorForm
          editData={(editor || linkedEditor)!}
          onClose={() => {
            setEditor(null);
            if (linkedEdit) closeLinkedProfile();
          }}
        />
      )}
    </>
  );
}

export default function DriverManagementScreen({
  linkedStaffId,
  linkedAction,
}: StaffProfileLink = {}) {
  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  return (
    <Box
      sx={{ height: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
    >
      <CustomBreadcrumbs
        heading="Transport Staff"
        description="View drivers and conductors from the HR Staff Directory and manage their transport details."
        links={[{ name: 'Transport', href: transportPaths.dashboard }, { name: 'Transport Staff' }]}
      />
      {academicYearId ? (
        <StaffWorkspace
          key={academicYearId}
          academicYearId={academicYearId}
          linkedStaffId={linkedStaffId}
          linkedAction={linkedAction}
        />
      ) : (
        <Typography role="status" color="text.secondary" sx={{ p: 2 }}>
          Select an academic year to manage transport staff.
        </Typography>
      )}
    </Box>
  );
}
