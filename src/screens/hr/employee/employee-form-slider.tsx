import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { DatePicker } from '@mui/x-date-pickers';
import React, { useMemo, useEffect } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import { useGetBoardsQuery } from 'src/redux/board/boardApi';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Box, Grid, Alert, Slide, Button, TextField, Typography } from '@mui/material';
import {
  expandAccessibleHierarchy,
  compressExplicitAcademicSelection,
} from 'src/utils/academicHierarchyUtils';
import {
  useGetBankDetailsQuery,
  useGetAccessControlQuery,
  useGetWorkExperienceQuery,
  useGetBasicInformationQuery,
  useGetFamilyInformationQuery,
  useGetAdditionalInformationQuery,
  useGetReportingManagerByEmployeeIdQuery,
} from 'src/redux/hr/employeeApi';

import { allFields } from './employee-form-fields';
import { StepSkeleton } from './employee-form-skeleton';
import { personalInformationInitialValues } from './personal-info-initial-values';
import { steps, getEmployeeUserId, getSavedEmployeeId } from './employee-form-steps';
import {
  payrollInitialValues,
  workExperienceInitialValues,
  familyInformationInitialValues,
  additionalDetailsInitialValues,
  academicPermissionInitialValues,
  assignReportingManagerInitialValues,
} from './employee-form-initial-values';

