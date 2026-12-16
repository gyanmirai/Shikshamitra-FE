import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { hasGrantedPermission } from 'src/utils/permissions';
import { transportPermissions } from 'src/constants/transport-menu';
import { useGetStopSchoolOriginQuery } from 'src/redux/transport/vehicle-management/stop-management-api';

import { useStopEditor } from './use-stop-editor';
import StopInformation from './StopManagementForm';
import { googleStopMapsConfigured } from './google-stop-maps';
import { TransportFormDrawer } from '../../components/transport-form-drawer';
import ZoneAreaForm from '../../settings/Zone/Area Manage/Components/ZoneForm';

import type { IStopData } from '../Components/type';

export function StopEditorDrawer({
  stop,
  googleSearch = false,
  onClose,
  onSaved,
}: {
  stop?: IStopData | null;
  googleSearch?: boolean;
  onClose: () => void;
  onSaved?: (saved: IStopData) => void;
}) {
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [zoneEditorMedium, setZoneEditorMedium] = useState<string>();
  const tenantId = useSelector((state: RootState) => state.auth.sessionContext?.tenantId);
  const canAddZone = useSelector((state: RootState) =>
    hasGrantedPermission(
      state.auth.permissions,
      `${transportPermissions.settings.zoneAreaConfiguration}.Add`
    )
  );
  const { form, mediumId, zones } = useStopEditor({
    stop,
    googleSearch,
    onSaved: (saved) => {
      onSaved?.(saved);
      onClose();
    },
  });
  const schoolOrigin = useGetStopSchoolOriginQuery(
    googleSearch && googleStopMapsConfigured && mediumId && tenantId
      ? { academicMediumId: mediumId, tenantId }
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
        submitDisabled={!mediumId || loadingLocation}
        onClose={onClose}
        onSubmit={(event) => {
          if (loadingLocation) {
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
            canAddZone && mediumId && !form.isSubmitting
              ? () => setZoneEditorMedium(mediumId)
              : undefined
          }
          previewLocation
          googleLocation={
            googleSearch
              ? {
                  existingPlaceId: stop?.googlePlaceId,
                  onSelectionLoadingChange: setLoadingLocation,
                  schoolOrigin: schoolOrigin.currentData,
                  schoolOriginUnavailable: schoolOrigin.isError,
                }
              : undefined
          }
        />
      </TransportFormDrawer>
      {canAddZone && zoneEditorMedium && zoneEditorMedium === mediumId && (
        <ZoneAreaForm
          academicMediumId={zoneEditorMedium}
          onClose={() => setZoneEditorMedium(undefined)}
        />
      )}
    </>
  );
}
