import type { RootState } from 'src/redux/store';

import { useRef } from 'react';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import { parseApiProblemDetail, isGenericApiProblemMessage } from 'src/utils/api-problem-details';
import {
  useCreateStopMutation,
  useUpdateStopMutation,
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
  const [createStop] = useCreateStopMutation();
  const [updateStop] = useUpdateStopMutation();
  const saving = useRef(false);
  const form = useFormik<IStopPayload>({
    initialValues: getStopManagementInitialValues(stopName, stop),
    validationSchema: googleSearch
      ? googleStopManagementValidationSchema
      : stopManagementValidationSchema,
    onSubmit: async (values) => {
      if (!mediumId || saving.current) return;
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

  return { form, mediumId };
}
