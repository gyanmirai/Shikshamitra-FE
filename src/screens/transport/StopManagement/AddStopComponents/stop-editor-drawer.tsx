import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { hasGrantedPermission } from 'src/utils/permissions';
import { transportPermissions } from 'src/constants/transport-menu';
import { useGetStopSchoolOriginQuery } from 'src/redux/transport/vehicle-management/stop-management-api';

import { useStopEditor } from './use-stop-editor';
import StopInformation from './StopManagementForm';
import { StopFareSection } from './stop-fare-section';
import { googleStopMapsConfigured } from './google-stop-maps';
import { TransportFormDrawer } from '../../components/transport-form-drawer';
import ZoneAreaForm from '../../settings/Zone/Area Manage/Components/ZoneForm';

import type { IStopData } from '../Components/type';

export function StopEditorDrawer({
  stop,
  stopName,
  googlePlaceId,
  manualLandmark,
  googleSearch = false,
  onClose,
  onSaved,
}: {
  stop?: IStopData | null;
  stopName?: string;
  googlePlaceId?: string;
  manualLandmark?: string;
  googleSearch?: boolean;
  onClose: () => void;
  onSaved?: (saved: IStopData) => void;
}) {
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [zoneEditorYear, setZoneEditorYear] = useState<string>();
  const tenantId = useSelector((state: RootState) => state.auth.sessionContext?.tenantId);
  const canAddZone = useSelector((state: RootState) =>
    hasGrantedPermission(
      state.auth.permissions,
      `${transportPermissions.settings.zoneAreaConfiguration}.Add`
    )
  );
  const { form, yearId, zones, pricing, pricingBlocked } = useStopEditor({
    stop,
    stopName,
    googlePlaceId,
    manualLandmark,
    googleSearch,
    onSaved: (saved) => {
      onSaved?.(saved);
      onClose();
    },
  });
  const schoolOrigin = useGetStopSchoolOriginQuery(
    googleSearch && googleStopMapsConfigured && yearId && tenantId
      ? { academicYearId: yearId, tenantId }
      : skipToken
  );

  return (
    <>
      <TransportFormDrawer
        title={stop ? 'Edit Stop' : 'Add Stop'}
        description="Save a pickup or drop location that can be reused across routes."
        dirty={form.dirty}
        busy={form.isSubmitting}
        wide={googleSearch}
        submitDisabled={!yearId || loadingLocation || pricingBlocked}
        onClose={onClose}
        onSubmit={(event) => {
          if (loadingLocation || pricingBlocked) {
            event.preventDefault();
            return;
          }
          form.handleSubmit(event);
        }}
      >
        <StopInformation
          formik={form}
          zones={zones}
          onAddZone={
            canAddZone && yearId && !form.isSubmitting ? () => setZoneEditorYear(yearId) : undefined
          }
          previewLocation
          googleLocation={
            googleSearch
              ? {
                  existingPlaceId: stop?.googlePlaceId ?? googlePlaceId,
                  calculateInitialDistance: !stop && Boolean(googlePlaceId),
                  onSelectionLoadingChange: setLoadingLocation,
                  schoolOrigin: schoolOrigin.currentData,
                  schoolOriginUnavailable: schoolOrigin.isError,
                }
              : undefined
          }
        />
        {yearId && (
          <StopFareSection form={form} pricing={pricing} locationLoading={loadingLocation} />
        )}
      </TransportFormDrawer>
      {canAddZone && zoneEditorYear && zoneEditorYear === yearId && (
        <ZoneAreaForm
          academicYearId={zoneEditorYear}
          rows={(zones.currentData ?? []).map((zoneName) => ({ id: zoneName, zoneName }))}
          onClose={() => setZoneEditorYear(undefined)}
        />
      )}
    </>
  );
}
