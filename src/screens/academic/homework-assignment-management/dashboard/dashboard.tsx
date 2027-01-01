'use client';

import type { Medium } from 'src/types/school';
import type { RootState } from 'src/redux/store';
import type { TabComponentType } from 'src/screens/hr/leave-request';

import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Box, Grid, Card } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import DashBoardQuickAction from 'src/components/dashboard-quick-action';
import { useGetSubjectAssignmentsQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/subject-assignment-api';

import DashboardCards from './component/dashboardCards';
import { learningTaskSubjects } from '../learningTaskSubjects';
import HomeworkAssignmentCards from './component/homeworkAssignmentCards';

const Dashboard = (props: TabComponentType) => {
  const { searchParams, setSearchParams } = props;
  const medium = useSelector((state: RootState) => state.globalState.currentMedium as Partial<Medium>);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedDivisionId, setSelectedDivisionId] = useState('');
  const [selectedSubjectValue, setSelectedSubjectValue] = useState('');
  const classOptions = useMemo(
    () => medium?.educationMediumStages?.flatMap((stage) => stage.standards || []) ?? [],
    [medium?.educationMediumStages]
  );
  const selectedClass =
    classOptions.find((item) => item.id === (searchParams?.classId || selectedClassId)) ?? classOptions[0];
  const classes = selectedClass?.id ?? '';
  const divisionOptions = selectedClass?.divisions ?? [];
  const division =
    divisionOptions.find((item) => item.id === selectedDivisionId)?.id ?? divisionOptions[0]?.id ?? '';
  const subjectAssignments = useGetSubjectAssignmentsQuery(
    { standardId: classes, divisionId: division },
    { skip: !classes || !division }
  );
  const subjectOptions = useMemo(
    () => learningTaskSubjects(subjectAssignments.currentData?.data?.items),
    [subjectAssignments.currentData]
  );
  const subjectValue = subjectOptions.find((item) => item.value === selectedSubjectValue)?.value ?? '';
  const subject = subjectValue.split('::')[1] ?? '';

  return (
    <Box>
      <CustomBreadcrumbs
        sx={{ mb: 1 }}
        heading="Dashboard"
        links={[{ name: 'Academics' }, { name: 'Homework & Assignment' }, { name: 'Dashboard' }]}
        action={
          <DashBoardQuickAction
            actions={[
              {
                icon: 'mdi:plus',
                label: 'Homework/Assignment',
                href: '/academic/homework-assignment-management/homeworkCreation',
                color: 'primary',
              },
              {
                icon: 'mdi:assignment',
                label: 'Submission',
                href: '/academic/homework-assignment-management/studentSubmissions',
                color: 'warning',
              },
              {
                icon: 'mdi:arrow-right',
                label: 'Assign Grade',
                href: '/academic/homework-assignment-management/gradingAndFeedback',
                color: 'secondary',
              },
            ]}
          />
        }
      />
      <Card sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <CustomSelect
            label="Class"
            options={classOptions}
            labelKey="name"
            valueKey="id"
            onChange={(val) => {
              const classId = val as string;
              setSelectedClassId(classId);
              setSelectedDivisionId('');
              setSelectedSubjectValue('');
              setSearchParams?.({ classId });
            }}
            value={classes}
            formControlProps={{
              sx: { width: '100%', maxWidth: '150px' },
            }}
          />
          <CustomSelect
            label="Division"
            disabled={!classes}
            labelKey="name"
            valueKey="id"
            options={divisionOptions}
            value={division}
            onChange={(val) => {
              setSelectedDivisionId(val as string);
              setSelectedSubjectValue('');
            }}
            formControlProps={{
              sx: { width: '100%', maxWidth: '150px' },
            }}
          />
          <CustomSelect
            label="Subject"
            disabled={!division}
            options={subjectOptions}
            value={subjectValue}
            isLoading={subjectAssignments.isFetching}
            onChange={(val) => setSelectedSubjectValue(val as string)}
            formControlProps={{
              sx: { width: '100%', maxWidth: '150px' },
            }}
          />
        </Box>
      </Card>
      <Grid container spacing={1} mt={1}>
        <DashboardCards />
        <HomeworkAssignmentCards standardId={classes} divisionId={division} subjectId={subject} />
      </Grid>
      {/* <Typography variant="h6" gutterBottom color="text.primary" sx={{ mt: 2 }}>
        Welcome, [John Doe]
      </Typography>
      <HomeworkPendingCards />
      <Card sx={{ mt: 2 }}>
        <CardContent>
          <Typography variant="h6">Assignments & Homeworks</Typography>
          <CalendarView />
        </CardContent>
      </Card> */}
    </Box>
  );
};

export default Dashboard;

// interface DashboardCardProps {
//   title: string;
//   icon: string;
//   value?: number | string;
//   labels?: { name: string; color: LabelColor }[];
//   color: string;
//   href?: string;
//   searchParams?: Record<string, string>;
// }

// const HomeworkDashboardCard = ({
//   title,
//   icon,
//   value,
//   labels = [],
//   href = '',
//   color,
//   searchParams = {},
// }: DashboardCardProps) => {
//   const url = new URL(href, window.location.origin);
//   Object.entries(searchParams).forEach(([key, val]) => {
//     if (val) {
//       url.searchParams.set(key, val);
//     }
//   });

//   return (
//     <Box component={Link} href={url.toString()} sx={{ textDecoration: 'none' }}>
//       <Card
//         sx={{
//           height: '100%',
//           transition: 'all 0.3s ease',
//           '&:hover': {
//             boxShadow: 'var(--shadows-8)',
//             scale: 1.03,
//           },
//         }}
//       >
//         <CardContent
//           sx={{
//             display: 'flex',
//             justifyContent: 'space-between',
//             alignItems: 'center',
//             height: '100%',
//           }}
//         >
//           <Box display="flex" flexDirection="column" justifyContent="space-between" height="100%">
//             <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 2 }}>
//               <Box sx={{ typography: 'subtitle1' }}>{title}</Box>
//               {/* <Typography variant="h6">Total Employees</Typography> */}
//             </Box>
//             {typeof value === 'number' && (
//               <Box sx={{ mt: 1.5, mb: 1, typography: 'h3' }}>{fNumber(value)}</Box>
//             )}
//             {typeof value === 'string' && (
//               <Box sx={{ mt: 1.5, mb: 1, typography: 'h3' }}>{value}</Box>
//             )}
//             {/* <Typography variant="h4">{stats.totalEmployees}</Typography> */}
//             <Box
//               sx={{
//                 mt: 1.5,
//                 mb: 1,
//                 typography: 'subtitle2',
//                 display: 'flex',
//                 gap: 1,
//                 flexWrap: 'wrap',
//               }}
//             >
//               {labels.map((label, index) => (
//                 <Label color={label.color || 'success'}>{label.name}</Label>
//               ))}
//             </Box>
//           </Box>
//           <Iconify icon={icon} sx={{ width: 50, height: 50, color }} />
//           {/* <Typography variant="body2"></Typography> */}
//         </CardContent>
//       </Card>
//     </Box>
//   );
// };
