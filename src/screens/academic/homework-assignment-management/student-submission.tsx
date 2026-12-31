'use client';

import type { Division, Standards } from 'src/types/school';
import type { TabComponentType } from 'src/screens/hr/leave-request';

import { Box } from '@mui/material';
import { useState, useEffect } from 'react';
import { useGetClassQuery } from 'src/redux/class/classApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { AssignmentSelectors } from 'src/screens/academic/components/AssignmentSelectors';
import { ClassDivisionSelectors } from 'src/screens/academic/components/ClassDivisionSelectors';

import { StudentSubmissions } from './assignmentCreation/studentSubmission/studentSubmission';

const StudentSubmission = (props: TabComponentType) => {
  // Dialog state for modal/popup control

  // Props destructuring for search parameters and setter
  const { searchParams, setSearchParams } = props;

  // State for selected class ID from search params
  const classes = searchParams?.classId ? searchParams?.classId : '';

  // State for selected division ID
  const [division, setDivision] = useState('');

  // State for available division options array
  const [divisionOptions, setDivisionOptions] = useState<Division[]>([]);

  // State for selected subject from search params
  const [subject, setSubject] = useState(searchParams?.subject ? searchParams?.subject : '');

  // State for selected assignment type from search params
  const [assignmentType, setAssignmentType] = useState(
    searchParams?.assignmentType ? searchParams?.assignmentType : ''
  );

  // State for selected assignment title from search params
  const [assignmentTitle, setAssignmentTitle] = useState(
    searchParams?.assigngmentTitle ? searchParams?.assigngmentTitle : ''
  );

  // Query hook for fetching class data
  const { data: classData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetClassQuery,
  });

  // Effect to handle division options and initial selection based on class data
  useEffect(() => {
    if (classData?.items?.length) {
      if (classes) {
        // If class is selected, set divisions for that class
        const selectedClass = classData.items.find((i: Standards) => i.id === classes);
        setDivisionOptions(selectedClass?.divisions || []);
        // Set first division if available
        if (selectedClass?.divisions?.length) {
          setDivision(selectedClass.divisions[0].id);
        }
      } else {
        // If no class selected, set first class and its divisions
        const firstClass = classData.items[0];
        setSearchParams?.({
          classId: firstClass.id,
        });
        setDivisionOptions(firstClass?.divisions || []);
        // Set first division if available
        if (firstClass?.divisions?.length) {
          setDivision(firstClass.divisions[0].id);
        }
      }
    }
  }, [classData?.items, classes, setSearchParams]);
  return (
    <Box>
      <CustomBreadcrumbs
        sx={{ mb: 1 }}
        heading="Student Submission"
        links={[
          { name: 'Academics' },
          { name: 'Homework & Assignment' },
          { name: 'Student Submission' },
        ]}
      />
      <Box display="flex" gap={1} flexWrap="wrap" alignItems="center" mb={3}>
        <ClassDivisionSelectors
          classes={classData?.items || []}
          divisions={divisionOptions}
          classId={classes}
          divisionId={division}
          onClass={(classId) => {
            const selectedClass = classData.items.find((item: Standards) => item.id === classId);
            setSearchParams?.({ classId });
            setDivisionOptions(selectedClass?.divisions || []);
          }}
          onDivision={setDivision}
          maxWidth={200}
        />
        <AssignmentSelectors
          division={division}
          subject={subject}
          assignmentType={assignmentType}
          assignmentTitle={assignmentTitle}
          setSubject={setSubject}
          setAssignmentType={setAssignmentType}
          setAssignmentTitle={setAssignmentTitle}
        />
      </Box>
      <StudentSubmissions
        selectedClass={classes}
        selectedDivision={division}
        selectedSubject={subject}
      />
    </Box>
  );
};

export default StudentSubmission;
