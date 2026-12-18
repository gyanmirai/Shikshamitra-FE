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
  useGetStopPricingContextQuery,
} from 'src/redux/transport/vehicle-management/stop-management-api';

import { buildStopSaveBody } from '../Components/stop-save-body';
import { stopEditorValidationSchema } from '../Components/StopManagementValidation';
import { getStopManagementInitialValues } from '../Components/StopManagementInitialValuse';

import type { IStopData, IStopPayload } from '../Components/type';

export function useStopEditor({
  stop,
  stopName,
  googlePlaceId,
  manualLandmark,
  googleSearch = false,
  onSaved,
}: {
  stop?: IStopData | null;
  stopName?: string;
  googlePlaceId?: string;
  manualLandmark?: string;
  googleSearch?: boolean;
  onSaved: (saved: IStopData) => void;
}) {
  const mediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  const zones = useGetStopZoneOptionsQuery(mediumId ? { academicMediumId: mediumId } : skipToken);
  const pricing = useGetStopPricingContextQuery(
    mediumId ? { academicMediumId: mediumId, stopId: stop?.id } : skipToken
  );
  const context = pricing.currentData;
  const canEnterFare = Boolean(
    !pricing.isError && context?.stopBased && context.canEdit && context.effectiveFrom
  );
  const creationBlocked =
    !stop && (!context || pricing.isError || (context.stopBased && !canEnterFare));
  const isPricingBlocked = (values: IStopPayload) =>
    creationBlocked || (values.stopFare !== undefined && !canEnterFare);
  const [createStop] = useCreateStopMutation();
  const [updateStop] = useUpdateStopMutation();
  const saving = useRef(false);
  const initialValues = {
    ...getStopManagementInitialValues(stopName, stop),
    ...(!stop && googlePlaceId && { googlePlaceId }),
    ...(!stop && !googlePlaceId && manualLandmark && { landmark: manualLandmark }),
  };
  const form = useFormik<IStopPayload>({
    initialValues,
    validationSchema: stopEditorValidationSchema(
      googleSearch,
      canEnterFare ? (context?.stopFare ?? null) : undefined
    ),
    onSubmit: async (values, helpers) => {
      if (!mediumId || isPricingBlocked(values) || saving.current) return;
      const savedZone = stop ? initialValues.zone : '';
      const zone = values.zone ?? '';
      if (!zone || (zone !== savedZone && !zones.currentData?.includes(zone))) {
        helpers.setFieldError('zone', 'Select an active zone or area.');
        return;
      }
      saving.current = true;
      const newFare = values.stopFare;
      const amount = newFare ? Number(newFare) : undefined;
      const effectiveFrom = context?.effectiveFrom;
      const fare =
        canEnterFare && effectiveFrom && amount !== undefined && amount !== context?.stopFare
          ? { amount, effectiveFrom }
          : undefined;
      const body = buildStopSaveBody(values, stop, fare);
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

  return { form, mediumId, zones, pricing, pricingBlocked: isPricingBlocked(form.values) };
}
