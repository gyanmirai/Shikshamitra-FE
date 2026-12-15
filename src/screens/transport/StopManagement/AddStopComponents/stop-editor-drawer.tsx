import { useState } from 'react';

import { useStopEditor } from './use-stop-editor';
import StopInformation from './StopManagementForm';
import { TransportFormDrawer } from '../../components/transport-form-drawer';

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
  const { form, mediumId } = useStopEditor({
    stop,
    googleSearch,
    onSaved: (saved) => {
      onSaved?.(saved);
      onClose();
    },
  });

  return (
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
        previewLocation
        googleLocation={
          googleSearch
            ? { existingPlaceId: stop?.googlePlaceId, onSelectionLoadingChange: setLoadingLocation }
            : undefined
        }
      />
    </TransportFormDrawer>
  );
}
