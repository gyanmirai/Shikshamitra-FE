import { useFormik } from 'formik';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { Box, Card, Grid, Button } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import React, { useMemo, useState, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useCustomSearchParams } from 'src/hooks/use-search-param';
import {
  useUpdateEmployeeMutation,
  useUpdateFamilyInformationMutation,
  useUpdateExperienceInformationMutation,
  useUpdateAdditionalInformationMutation,
  useUpdateReportingManagerByEmployeeIdMutation,
} from 'src/redux/hr/employeeApi';

import { infoValidations } from './employee-form-validation';
import { FamilyFields } from './employee-form-fields/FamilyFields';
import { ViewInformationScreen } from './employee-information-view';
import { PayrollFields } from './employee-form-fields/PayrollFields';
import { buildWorkExperiencePayload } from './work-experience-payload';
import EmployeeAccountEmailAction from './employee-account-email-action';
import { InformationFields } from './employee-form-fields/InformationFields';
import { WorkExperienceFields } from './employee-form-fields/WorkExperienceFields';
import { AssignReportingManager } from './employee-form-fields/AssignReportingManager';
import { AdditionalDetailsFields } from './employee-form-fields/AdditionalDetailsFields';
import { AcademicPermissionFields } from './employee-form-fields/AcademicPermissionFields';
import {
  buildFamilyInfoRequest,
  buildProfilePersonalInfoUpdatePayload,
} from './personal-info-update-payload';
import {
  payrollInitialValues,
  workExperienceInitialValues,
  familyInformationInitialValues,
  additionalDetailsInitialValues,
  personalInformationInitialValues,
  assignReportingManagerInitialValues,
} from './employee-form';

const fields = [
  InformationFields,
  FamilyFields,
  AdditionalDetailsFields,
  WorkExperienceFields,
  PayrollFields,
  AssignReportingManager,
  AcademicPermissionFields,
];

const TABS = [
  {
    value: 'personalInformation',
    label: 'Personal Information',
    icon: <Iconify icon="solar:user-id-outline" width={20} />,
  },
  {
    value: 'familyInformation',
    label: 'Family Information',
    icon: <Iconify icon="solar:users-group-rounded-outline" width={20} />,
  },
  {
    value: 'additionalFields',
    label: 'Additional Information',
    icon: <Iconify icon="solar:document-text-outline" width={20} />,
  },
  {
    value: 'workExperience',
    label: 'Work Experience',
    icon: <Iconify icon="solar:case-outline" width={20} />,
  },
  {
    value: 'payroll',
    label: 'Payroll',
    icon: <Iconify icon="solar:wallet-outline" width={20} />,
  },
  {
    value: 'assignReportingManager',
    label: 'Assign Reporting Manager',
    icon: <Iconify icon="solar:user-check-outline" width={20} />,
  },
];

const TabButton = React.memo(
  ({
    tab,
    isSelected,
    onTabChange,
  }: {
    tab: (typeof TABS)[0];
    isSelected: boolean;
    onTabChange: (value: string) => void;
  }) => (
    <Button
      onClick={() => onTabChange(tab.value)}
      variant="text"
      color="inherit"
      startIcon={tab.icon}
      sx={{
        position: 'relative',
        justifyContent: 'flex-start',
        px: 2,
        py: 1.5,
        textAlign: 'left',
        backgroundColor: (theme) => (isSelected ? theme.palette.action.hover : 'transparent'),
        color: isSelected ? 'inherit' : 'text.secondary',
        ...(isSelected
          ? {
              '&::before': {
                content: '""',
                position: 'absolute',
                left: '2px',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '4px',
                height: '80%',
                borderLeft: (theme) =>
                  isSelected ? `4px solid ${theme.palette.primary.main}` : 'none',
              },
            }
          : {}),
      }}
    >
      {tab.label}
    </Button>
  )
);

