import React, { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Box, Grid, Alert, Button, TextField } from '@mui/material';
import {
  useGetWorkExperienceQuery,
  useGetBasicInformationQuery,
  useGetFamilyInformationQuery,
  useGetAdditionalInformationQuery,
  useGetReportingManagerByEmployeeIdQuery,
} from 'src/redux/hr/employeeApi';

import { staffAddressInitialValues } from './personal-info-initial-values';
import { canEditStaffInformation } from './employee-form-fields/profile-card-actions';
import {
  payrollInitialValues,
  workExperienceInitialValues,
  familyInformationInitialValues,
  additionalDetailsInitialValues,
  personalInformationInitialValues,
  assignReportingManagerInitialValues,
} from './employee-form';
import {
  PayrollSkeleton,
  WorkExperienceSkeleton,
  ReportingManagerSkeleton,
  FamilyInformationSkeleton,
  AdditionalDetailsSkeleton,
  AcademicPermissionSkeleton,
  PersonalInformationSkeleton,
} from './employee-form-skeleton';

import type { FieldsType } from './employee-form-fields/types';

const initialValuesByTab = [
  personalInformationInitialValues,
  familyInformationInitialValues,
  additionalDetailsInitialValues,
  workExperienceInitialValues,
  payrollInitialValues,
  assignReportingManagerInitialValues,
];

const TabSkeleton = ({ activeTabIndex }: { activeTabIndex: number }) => {
  switch (activeTabIndex) {
    case 0:
      return <PersonalInformationSkeleton />;
    case 1:
      return <FamilyInformationSkeleton />;
    case 2:
      return <AdditionalDetailsSkeleton />;
    case 3:
      return <WorkExperienceSkeleton />;
    case 4:
      return <PayrollSkeleton />;
    case 5:
      return <ReportingManagerSkeleton />;
    case 6:
      return <AcademicPermissionSkeleton />;
    default:
      return null;
  }
};

