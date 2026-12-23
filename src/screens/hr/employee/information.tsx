import { useSelector } from 'react-redux';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { Box, Card, Grid, Button } from '@mui/material';
import React, { useMemo, useState, useCallback } from 'react';
import { useCustomSearchParams } from 'src/hooks/use-search-param';

import { useProfileForms } from './use-profile-forms';
import { FamilyFields } from './employee-form-fields/FamilyFields';
import { ViewInformationScreen } from './employee-information-view';
import { PayrollFields } from './employee-form-fields/PayrollFields';
import EmployeeAccountEmailAction from './employee-account-email-action';
import { InformationFields } from './employee-form-fields/InformationFields';
import { WorkExperienceFields } from './employee-form-fields/WorkExperienceFields';
import { canEditStaffInformation } from './employee-form-fields/profile-card-actions';
import { AssignReportingManager } from './employee-form-fields/AssignReportingManager';
import { AdditionalDetailsFields } from './employee-form-fields/AdditionalDetailsFields';
import { AcademicPermissionFields } from './employee-form-fields/AcademicPermissionFields';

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

const EmployeeInformationForm = ({ editData }: { editData: { id?: string } | null }) => {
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

  const { formik, saveProfileCard } = useProfileForms(editData?.id, activeTabIndex);
  const canEdit = useSelector(canEditStaffInformation);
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
                  key={String(canEdit)}
                  onSubmit={
                    !canEdit || activeTabIndex < 2
                      ? (event) => event.preventDefault()
                      : formik.handleSubmit
                  }
                  aria-busy={formik.isSubmitting}
                  inert={formik.isSubmitting}
                >
                  <ViewInformationScreen
                    isBackClick={isBackClick}
                    activeTabIndex={activeTabIndex}
                    allFields={fields}
                    saveProfileCard={saveProfileCard}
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

export default function EmployeeInformation({ editData }: { editData: { id?: string } | null }) {
  return <EmployeeInformationForm key={editData?.id} editData={editData} />;
}