const EmployeeInformationForm = ({ editData }: { editData: any }) => {
  const { getAllParams, setParam } = useCustomSearchParams({ infoTab: 'personalInformation' });
  const searchParams = getAllParams();

  const activeTabIndex = useMemo(() => {
    const index = TABS.findIndex(
      (tab) => tab.value === (searchParams.infoTab || 'personalInformation')
    );
    return index === -1 ? 0 : index;
  }, [searchParams.infoTab]);
  const [isEdit, setIsEdit] = useState(false);

  const [isBackClick, setIsBackClick] = useState(false);

  const [updateEmployee] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateEmployeeMutation,
    isThrowError: true,
  });

  const [updateFamilyInfo] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateFamilyInformationMutation,
    isThrowError: true,
  });

  const [updateExperienceInfo] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateExperienceInformationMutation,
    isThrowError: true,
  });

  const [updateAdditionalInfo] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateAdditionalInformationMutation,
    isThrowError: true,
  });

  const [updateReportingManager] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateReportingManagerByEmployeeIdMutation,
    isThrowError: true,
  });

  const handleFamilyInformation = useCallback(
    async (values: any, formik: any, id?: any) => {
      const res = await updateFamilyInfo(
        buildFamilyInfoRequest(values, values.employeeId || id)
      ).unwrap();
      return res;
    },
    [updateFamilyInfo]
  );

  const handleUpdateEmployee = useCallback(
    async (values: any, formik: any, id: any) => {
      const body = buildProfilePersonalInfoUpdatePayload(values, {
        initialValues: { panNo: formik.initialValues.panNo, adharNo: formik.initialValues.adharNo },
      });

      const res = await updateEmployee({
        id,
        body,
      }).unwrap();

      return res;
    },
    [updateEmployee]
  );

  const handleTabChange = useCallback(
    (tabValue: string) => {
      const newIndex = TABS.findIndex((tab) => tab.value === tabValue);
      if (activeTabIndex > newIndex) {
        setIsBackClick(true);
      } else {
        setIsBackClick(false);
      }
      setIsEdit(false);
      setParam('infoTab', tabValue);
    },
    [activeTabIndex, setParam]
  );

  const handleWorkExperience = useCallback(
    async (values: any, formik: any, id?: any) => {
      const res = await updateExperienceInfo({
        employeeId: values.employeeId || id,
        body: values.experiences.map(buildWorkExperiencePayload),
      }).unwrap();
      return res;
    },
    [updateExperienceInfo]
  );

  const handleAdditionalDetails = useCallback(
    async (values: any, formik: any, id?: any) => {
      const res = await updateAdditionalInfo({
        employeeId: values.employeeId || id,
        body: {
          bplCardNo: values.bplCardNo,
          personWithDisability: values.personWithDisability === 'Yes',
          secondLanguage: values.secondLanguage,
          isLibraryMember: values.libraryMember,
          isTransportMember: values.transportMember,
        },
      }).unwrap();
      return res;
    },
    [updateAdditionalInfo]
  );

  const handleReportingManager = useCallback(
    async (values: any, formik: any, id: any) => {
      const employeeId = values.employeeId || id;
      if (!employeeId) {
        throw new Error('Staff must be saved before reporting manager can be updated.');
      }

      const res = await updateReportingManager({
        id: employeeId,
        body: {
          reportingManagerId: values?.reportingManager,
          reportingManagerKind: values?.reportingManagerKind ?? 'Employee',
        },
      }).unwrap();
      return res;
    },
    [updateReportingManager]
  );

  const onSubmit = async (values: any) => {
    try {
      if (activeTabIndex === 0) {
        await handleUpdateEmployee(values, formik, editData?.id);
        shikshaMitraToast.success({ message: 'Staff details updated successfully' });
      } else if (activeTabIndex === 1) {
        await handleFamilyInformation(values, formik, editData?.id);
        shikshaMitraToast.success({ message: 'Family Details updated successfully' });
      } else if (activeTabIndex === 2) {
        await handleAdditionalDetails(formik.values, formik, editData?.id);
        shikshaMitraToast.success({ message: 'Additional Details updated successfully' });
      } else if (activeTabIndex === 3) {
        await handleWorkExperience(formik.values, formik, editData?.id);
        shikshaMitraToast.success({ message: 'Work Experience  updated successfully' });
      } else if (activeTabIndex === 4) {
        // Payroll drawers save independently.
      } else if (activeTabIndex === 5) {
        await handleReportingManager(formik.values, formik, editData?.id);
        shikshaMitraToast.success({ message: 'Assign Reporting Manager updated successfully' });
      }
    } catch (error) {
      shikshaMitraToast.error({
        message:
          (error as any)?.data?.message || (error as any)?.error || 'Failed to save staff details',
      });
      return false;
    }
    return true;
  };

  const formik = useFormik({
    initialValues: {
      ...personalInformationInitialValues(),
      ...familyInformationInitialValues(),
      ...additionalDetailsInitialValues(),
      ...workExperienceInitialValues(),
      ...payrollInitialValues(),
      ...assignReportingManagerInitialValues(),
    },
    validationSchema: infoValidations[activeTabIndex],

    onSubmit,
  });
  return (
    <Grid
      container
      spacing={1}
      sx={{
        mt: 0,
        flexGrow: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: '0',
      }}
    >
      <Grid size={{ xs: 12, md: 4, lg: 2.3 }} sx={{ height: '100%' }}>
        <Card sx={{ height: '100%', p: 1 }}>
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
            }}
          >
            {TABS.map((tab) => (
              <TabButton
                key={tab.value}
                tab={tab}
                isSelected={searchParams.infoTab === tab.value}
                onTabChange={handleTabChange}
              />
            ))}
          </Box>
        </Card>
      </Grid>

      <Grid size={{ xs: 12, md: 8, lg: 9.7 }} sx={{ height: '100%' }}>
        <Box
          sx={{
            gap: 1,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            minHeight: '0',
          }}
        >
          <Card sx={{ p: 1, flexGrow: 1, height: '100%', overflow: 'hidden' }}>
            <Scrollbar sx={{ height: '100%' }}>
              <Box sx={{ p: 2 }}>
                {activeTabIndex === 0 && !isEdit && editData?.id && (
                  <EmployeeAccountEmailAction employeeId={editData.id} />
                )}
                <form
                  onSubmit={activeTabIndex < 2 ? (event) => event.preventDefault() : formik.handleSubmit}
                  aria-busy={formik.isSubmitting}
                  inert={formik.isSubmitting}
                >
                  <ViewInformationScreen
                    isBackClick={isBackClick}
                    activeTabIndex={activeTabIndex}
                    allFields={fields}
                    saveProfileCard={onSubmit}
                    formik={formik}
                    editData={editData}
                    isEdit={isEdit}
                    setIsEdit={setIsEdit}
                  />
                </form>
              </Box>
            </Scrollbar>
          </Card>
        </Box>
      </Grid>
    </Grid>
  );
};

export default function EmployeeInformation({ editData }: { editData: any }) {
  return <EmployeeInformationForm key={editData?.id} editData={editData} />;
}