export const ViewInformationScreen = ({
  isBackClick,
  activeTabIndex,
  allFields,
  saveProfileCard,
  formik,
  editData,
  isEdit,
  setIsEdit,
}: any) => {
  const initializedStepsRef = React.useRef<Record<number, boolean>>({});
  const editable = useSelector(canEditStaffInformation);
  const basicDetailsQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetBasicInformationQuery,
    params: { employeeId: editData?.id, editable },
    options: {
      skip: !(editData?.id && (activeTabIndex === 0 || activeTabIndex === 1)),
    },
  });

  const staffAddress =
    activeTabIndex === 1 && basicDetailsQuery.currentData && !basicDetailsQuery.isError
      ? staffAddressInitialValues(basicDetailsQuery.currentData)
      : undefined;

  const familyDetailsQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetFamilyInformationQuery,
    params: editData?.id,
    options: {
      skip: !(editData?.id && activeTabIndex === 1),
    },
  });
  const additionalDetailsQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetAdditionalInformationQuery,
    params: editData?.id,
    options: {
      skip: !(editData?.id && activeTabIndex === 2),
    },
  });
  const workExperienceQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetWorkExperienceQuery,
    params: editData?.id,
    options: {
      skip: !(editData?.id && activeTabIndex === 3),
    },
  });

  const reportingManagerDetailsQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetReportingManagerByEmployeeIdQuery,
    params: editData?.id,
    options: {
      skip: !(editData?.id && activeTabIndex === 5),
    },
  });

  const request = [
    basicDetailsQuery,
    familyDetailsQuery,
    additionalDetailsQuery,
    workExperienceQuery,
    null, // PayrollProfileWorkspace owns its permission-scoped reads.
    reportingManagerDetailsQuery,
  ][activeTabIndex];
  const { currentData, isError, isFetching, isLoading } = request ?? {};
  const initialized = initializedStepsRef.current[activeTabIndex];
  const waitingForRead = !initialized && (isLoading || isFetching);
  const needsRevision = activeTabIndex === 1 || activeTabIndex === 3;
  const missingRevision =
    needsRevision && !initialized && !waitingForRead && !currentData?.revision;

  useEffect(() => {
    if (
      initializedStepsRef.current[activeTabIndex] ||
      waitingForRead ||
      isError ||
      missingRevision ||
      currentData == null
    )
      return;
    // Establish the cancel baseline only once, before the first edit. Background
    // invalidations must not overwrite a draft while its owner is editing.
    initializedStepsRef.current[activeTabIndex] = true;
    formik.resetForm({ values: initialValuesByTab[activeTabIndex](currentData) });
  }, [activeTabIndex, currentData, isError, missingRevision, waitingForRead, formik]);

  const reloadTab = async () => {
    if (!request) return;
    formik.setSubmitting(true);
    try {
      const current = await request.refetch().unwrap();
      if (!current || (needsRevision && !current.revision)) {
        formik.setStatus('reloadFailed');
        return;
      }
      formik.resetForm({ values: initialValuesByTab[activeTabIndex](current) });
    } catch {
      formik.setStatus('reloadFailed');
    } finally {
      formik.setSubmitting(false);
    }
  };

  const conflict = formik.status === 'conflict' || formik.status === 'reloadFailed';
  if ((isError || missingRevision) && !conflict) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" onClick={() => request?.refetch()}>
            Retry
          </Button>
        }
      >
        Could not load staff details. Try again.
      </Alert>
    );
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={activeTabIndex}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
        transition={{ duration: 0.25 }}
        style={{ height: '100%' }}
      >
        <Box sx={{ height: '100%' }}>
          {conflict && (
            <Alert
              severity="warning"
              sx={{ mb: 2 }}
              action={
                <Button color="inherit" onClick={reloadTab} disabled={formik.isSubmitting}>
                  Discard draft and reload
                </Button>
              }
            >
              {formik.status === 'reloadFailed'
                ? 'Could not reload this section. Your draft is still here.'
                : 'This section changed since you opened it. Your draft is still here. Copy your changes before reloading.'}
            </Alert>
          )}
          {waitingForRead ? (
            <TabSkeleton activeTabIndex={activeTabIndex} />
          ) : (
            <Grid container spacing={2}>
              {' '}
              {allFields[activeTabIndex]?.map((field: FieldsType, index: number) => (
                <Grid
                  size={{
                    xs: [1, 2, 3].includes(activeTabIndex) ? 12 : 4,
                    md: [1, 2, 3].includes(activeTabIndex) ? 12 : 4,
                  }}
                  key={field.name}
                  {...field.gridProps}
                  mb="15px"
                >
                  {field.renderComp ? (
                    field.renderComp({
                      formik,
                      saveProfileCard,
                      staffAddress,
                      field,
                      editData,
                    })
                  ) : field.type === 'date' ? (
                    <ShakingTextField
                      error={
                        formik.touched[field.name as keyof typeof formik.values] &&
                        Boolean(formik.errors[field.name as keyof typeof formik.values])
                      }
                    >
                      <DatePicker
                        label={field.label}
                        name={field.name}
                        // @ts-ignore
                        value={formik.values[field.name as number] as any}
                        format="DD-MM-YYYY"
                        onChange={(newValue) => formik.setFieldValue(field.name, newValue)}
                        sx={{
                          ...((field?.sx as any) || {}),
                        }}
                        disabled={!isEdit}
                        slotProps={{
                          textField: {
                            placeholder: field.placeholder,
                            fullWidth: true,
                            size: 'small',
                            helperText:
                              formik.touched[field.name as keyof typeof formik.values] &&
                              formik.errors[field.name as keyof typeof formik.values]
                                ? String(formik.errors[field.name as keyof typeof formik.values])
                                : undefined,
                            error:
                              formik.touched[field.name as keyof typeof formik.values] &&
                              Boolean(formik.errors[field.name as keyof typeof formik.values]),
                          },
                        }}
                      />
                    </ShakingTextField>
                  ) : (
                    <ShakingTextField
                      error={
                        formik.touched[field.name as keyof typeof formik.values] &&
                        Boolean(formik.errors[field.name as keyof typeof formik.values])
                      }
                    >
                      <TextField
                        key={field.name}
                        type={field.type}
                        size="small"
                        label={field.label}
                        name={field.name}
                        disabled={!isEdit}
                        placeholder={field.placeholder}
                        value={formik.values[field.name as keyof typeof formik.values]}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={
                          formik.touched[field.name as keyof typeof formik.values] &&
                          Boolean(formik.errors[field.name as keyof typeof formik.values])
                        }
                        helperText={
                          formik.touched[field.name as keyof typeof formik.values] &&
                          formik.errors[field.name as keyof typeof formik.values]
                            ? String(formik.errors[field.name as keyof typeof formik.values])
                            : undefined
                        }
                        fullWidth
                        sx={{ ...(field?.sx || {}) }}
                        {...(field?.otherProps || {})}
                      />
                    </ShakingTextField>
                  )}
                </Grid>
              ))}{' '}
            </Grid>
          )}
        </Box>
      </motion.div>
    </AnimatePresence>
  );
};
