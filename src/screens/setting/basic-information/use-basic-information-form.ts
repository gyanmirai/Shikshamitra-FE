import { useState } from 'react';
import { useFormik } from 'formik';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useAddTenantMutation, useUpdateTenantMutation } from 'src/redux/tenant/tenantApi';

import { basicInformationvalidationSchema } from '../validationSchema';

import type { IFormValues } from '../type';
import type { BasicInformationFormProps } from './types';

export function useBasicInformationForm({
  editData,
  handleClose,
  canSubmit = true,
}: BasicInformationFormProps) {
  const [openedRecord] = useState(editData);
  const [concurrencyStamp, setConcurrencyStamp] = useState(editData?.concurrencyStamp);
  const [addTenant, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddTenantMutation,
    popupConfig: { success: true, successMessage: 'Tenant Added Successfully' },
  });
  const [updateTenant, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateTenantMutation,
    popupConfig: { success: true, successMessage: 'Tenant Updated Successfully' },
  });
  const properties = openedRecord?.extraProperties;
  const country = properties?.Country;
  const state = properties?.State;
  const formik = useFormik<IFormValues>({
    initialValues: {
      instituteName: properties?.InstituteName ?? openedRecord?.name ?? '',
      instituteLogo: properties?.Logo ?? [],
      instituteBanner: properties?.Banner ?? [],
      addressLine1: properties?.Address1 ?? '',
      addressLine2: properties?.Address2 ?? '',
      addressLine3: properties?.Address3 ?? '',
      city: { name: properties?.City ?? '' },
      stateProvince: typeof state === 'string' ? { name: state } : (state ?? { name: '' }),
      country:
        typeof country === 'string'
          ? { name: country, isoCode: country.toLowerCase() === 'india' ? 'IN' : undefined }
          : (country ?? { name: 'India', isoCode: 'IN' }),
      zipPostalCode: properties?.PostalCode ?? '',
      contactNumber: properties?.ContactNumber ?? '',
      emailAddress: properties?.Email ?? openedRecord?.adminEmailAddress ?? '',
      password: '',
      principleSign: properties?.PrincipleSign ?? [],
    },
    validationSchema: basicInformationvalidationSchema,
    onSubmit: async (values, helpers) => {
      if (!canSubmit) return;
      helpers.setStatus(undefined);
      if (openedRecord && !openedRecord.name) {
        helpers.setStatus('The school code is unavailable. Reload the profile before saving.');
        return;
      }
      const extraProperties = {
        Country: values.country?.name,
        State: values.stateProvince?.name,
        City: values.city?.name,
        Address1: values.addressLine1,
        Address2: values.addressLine2,
        Address3: values.addressLine3,
        ContactNumber: values.contactNumber,
        PostalCode: values.zipPostalCode,
        InstituteName: values.instituteName,
        Email: values.emailAddress,
      };
      try {
        if (openedRecord) {
          const saved = await updateTenant({
            id: openedRecord.id,
            body: { name: openedRecord.name, concurrencyStamp, extraProperties },
          }).unwrap();
          setConcurrencyStamp((current) => saved?.concurrencyStamp || current);
        } else {
          await addTenant({
            name: values.instituteName,
            adminEmailAddress: values.emailAddress,
            adminPassword: values.password,
            extraProperties,
          }).unwrap();
        }
        helpers.resetForm({ values });
        handleClose?.();
      } catch (error) {
        helpers.setStatus(
          parseApiProblemDetail(error).detail || 'School profile could not be saved. Try again.'
        );
      }
    },
  });
  return {
    formik,
    editing: Boolean(openedRecord),
    saving: isLoading || isUpdateLoading || formik.isSubmitting,
  };
}