export const FormSlider = ({
  step,
  formik,
  editData,
  resetCurrentStepRef,
  isSubmitted,
  onProfileReadyChange,
  onAcademicPermissionReadyChange,
}: any) => {
  const containerRef = React.useRef<HTMLElement>(null);
  const initialAccessControlUserId = getEmployeeUserId(formik.values, editData);
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  // Always keep a ref to the latest formik instance to avoid stale closures in effects
  const formikRef = React.useRef(formik);
  formikRef.current = formik;

  const initializedStepsRef = React.useRef<Record<number, boolean>>({});

  React.useEffect(() => {
    if (resetCurrentStepRef) {
      resetCurrentStepRef.current = () => {
        initializedStepsRef.current[step] = false;
      };
    }
  }, [step, resetCurrentStepRef]);
  useEffect(() => {
    initializedStepsRef.current = {};
  }, [editData?.id]);
  useEffect(() => {
    initializedStepsRef.current[7] = false;
  }, [currentYear?.id]);

  const basicQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetBasicInformationQuery,
    params: editData?.id,
    options: {
      skip: !(editData?.id && (step === 0 || (step === 7 && !initialAccessControlUserId))),
    },
  });
  const basicDetails = basicQuery.currentData;
  const accessControlUserId = initialAccessControlUserId || basicDetails?.userId || null;

  const familyQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetFamilyInformationQuery,
    params: editData?.id,
    options: {
      skip: !(editData?.id && step === 1),
    },
  });
  const additionalQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetAdditionalInformationQuery,
    params: editData?.id,
    options: {
      skip: !(editData?.id && step === 2),
    },
  });
  const experienceQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetWorkExperienceQuery,
    params: { id: editData?.id, page: 1, pageSize: 100 },
    options: {
      skip: !(editData?.id && step === 4),
    },
  });
  const { currentData: bankDetails, isLoading: bankDetailsLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetBankDetailsQuery,
    params: editData?.id,
    options: {
      skip: !(editData?.id && step === 5),
    },
  });

  const managerQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetReportingManagerByEmployeeIdQuery,
    params: editData?.id,
    options: { skip: !(editData?.id && step === 6) },
  });
  const familyDetails = familyQuery.currentData;
  const additionalDetails = additionalQuery.currentData;
  const workExperience = experienceQuery.currentData;
  const reportingManagerDetails = managerQuery.currentData;
  const profileRead = [
    basicQuery,
    familyQuery,
    additionalQuery,
    null,
    experienceQuery,
    null,
    managerQuery,
    initialAccessControlUserId ? null : basicQuery,
  ][step];
  const needsSnapshot = editData?.id && profileRead && !initializedStepsRef.current[step];
  const profileLoading = needsSnapshot && (profileRead.isLoading || profileRead.isFetching);
  const profileFailed =
    needsSnapshot &&
    !profileLoading &&
    (profileRead.isError ||
      !profileRead.currentData ||
      ((step === 1 || step === 4) && !profileRead.currentData.revision));
  const readyStep = profileLoading || profileFailed ? null : step;

  const readAccess = Boolean(accessControlUserId && currentYear?.id && step === 7);
  const accessQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetAccessControlQuery,
    params: {
      userId: accessControlUserId,
      academicYearId: currentYear?.id,
      employeeId: getSavedEmployeeId(formik.values, editData),
    },
    options: { skip: !readAccess },
  });
  const boardsQuery = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetBoardsQuery,
    options: { skip: step !== 7 },
  });
  const { currentData: activeAccessControl, isFetching: accessControlFetching } = accessQuery;
  const { currentData: activeBoardsData, isFetching: boardsFetching } = boardsQuery;
  const allBoardsForYear = useMemo(
    () => activeBoardsData?.items?.filter((b: any) => b.academicYearId === currentYear?.id),
    [activeBoardsData?.items, currentYear?.id]
  );
  const academicLoading =
    step === 7 &&
    (boardsQuery.isLoading ||
      boardsFetching ||
      (readAccess && (accessQuery.isLoading || accessControlFetching)));
  const isAcademicPermissionInitialLoading = academicLoading && !initializedStepsRef.current[7];
  // An empty selection clears existing assignments. Only an actual hierarchy
  // response, including an empty array, can establish that starting point.
  const boardsFailed = boardsQuery.isError || !Array.isArray(activeBoardsData?.items);
  const accessFailed =
    readAccess && (accessQuery.isError || !Array.isArray(activeAccessControl?.accessibleHierarchy));
  const academicReadFailed = step === 7 && !academicLoading && (boardsFailed || accessFailed);
  const isAcademicPermissionSubmitReady =
    readAccess &&
    !profileLoading &&
    !profileFailed &&
    !academicLoading &&
    !academicReadFailed &&
    Boolean(allBoardsForYear?.length);
  useEffect(() => {
    onAcademicPermissionReadyChange?.(isAcademicPermissionSubmitReady);
    return () => {
      if (step === 7) {
        onAcademicPermissionReadyChange?.(false);
      }
    };
  }, [isAcademicPermissionSubmitReady, onAcademicPermissionReadyChange, step]);
  useEffect(() => {
    if (initializedStepsRef.current[step]) return;
    if (!editData?.id || profileLoading || profileFailed) return;
    if (step === 7 && !isAcademicPermissionSubmitReady) return;

    if (basicDetails && step === 0) {
      const updatedFields = personalInformationInitialValues(basicDetails);
      formikRef.current.resetForm({
        values: {
          ...formikRef.current.values,
          ...updatedFields,
        },
      });
      initializedStepsRef.current[step] = true;
    } else if (familyDetails && step === 1) {
      const updatedFields = familyInformationInitialValues(familyDetails);
      formikRef.current.resetForm({
        values: {
          ...formikRef.current.values,
          ...updatedFields,
        },
      });
      initializedStepsRef.current[step] = true;
    } else if (additionalDetails && step === 2) {
      const updatedFields = additionalDetailsInitialValues(additionalDetails);
      formikRef.current.resetForm({
        values: {
          ...formikRef.current.values,
          ...updatedFields,
        },
      });
      initializedStepsRef.current[step] = true;
    } else if (workExperience && step === 4) {
      const updatedFields = workExperienceInitialValues(workExperience);
      formikRef.current.resetForm({
        values: {
          ...formikRef.current.values,
          ...updatedFields,
        },
      });
      initializedStepsRef.current[step] = true;
    } else if (bankDetails && step === 5) {
      const updatedFields = payrollInitialValues(bankDetails);
      formikRef.current.resetForm({
        values: {
          ...formikRef.current.values,
          ...updatedFields,
        },
      });
      initializedStepsRef.current[step] = true;
    } else if (reportingManagerDetails && step === 6) {
      const updatedFields = assignReportingManagerInitialValues(reportingManagerDetails);
      formikRef.current.resetForm({
        values: {
          ...formikRef.current.values,
          ...updatedFields,
        },
      });
      initializedStepsRef.current[step] = true;
    } else if (step === 7) {
      const data = expandAccessibleHierarchy(activeAccessControl, allBoardsForYear);
      const updatedFields = academicPermissionInitialValues(
        compressExplicitAcademicSelection(data, allBoardsForYear)
      );
      formikRef.current.resetForm({
        values: {
          ...formikRef.current.values,
          ...updatedFields,
          userId: accessControlUserId,
          academicPermission: data,
        },
      });
      initializedStepsRef.current[step] = true;
    }
  }, [
    editData?.id,
    profileLoading,
    profileFailed,
    isAcademicPermissionSubmitReady,
    basicDetails,
    familyDetails,
    additionalDetails,
    workExperience,
    bankDetails,
    reportingManagerDetails,
    activeAccessControl,
    accessControlUserId,
    allBoardsForYear,
    currentYear?.id,
    step,
  ]);
  useEffect(() => {
    onProfileReadyChange?.(readyStep);
    return () => onProfileReadyChange?.(null);
  }, [onProfileReadyChange, readyStep]);

  if (profileFailed || academicReadFailed) {
    const failedRead = profileFailed ? profileRead : boardsFailed ? boardsQuery : accessQuery;
    return (
      <Alert
        severity="error"
        action={
          <Button size="small" color="inherit" onClick={() => failedRead.refetch()}>
            Retry
          </Button>
        }
      >
        Could not load staff details. Try again.
      </Alert>
    );
  }

  return (
    <Box ref={containerRef} sx={{ overflowX: 'hidden', height: '100%' }}>
      {steps.map(
        (_, index) =>
          index === step && (
            <Slide
              in={index === step}
              container={containerRef.current}
              direction="left"
              key={index}
            >
              <Box display="flex" height="100%">
                <Scrollbar>
                  <Box
                    p={2}
                    display={step === 2 || step === 1 || step === 3 ? 'block' : 'flex'}
                    flexWrap="wrap"
                    gap={1}
                    width="100%"
                    height="100%"
                  >
                    {(step === 7 && basicQuery.isLoading) ||
                    profileLoading ||
                    bankDetailsLoading ||
                    isAcademicPermissionInitialLoading ? (
                      <StepSkeleton step={step} />
                    ) : (
                      <>
                        {step === 7 && !accessControlUserId && (
                          <Grid size={{ xs: 12 }}>
                            <Typography variant="body2" color="text.secondary">
                              Academic permissions can be assigned after this staff member is linked
                              to a user account.
                            </Typography>
                          </Grid>
                        )}
                        <Grid container spacing={0} sx={{ height: '100%', width: '100%' }}>
                          {allFields[step].map((field) => (
                            <Grid
                              size={{
                                xs: [1, 2, 3, 4].includes(step) ? 12 : 4,
                                md: [1, 2, 3, 4].includes(step) ? 12 : 4,
                              }}
                              key={step === 7 ? `${field.name}:${currentYear?.id}` : field.name}
                              {...field.gridProps}
                            >
                              {field.renderComp ? (
                                field.renderComp({
                                  formik,
                                  field,
                                  isMainForm: true,
                                  editData,
                                  allBoards: step === 7 ? allBoardsForYear : undefined,
                                  isLoading:
                                    step === 7 && (accessControlFetching || boardsFetching),
                                })
                              ) : field.type === 'date' ? (
                                <DatePicker
                                  label={field.label}
                                  name={field.name}
                                  value={formik.values[field.name] ?? null}
                                  format="DD-MM-YYYY"
                                  onChange={(newValue) =>
                                    formik.setFieldValue(field.name, newValue)
                                  }
                                  sx={{
                                    ...((field?.sx as any) || {}),
                                  }}
                                  slotProps={{
                                    textField: {
                                      placeholder: field.placeholder,
                                      fullWidth: true,
                                      size: 'small',
                                      helperText:
                                        formik.touched[field.name] && formik.errors[field.name],
                                      error:
                                        formik.touched[field.name] &&
                                        Boolean(formik.errors[field.name]),
                                    },
                                  }}
                                />
                              ) : (
                                <ShakingTextField
                                  error={
                                    formik.touched[field.name] && Boolean(formik.errors[field.name])
                                  }
                                >
                                  <TextField
                                    key={field.name}
                                    type={field.type}
                                    size="small"
                                    label={field.label}
                                    name={field.name}
                                    placeholder={field.placeholder}
                                    value={formik.values[field.name] ?? ''}
                                    onChange={formik.handleChange}
                                    onBlur={formik.handleBlur}
                                    error={
                                      formik.touched[field.name] &&
                                      Boolean(formik.errors[field.name])
                                    }
                                    helperText={
                                      formik.touched[field.name] && formik.errors[field.name]
                                    }
                                    fullWidth
                                    sx={{ ...(field?.sx || {}) }}
                                    {...((typeof field?.otherProps === 'function'
                                      ? field?.otherProps({ formik })
                                      : field?.otherProps) || {})}
                                  />
                                </ShakingTextField>
                              )}
                            </Grid>
                          ))}
                        </Grid>
                      </>
                    )}
                  </Box>
                </Scrollbar>
              </Box>
            </Slide>
          )
      )}
    </Box>
  );
};
