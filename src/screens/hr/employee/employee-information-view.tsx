import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Box, Grid, Alert, Button, TextField } from '@mui/material';
import {
  useGetBankDetailsQuery,
  useGetWorkExperienceQuery,
  useGetBasicInformationQuery,
  useGetFamilyInformationQuery,
  useGetAdditionalInformationQuery,
  useGetReportingManagerByEmployeeIdQuery,
} from 'src/redux/hr/employeeApi';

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
  const basicDetailsQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetBasicInformationQuery,
    params: editData?.id,
    options: {
      skip: !(editData?.id && activeTabIndex === 0),
    },
  });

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
  const bankDetailsQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetBankDetailsQuery,
    params: editData?.id,
    options: {
      skip: !(editData?.id && activeTabIndex === 4),
    },
  });

  const reportingManagerDetailsQuery =
    useQueryAndMutation({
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
    bankDetailsQuery,
    reportingManagerDetailsQuery,
  ][activeTabIndex];
  const { currentData, isError, isFetching, isLoading } = request;
  const waitingForRead = isLoading || (isFetching && !initializedStepsRef.current[activeTabIndex]);

  useEffect(() => {
    if (initializedStepsRef.current[activeTabIndex] || waitingForRead || isError || currentData == null) return;
    const values = [
      personalInformationInitialValues,
      familyInformationInitialValues,
      additionalDetailsInitialValues,
      workExperienceInitialValues,
      payrollInitialValues,
      assignReportingManagerInitialValues,
    ][activeTabIndex](currentData);

    // Establish the cancel baseline only once, before the first edit. Background
    // invalidations must not overwrite a draft while its owner is editing.
    initializedStepsRef.current[activeTabIndex] = true;
    formik.resetForm({ values: { ...formik.initialValues, ...values } });
  }, [activeTabIndex, currentData, isError, waitingForRead, formik]);

  if (isError) {
    return (
      <Alert severity="error" action={<Button color="inherit" onClick={() => request.refetch()}>Retry</Button>}>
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
