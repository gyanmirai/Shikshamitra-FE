import type { ReactNode } from 'react';

import { Label } from 'src/components/label';
import { fDate } from 'src/utils/format-time';
import { GlobalIcons } from 'src/utils/icons';
import { skipToken } from '@reduxjs/toolkit/query';
import { DialogScrollContent } from 'src/components/customDialog';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Grid, Stack, Button, Skeleton, Typography } from '@mui/material';
import {
  useGetDriverConductorByIdQuery,
  useGetTransportStaffEmployeeDocumentsQuery,
} from 'src/redux/transport/vehicle-management/driver-conductor-api';

import StaffDocumentPreviewAction from './StaffDocumentPreviewAction';
import { normalizeStaffRow, staffLicenceDisplay } from './transport-staff-model';

import type { IDriverConductor } from './type';

function StaffFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Grid size={{ xs: 12, sm: 6 }}>
      <Typography component="dt" variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
        {children || '—'}
      </Typography>
    </Grid>
  );
}

export default function DriverProfile({
  driverData,
  staffId,
  academicYearId,
}: { academicYearId: string } & (
  { driverData: IDriverConductor; staffId?: never } | { driverData?: never; staffId: string }
)) {
  const profileId = staffId ?? driverData?.id;
  const staffScope =
    driverData?.isDirectoryOnly || !profileId ? skipToken : { staffId: profileId, academicYearId };
  const profileQuery = useGetDriverConductorByIdQuery(staffScope);
  const profile = profileQuery.currentData
    ? normalizeStaffRow(profileQuery.currentData)
    : driverData;
  const documentScope =
    driverData?.isDirectoryOnly && driverData.employeeGuid && driverData.roleId !== undefined
      ? { academicYearId, employeeId: driverData.employeeGuid, role: driverData.roleId }
      : profile
        ? staffScope
        : skipToken;
  const documentQuery = useGetTransportStaffEmployeeDocumentsQuery(documentScope);

  if (!profile) {
    return (
      <DialogScrollContent>
        {profileQuery.isError ? (
          <Stack spacing={1} alignItems="flex-start">
            <Typography variant="body2" color="text.secondary">
              Staff details could not load.
            </Typography>
            <Button size="small" color="inherit" onClick={() => profileQuery.refetch()}>
              Retry
            </Button>
          </Stack>
        ) : (
          <Skeleton variant="rounded" height={160} aria-label="Loading staff details" />
        )}
      </DialogScrollContent>
    );
  }

  return (
    <DialogScrollContent>
      <Stack spacing={2}>
        <FormSectionCard title="Staff Details" icon={GlobalIcons.studentProfile}>
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
            <Typography variant="subtitle1">{profile.name}</Typography>
            <Label
              color={
                profile.status === 'Active'
                  ? 'success'
                  : profile.status === 'On Leave'
                    ? 'warning'
                    : 'default'
              }
            >
              {profile.status}
            </Label>
          </Stack>
          <Grid component="dl" container spacing={1.5} sx={{ m: 0 }}>
            <StaffFact label="Staff code">{profile.employeeCode ?? profile.employeeId}</StaffFact>
            <StaffFact label="Role">{profile.role}</StaffFact>
            <StaffFact label="Phone number">{profile.phoneNo}</StaffFact>
            <StaffFact label="Email">{profileQuery.currentData?.email}</StaffFact>
            <StaffFact label="Experience">{profile.experience}</StaffFact>
            <StaffFact label="Assigned route">{profile.assignedRoute || 'Unassigned'}</StaffFact>
            {profile.role === 'Driver' && (
              <>
                <StaffFact label="Licence number">{profile.licenceNo}</StaffFact>
                <StaffFact label="Licence expiry">
                  <Stack
                    direction="row"
                    flexWrap="wrap"
                    alignItems="center"
                    gap={0.5}
                    component="span"
                  >
                    {staffLicenceDisplay(profile)}
                    {profile.licenceStatus === 'Expired' && <Label color="error">Expired</Label>}
                    {profile.licenceStatus === 'ExpiringSoon' && (
                      <Label color="warning">Expiring soon</Label>
                    )}
                  </Stack>
                </StaffFact>
              </>
            )}
            {profileQuery.currentData?.creationTime && (
              <StaffFact label="Transport record created">
                {fDate(profileQuery.currentData.creationTime)}
              </StaffFact>
            )}
            {profile.remarks && <StaffFact label="Remarks">{profile.remarks}</StaffFact>}
          </Grid>
          {profileQuery.isLoading && <Skeleton width={160} aria-label="Loading staff details" />}
          {profileQuery.isError && (
            <Button
              size="small"
              onClick={() => profileQuery.refetch()}
              sx={{ alignSelf: 'flex-start' }}
            >
              Retry loading staff details
            </Button>
          )}
        </FormSectionCard>
        <FormSectionCard
          title="Documents"
          icon={GlobalIcons.documentIcon}
          descriptionTooltip="Document status is based on the employee’s HR Staff Documents."
        >
          {documentQuery.isLoading ? (
            <Skeleton variant="rounded" height={42} aria-label="Loading staff documents" />
          ) : documentQuery.isError ? (
            <Button
              size="small"
              onClick={() => documentQuery.refetch()}
              sx={{ alignSelf: 'flex-start' }}
            >
              Retry loading documents
            </Button>
          ) : documentQuery.currentData?.documents.length ? (
            documentQuery.currentData.documents.map((document) => (
              <Box
                key={document.documentTypeId}
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1,
                }}
              >
                <Typography variant="body2">{document.name}</Typography>
                <Stack direction="row" alignItems="center" spacing={0.75}>
                  <Label color={document.status === 'OnFile' ? 'success' : 'warning'}>
                    {document.status === 'OnFile' ? 'Uploaded' : 'Pending'}
                  </Label>
                  {documentScope !== skipToken &&
                    document.status === 'OnFile' &&
                    document.documentId &&
                    documentQuery.currentData?.canPreview && (
                      <StaffDocumentPreviewAction document={document} scope={documentScope} />
                    )}
                </Stack>
              </Box>
            ))
          ) : (
            <Typography variant="body2" color="text.secondary">
              No transport documents configured for this role.
            </Typography>
          )}
        </FormSectionCard>
      </Stack>
    </DialogScrollContent>
  );
}
