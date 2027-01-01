'use client';

import type { StandardLookupOption, StandardLookupDivision } from 'src/redux/class/classApi';

import { useState, useEffect } from 'react';
import { Box, Grid, Typography } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { useGetClassLookupQuery } from 'src/redux/class/classApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';

const StudentVsClass = () => {
  const [classes3, setClasses3] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');
  const [division, setDivision] = useState('');
  const [divisionOptions, setDivisionOptions] = useState<StandardLookupDivision[]>([]);
  const { data: classData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetClassLookupQuery,
    options: { refetchOnMountOrArgChange: 30 },
  });

  useEffect(() => {
    if (classData?.items?.length) {
      if (classes3) {
        const selectedClass = classData.items.find((i: StandardLookupOption) => i.id === classes3);
        setDivisionOptions(selectedClass?.divisions || []);
        // Set first division if available
        if (selectedClass?.divisions?.length) {
          setDivision(selectedClass.divisions[0].id);
        }
      } else {
        const firstClass = classData.items[0];
        setClasses3(firstClass?.id);
        setDivisionOptions(firstClass?.divisions || []);
        // Set first division if available
        if (firstClass?.divisions?.length) {
          setDivision(firstClass.divisions[0].id);
        }
      }
    }
  }, [classData, classes3]);

  return (
    <Grid size={{ xs: 12 }}>
      <Typography variant="h6" mb={2}>
        Student vs Class Average
      </Typography>
      <Box display="flex" gap={1}>
        <CustomSelect
          label="Class"
          options={classData?.items || []}
          labelKey="name"
          valueKey="id"
          onChange={(val) => {
            const selectedClass: StandardLookupOption = classData.items.find((i: StandardLookupOption) => i.id === val);
            setClasses3(val as string);
            setDivisionOptions(selectedClass?.divisions || []);
          }}
          value={classes3}
          formControlProps={{
            sx: { width: '100%', maxWidth: '150px' },
          }}
        />
        <CustomSelect
          label="Division"
          disabled={!classes3}
          labelKey="name"
          valueKey="id"
          options={divisionOptions}
          value={division}
          onChange={(val) => setDivision(val as string)}
          formControlProps={{
            sx: { width: '100%', maxWidth: '150px' },
          }}
        />
        <CustomSelect
          label="Select Student"
          options={[
            { value: 'student1', label: 'Student 1' },
            { value: 'student2', label: 'Student 2' },
            { value: 'student3', label: 'Student 3' },
          ]}
          disabled={!classes3 || !division}
          value={selectedStudent}
          isSearch
          onChange={(val) => setSelectedStudent(val as string)}
          formControlProps={{
            sx: { width: '100%', maxWidth: '150px' },
          }}
        />
      </Box>
    </Grid>
  );
};

export default StudentVsClass;
