'use client';

import { Add } from '@mui/icons-material';
import { useMemo, useState } from 'react';
import { Box, Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { Scrollbar } from 'src/components/scrollbar';
import { FormSlider } from 'src/components/form-slider';
import { useSearchParam } from 'src/hooks/use-search-param';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { AcademicSettingTabs } from 'src/screens/academic/components/AcademicSettingTabs';

import GradeScaling from './settings/gradeScaleManagement/gradeScaling';
import ExamTypeSettings from './settings/examAssessmentTypeSetting.tsx/examTypeSetting/examTypeSetting';

import type { TabComponentType } from '../hr/leave-request';

const TABS = [
  {
    value: 'gradeScaling',
    label: 'Grade Scaling',
    icon: <Iconify icon="carbon:document-subject" width={20} />,
    description: 'Configure grade scaling for assessments.',
    component: GradeScaling,
  },
  {
    value: 'examType',
    label: 'Exam Type',
    icon: <Iconify icon="carbon:document-subject" width={20} />,
    description: 'Configure exam types.',
    component: ExamTypeSettings,
  },
];

const Setting = (props: TabComponentType) => {
  const [searchParams, setSearchParams] = useSearchParam({ tab: 'gradeScaling' });

  // Dialog state for each tab
  const addGradeScalingDialog = useBoolean(false);
  const addExamTypeDialog = useBoolean(false);

  // Render corresponding add button based on selected tab
  const renderButton = useMemo(
    () => ({
      gradeScaling: (
        <Button
          sx={{ width: '160px' }}
          startIcon={<Add />}
          variant="contained"
          size="small"
          onClick={addGradeScalingDialog.onTrue}
        >
          Grade Scale
        </Button>
      ),
      examType: (
        <Button
          sx={{ width: '160px' }}
          startIcon={<Add />}
          variant="contained"
          size="small"
          onClick={addExamTypeDialog.onTrue}
        >
          Exam Type
        </Button>
      ),
    }),
    [addGradeScalingDialog.onTrue, addExamTypeDialog.onTrue]
  );

  const currentActiveComponent = useMemo(
    () => TABS.find((tab) => tab.value === searchParams?.tab),
    [searchParams.tab]
  );

  const currentIndex = useMemo(
    () => TABS.findIndex((tab) => tab.value === searchParams?.tab),
    [searchParams.tab]
  );
  const [isBackClick, setIsBackClick] = useState(false);

  return (
    <Box>
      <CustomBreadcrumbs
        sx={{ mb: 1 }}
        heading="Settings"
        description={currentActiveComponent?.description}
        links={[{ name: 'Academics', href: '/academic/dashboard' }, { name: 'Settings' }]}
        action={renderButton[searchParams?.tab as keyof typeof renderButton]}
      />

      <AcademicSettingTabs
        tabs={TABS}
        value={searchParams.tab}
        currentIndex={currentIndex}
        onSelect={(value, back) => {
          setIsBackClick(back);
          setSearchParams({ tab: value });
        }}
      />
      <FormSlider
        steps={TABS}
        isBackClick={isBackClick}
        step={currentIndex}
        containerProps={{
          sx: {
            p: 0,
          },
        }}
      >
        <Scrollbar sx={{ p: 1 }}>
          {currentActiveComponent?.component && <currentActiveComponent.component />}
        </Scrollbar>
      </FormSlider>
    </Box>
  );
};

export default Setting;
