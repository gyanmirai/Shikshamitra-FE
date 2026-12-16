import type { RootState } from 'src/redux/store';

import { useRef } from 'react';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { skipToken } from '@reduxjs/toolkit/query';
import { shikshaMitraToast } from 'src/components/toast';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import { parseApiProblemDetail, isGenericApiProblemMessage } from 'src/utils/api-problem-details';
import {
  useCreateStopMutation,
  useUpdateStopMutation,
  useGetStopZoneOptionsQuery,
} from 'src/redux/transport/vehicle-management/stop-management-api';

import { buildStopSaveBody } from '../Components/stop-save-body';
import { getStopManagementInitialValues } from '../Components/StopManagementInitialValuse';
import {
  stopManagementValidationSchema,
  googleStopManagementValidationSchema,
} from '../Components/StopManagementValidation';

import type { IStopData, IStopPayload } from '../Components/type';

export function useStopEditor({
  stop,
  stopName,
  googleSearch = false,
  onSaved,
}: {
  stop?: IStopData | null;
  stopName?: string;
  googleSearch?: boolean;
  onSaved: (saved: IStopData) => void;
}) {
  const mediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  const zones = useGetStopZoneOptionsQuery(mediumId ? { academicMediumId: mediumId } : skipToken);
  const [createStop] = useCreateStopMutation();
  const [updateStop] = useUpdateStopMutation();
  const saving = useRef(false);
  const initialValues = getStopManagementInitialValues(stopName, stop);
  const form = useFormik<IStopPayload>({
    initialValues,
    validationSchema: googleSearch
      ? googleStopManagementValidationSchema
      : stopManagementValidationSchema,
    onSubmit: async (values, helpers) => {
      if (!mediumId || saving.current) return;
      const savedZone = stop ? initialValues.zone : '';
      const zone = values.zone ?? '';
      if (!zone || (zone !== savedZone && !zones.currentData?.includes(zone))) {
        helpers.setFieldError('zone', 'Select an active zone or area.');
        return;
      }
      saving.current = true;
      const body = buildStopSaveBody(values, stop);
      let saved: IStopData;
      try {
        saved = stop
          ? await updateStop({ academicMediumId: mediumId, stopId: stop.id, body }).unwrap()
          : await createStop({ academicMediumId: mediumId, body }).unwrap();
      } catch (failure) {
        const { detail } = parseApiProblemDetail(failure);
        shikshaMitraToast.error({
          message: isGenericApiProblemMessage(detail)
            ? 'Could not save the stop. Try again.'
            : detail,
        });
        return;
      } finally {
        saving.current = false;
      }
      shikshaMitraToast.success({ message: stop ? 'Stop updated' : 'Stop added' });
      onSaved(saved);
    },
  });
  useFormikErrorFocus(form);

  return { form, mediumId, zones };
}
