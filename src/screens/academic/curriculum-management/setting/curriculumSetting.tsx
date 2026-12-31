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

import SubjectCreation from './subjectCreation';
import ElectiveSubjectSetting from './electiveSubjectSetting';

const TABS = [
  {
    value: 'subjectSetting',
    label: 'Subject Creation',
    icon: <Iconify icon="carbon:document-subject" width={20} />,
    component: SubjectCreation,
  },
  {
    value: 'electiveSubjectSetting',
    label: 'Elective Group Creation',
    icon: <Iconify icon="mdi:format-list-group" width={20} />,
    component: ElectiveSubjectSetting,
  },
];
const CurriculumSetting = () => {
  // Initialize search params with default tab 'subjectSetting'
  const [searchParams, setSearchParams] = useSearchParam({ tab: 'subjectSetting' });
  const addSubjectDialog = useBoolean(false);
  // Controls visibility of add/edit elective subject dialog
  const addElectiveGroupDialog = useBoolean(false);
  const renderButton = useMemo(
    () => ({
      subjectSetting: (
        <Button
          sx={{ width: '160px' }}
          startIcon={<Add />}
          variant="contained"
          onClick={addSubjectDialog.onTrue}
          size="small"
        >
          Subject
        </Button>
      ),
      electiveSubjectSetting: (
        <Button
          sx={{ width: '160px' }}
          startIcon={<Add />}
          onClick={addElectiveGroupDialog.onTrue}
          variant="contained"
          size="small"
        >
          Elective Group
        </Button>
      ),
    }),
    [addSubjectDialog.onTrue, addElectiveGroupDialog.onTrue]
  );

  // Find and memoize the currently active tab component based on search params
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
        description="Set up global subjects and elective groups to manage curriculum consistently across different classes."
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
          {currentActiveComponent?.component && <currentActiveComponent.component />}{' '}
        </Scrollbar>
      </FormSlider>
    </Box>
  );
};
export default CurriculumSetting;
