'use client';

import type { RootState } from 'src/redux/store';
import type {
  StaffOption,
  StaffDocumentRequirement,
} from 'src/redux/transport/vehicle-management/driver-conductor-api';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { useState, useCallback } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { DatePicker } from '@mui/x-date-pickers';
import { skipToken } from '@reduxjs/toolkit/query';
import { Grid, Alert, TextField } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import {
  parseApiProblemDetail,
  isApiProblemCodeMessage,
  isGenericApiProblemMessage,
} from 'src/utils/api-problem-details';
import {
  useAddDriverConductorMutation,
  useUpdateDriverConductorMutation,
  useGetTransportStaffEmployeeDocumentsQuery,
  useLazyGetTransportStaffEmployeeOptionsQuery,
  useUploadTransportStaffEmployeeDocumentMutation,
} from 'src/redux/transport/vehicle-management/driver-conductor-api';

import StaffDocumentsSection from './StaffDocumentsSection';
import { getStaffDocumentFileError } from './staff-document-upload';
import { TransportFormDrawer } from '../../components/transport-form-drawer';
import { getDriverConductorInitialValues } from './DriverManagementInitialValues';
import {
  normalizeDriverLicence,
  licenceExpiryPastMessage,
  driverConductorValidationSchema,
} from './DriverManagementValidation';

import type { IDriverConductor } from './type';
import type { DriverConductorValues } from './DriverManagementInitialValues';

const roles = [
  { label: 'Driver', value: 0 },
  { label: 'Conductor', value: 1 },
];
const employeePageSize = 20;
const pairSize = { xs: 12, sm: 6 } as const;

function saveErrorMessage(error: unknown, fallback: string) {
  const { detail } = parseApiProblemDetail(error);
  return !detail || isGenericApiProblemMessage(detail) || isApiProblemCodeMessage(detail)
    ? fallback
    : detail;
}

export default function DriverConductorForm({
  onClose,
  editData,
}: {
  onClose: () => void;
  editData: IDriverConductor;
}) {
  const academicMediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  const persistedStaffId = editData.isDirectoryOnly ? undefined : editData.id;
  const [searchEmployees] = useLazyGetTransportStaffEmployeeOptionsQuery();
  const [createStaff] = useAddDriverConductorMutation();
  const [updateStaff] = useUpdateDriverConductorMutation();
  const [uploadDocument] = useUploadTransportStaffEmployeeDocumentMutation();
  const [savedStaffId, setSavedStaffId] = useState<string>();
  const [fileErrors, setFileErrors] = useState<Record<string, string | undefined>>({});
  const [selectedEmployee, setSelectedEmployee] = useState<StaffOption | null>(() =>
    editData.employeeGuid
      ? {
          id: editData.employeeGuid,
          label: editData.employeeCode
            ? `${editData.name} (${editData.employeeCode})`
            : editData.name,
          value: editData.employeeGuid,
        }
      : null
  );

  const form = useFormik<DriverConductorValues>({
    initialValues: getDriverConductorInitialValues(editData),
    validationSchema: driverConductorValidationSchema,
    onSubmit: async (values, helpers): Promise<void> => {
      if (!academicMediumId) return;

      if (
        !savedStaffId &&
        values.role === 0 &&
        values.licenceExpiry?.isBefore(licenceMinDate, 'day') &&
        !(
          persistedStaffId &&
          values.role === initialValues.role &&
          values.employeeId === initialValues.employeeId &&
          normalizeDriverLicence(values.licenceNo) ===
            normalizeDriverLicence(initialValues.licenceNo) &&
          values.licenceExpiry.isSame(initialValues.licenceExpiry, 'day')
        )
      ) {
        helpers.setFieldError('licenceExpiry', licenceExpiryPastMessage);
        return;
      }

      const queuedFiles = Object.entries(values.files).filter(
        (entry): entry is [string, File] => entry[1] instanceof File
      );
      const checklist = documents.currentData;
      if (
        queuedFiles.length &&
        (!checklist?.canUpload || documents.isFetching || documents.isError)
      ) {
        shikshaMitraToast.error({
          message: 'Could not confirm document upload access. Refresh the documents and try again.',
        });
        return;
      }

      const requirements = new Map(
        checklist?.documents.map((document) => [document.documentTypeId, document])
      );
      const invalidFile = queuedFiles
        .map(([id, file]) => {
          const requirement = requirements.get(id);
          const error =
            requirement?.status === 'Missing'
              ? getStaffDocumentFileError(file, requirement)
              : undefined;
          return { id, requirement, error };
        })
        .find(({ requirement, error }) => !requirement || error);
      if (invalidFile) {
        if (invalidFile.error)
          setFileErrors((previous) => ({ ...previous, [invalidFile.id]: invalidFile.error }));
        else
          shikshaMitraToast.error({
            message: 'The staff document checklist changed. Review it and try again.',
          });
        return;
      }

      let staffId = savedStaffId;
      if (!staffId) {
        try {
          const keepLicence =
            values.role === 0 ||
            (editData.role === 'Conductor' && editData.employeeGuid === values.employeeId);
          const body = {
            employeeId: values.employeeId,
            role: values.role,
            licenseNo: keepLicence ? values.licenceNo.trim() || null : null,
            licenseExpiryDate:
              keepLicence && values.licenceExpiry
                ? `${values.licenceExpiry.format('YYYY-MM-DD')}T00:00:00Z`
                : null,
            experienceYears: values.experienceYears ? Number(values.experienceYears) : null,
            remarks: values.remarks.trim() || null,
          };
          if (persistedStaffId) {
            await updateStaff({ staffId: persistedStaffId, academicMediumId, body }).unwrap();
            staffId = persistedStaffId;
          } else {
            const created = await createStaff({ academicMediumId, body }).unwrap();
            staffId = created.id;
          }
        } catch (error) {
          const { errorCode } = parseApiProblemDetail(error);
          if (errorCode === 'TR:Staff:050009') {
            helpers.setFieldError(
              'licenceNo',
              'This licence number is already used by another driver.'
            );
          } else if (errorCode === 'TR:Staff:050010') {
            helpers.setFieldError('licenceExpiry', licenceExpiryPastMessage);
          } else if (errorCode === 'TR:Staff:050011') {
            helpers.setFieldError('licenceNo', 'Enter a licence number of 50 characters or fewer.');
          } else {
            shikshaMitraToast.error({
              message: saveErrorMessage(error, 'Could not save transport staff. Try again.'),
            });
          }
          return;
        }
      }

      if (staffId && queuedFiles.length) {
        setSavedStaffId(staffId);
        const remainingFiles = { ...values.files };
        // HR documents share an employee record. Wait for each write before starting the next.
        // eslint-disable-next-line no-restricted-syntax
        for (const [documentTypeId, file] of queuedFiles) {
          const item = requirements.get(documentTypeId);
          if (item?.status === 'Missing') {
            try {
              // eslint-disable-next-line no-await-in-loop
              await uploadDocument({ academicMediumId, staffId, documentTypeId, file }).unwrap();
            } catch (error) {
              // eslint-disable-next-line no-await-in-loop
              await helpers.setFieldValue('files', remainingFiles, false);
              const message = saveErrorMessage(error, `Could not upload ${item.name}. Try again.`);
              setFileErrors((previous) => ({ ...previous, [documentTypeId]: message }));
              shikshaMitraToast.error({ message: `Staff details were saved. ${message}` });
              if (scope?.staffId === staffId && !scope.employeeId) documents.refetch();
              return;
            }
          }
          delete remainingFiles[documentTypeId];
        }
      }

      shikshaMitraToast.success({ message: 'Transport staff saved.' });
      onClose();
    },
  });
  useFormikErrorFocus(form);

  const { initialValues, values, isSubmitting } = form;
  const matchesSavedSelection =
    values.employeeId === initialValues.employeeId && values.role === initialValues.role;
  const checklistStaffId = savedStaffId ?? (matchesSavedSelection ? persistedStaffId : undefined);
  const scope =
    academicMediumId && (checklistStaffId || values.employeeId)
      ? checklistStaffId
        ? { academicMediumId, staffId: checklistStaffId }
        : {
            academicMediumId,
            employeeId: values.employeeId,
            role: values.role,
            staffId: persistedStaffId,
          }
      : undefined;
  const documents = useGetTransportStaffEmployeeDocumentsQuery(scope ?? skipToken);
  const licenceMinDate = dayjs(documents.currentData?.schoolDate).startOf('day');
  const fetchEmployees = useCallback(
    async (search: string, pageNumber: number) => {
      if (!academicMediumId) return { data: [], hasMore: false };
      return searchEmployees(
        {
          academicMediumId,
          role: values.role,
          staffId: persistedStaffId,
          search,
          pageNumber,
          pageSize: employeePageSize,
        },
        true
      ).unwrap();
    },
    [academicMediumId, persistedStaffId, searchEmployees, values.role]
  );
  const hasFiles = Object.values(values.files).some(Boolean);
  const dirty = savedStaffId ? hasFiles : form.dirty;
  const showDriverLicence = values.role === 0;
  const staffIdentityLocked = Boolean(editData.isDirectoryOnly || savedStaffId);

  function changeSelection<K extends 'employeeId' | 'role'>(
    key: K,
    value: DriverConductorValues[K]
  ) {
    if (values[key] === value) return;
    if (hasFiles) {
      shikshaMitraToast.info({
        message: 'Selected files were cleared. Choose files for the current staff selection.',
      });
    }
    setFileErrors({});
    const nextValues = { ...values, [key]: value, files: {} };
    if (key === 'role') {
      setSelectedEmployee(null);
      nextValues.employeeId = '';
      nextValues.licenceNo = '';
      nextValues.licenceExpiry = null;
      form.setTouched(
        { ...form.touched, employeeId: false, licenceNo: false, licenceExpiry: false },
        false
      );
    }
    form.setValues(nextValues);
  }

  const fileRejected = useCallback((document: StaffDocumentRequirement, message: string) => {
    setFileErrors((previous) => ({ ...previous, [document.documentTypeId]: message }));
  }, []);

  const { setFieldValue } = form;
  const changeFile = useCallback(
    (document: StaffDocumentRequirement, file?: File) => {
      const error = file && getStaffDocumentFileError(file, document);
      setFileErrors((previous) => ({ ...previous, [document.documentTypeId]: error }));
      if (!error)
        setFieldValue('files', { ...values.files, [document.documentTypeId]: file }, false);
    },
    [setFieldValue, values.files]
  );

  const errorFor = (name: keyof Omit<DriverConductorValues, 'files'>) =>
    form.touched[name] && typeof form.errors[name] === 'string' ? form.errors[name] : undefined;
  const fieldProps = (name: keyof Omit<DriverConductorValues, 'files' | 'licenceExpiry'>) => ({
    ...form.getFieldProps(name),
    disabled: Boolean(savedStaffId),
    size: 'small' as const,
    fullWidth: true,
    error: Boolean(errorFor(name)),
    helperText: errorFor(name),
  });

  return (
    <TransportFormDrawer
      title="Edit Transport Staff"
      description="Update transport details and review the employee’s documents."
      dirty={dirty}
      busy={isSubmitting}
      wide
      desktopMaxWidth={820}
      submitDisabled={!academicMediumId || (hasFiles && documents.isFetching)}
      submitLabel={savedStaffId && hasFiles ? 'Retry upload' : undefined}
      onClose={onClose}
      onSubmit={form.handleSubmit}
    >
      {!academicMediumId && (
        <Alert severity="info">Select an academic medium to edit transport staff.</Alert>
      )}
      <FormSectionCard
        icon={GlobalIcons.studentProfile}
        title="Staff Details"
        descriptionTooltip={
          editData.isDirectoryOnly
            ? 'The employee and role come from the HR Staff Directory.'
            : 'Choose a transport role, then select an employee with that role.'
        }
      >
        <Grid container spacing={1}>
          <Grid size={pairSize}>
            <ShakingTextField error={Boolean(errorFor('role'))}>
              <CustomSelect
                name="role"
                label="Role"
                size="small"
                options={roles}
                value={values.role}
                disabled={staffIdentityLocked}
                formControlProps={{ fullWidth: true, required: true }}
                error={Boolean(errorFor('role'))}
                helperText={errorFor('role')}
                onChange={(value) => changeSelection('role', Number(value) === 1 ? 1 : 0)}
                onBlur={() => form.setFieldTouched('role', true)}
              />
            </ShakingTextField>
          </Grid>
          <Grid size={pairSize}>
            <ShakingTextField error={Boolean(errorFor('employeeId'))}>
              <PaginatedSearchSelect<StaffOption>
                key={`${academicMediumId}:${values.role}`}
                name="employeeId"
                fullWidth
                required
                size="small"
                label="Employee"
                placeholder="Search by name or staff code"
                noOptionsText={showDriverLicence ? 'No drivers found.' : 'No conductors found.'}
                disabled={!academicMediumId || staffIdentityLocked}
                value={selectedEmployee}
                fetchOptions={fetchEmployees}
                filterOptions={(options) => options}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                searchOnValueReset={false}
                error={Boolean(errorFor('employeeId'))}
                helperText={errorFor('employeeId')}
                onBlur={() => form.setFieldTouched('employeeId', true)}
                onChange={(_, option) => {
                  setSelectedEmployee(option);
                  changeSelection('employeeId', option?.id ?? '');
                }}
              />
            </ShakingTextField>
          </Grid>
          {showDriverLicence && (
            <>
              <Grid size={pairSize}>
                <ShakingTextField error={Boolean(errorFor('licenceNo'))}>
                  <TextField label="Licence number" required {...fieldProps('licenceNo')} />
                </ShakingTextField>
              </Grid>
              <Grid size={pairSize}>
                <ShakingTextField error={Boolean(errorFor('licenceExpiry'))}>
                  <DatePicker
                    label="Licence expiry"
                    value={values.licenceExpiry}
                    minDate={licenceMinDate}
                    disabled={Boolean(savedStaffId)}
                    onChange={(value) => form.setFieldValue('licenceExpiry', value)}
                    slotProps={{
                      textField: {
                        name: 'licenceExpiry',
                        size: 'small',
                        fullWidth: true,
                        required: true,
                        onBlur: () => form.setFieldTouched('licenceExpiry', true),
                        error: Boolean(errorFor('licenceExpiry')),
                        helperText: errorFor('licenceExpiry'),
                      },
                    }}
                  />
                </ShakingTextField>
              </Grid>
            </>
          )}
          <Grid size={pairSize}>
            <ShakingTextField error={Boolean(errorFor('experienceYears'))}>
              <NumericFormatCustom
                label="Experience (years)"
                {...fieldProps('experienceYears')}
                onChange={undefined}
                onValueChange={({ value }, source) => {
                  if (source.source === 'event') form.setFieldValue('experienceYears', value);
                }}
                prefix=""
                thousandSeparator={false}
                decimalScale={0}
                roundToWholeRupees={false}
              />
            </ShakingTextField>
          </Grid>
          <Grid size={pairSize}>
            <ShakingTextField error={Boolean(errorFor('remarks'))}>
              <TextField label="Remarks" multiline minRows={1} {...fieldProps('remarks')} />
            </ShakingTextField>
          </Grid>
        </Grid>
      </FormSectionCard>
      <StaffDocumentsSection
        scope={scope}
        query={documents}
        files={values.files}
        fileErrors={fileErrors}
        busy={isSubmitting}
        onFileChange={changeFile}
        onFileReject={fileRejected}
      />
    </TransportFormDrawer>
  );
}
