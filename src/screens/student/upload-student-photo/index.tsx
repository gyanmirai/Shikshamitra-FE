'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { formatStudentName } from 'src/utils/format-student-name';
import { Iconify } from 'src/components/iconify';
import React, { useState, useEffect } from 'react';
import { useBoolean } from 'src/hooks/use-boolean';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useGetClassLookupQuery } from 'src/redux/class/classApi';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { useGetStudentsByDivisionQuery } from 'src/redux/student';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import {
  Box,
  Grid,
  Select,
  Divider,
  MenuItem,
  InputLabel,
  IconButton,
  FormControl,
} from '@mui/material';

import { StudentRecordPhotoDialog } from '../records/student-record-photo-dialog';

const UploadStudentPhotoScreen = () => {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canWrite =
    hasGrantedPermission(permissions, 'Students.Records.Changes.View') &&
    hasGrantedPermission(permissions, 'Students.Records.Changes.Add');
  const {
    currentData: cachedClasses,
    error: classLookupError,
    isLoading,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetClassLookupQuery,
  });
  const classes = classLookupError ? undefined : cachedClasses;
  const dialog = useBoolean();
  const closeDialog = dialog.onFalse;
  const [classValue, setClassValue] = React.useState('');
  const [division, setDivision] = React.useState('');
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [tableParams, setTableParams] = useState({ page: 1, rowsPerPage: 10, searchTerm: '' });
  const selectedClass = classes?.items?.find((item: any) => item.id === classValue);
  const divisions = selectedClass?.divisions || [];
  const selectedDivision = divisions.some((item: any) => item.id === division) ? division : '';
  const {
    currentData: cachedStudents,
    error: studentsError,
    isFetching: studentsLoading,
    isError,
  } = useGetStudentsByDivisionQuery(
    {
      divisionId: selectedDivision,
      skipCount: (tableParams.page - 1) * tableParams.rowsPerPage,
      maxResultCount: tableParams.rowsPerPage,
      searchTerm: tableParams.searchTerm,
    },
    { skip: !selectedDivision }
  );
  const students = studentsError ? undefined : cachedStudents;

  const tableData =
    students?.items?.map((student: any) => ({
      ...student,
      id: student.studentId,
      fullName:
        student.studentName ||
        formatStudentName(student.firstName, student.middleName, student.lastName),
      upload: student.photoUrl ? 'Uploaded' : 'No photo on file',
    })) || [];
  const currentSelectedStudent =
    selectedDivision && selectedStudent
      ? tableData.find((student: any) => student.studentId === selectedStudent.studentId)
      : undefined;
  useEffect(() => {
    if (selectedStudent && (!canWrite || !currentSelectedStudent)) {
      closeDialog();
      setSelectedStudent(null);
    }
  }, [canWrite, currentSelectedStudent, closeDialog, selectedStudent]);

  const handleClassChange = (event: any) => {
    setClassValue(event.target.value);
    setDivision('');
  };

  const handleDivisionChange = (event: any) => {
    setDivision(event.target.value);
    setTableParams({ page: 1, rowsPerPage: 10, searchTerm: '' });
  };

  return (
    <Box>
      <CustomBreadcrumbs
        heading="Upload Student Photo"
        links={[{ name: 'Student' }, { name: 'Student Record' }, { name: 'Upload Student Photo' }]}
      />
      <Divider sx={{ mb: 2 }} />
      <Grid container spacing={2}>
        <Grid size={4}>
          <FormControl fullWidth>
            <InputLabel id="class-select-label" size="small">
              Class
            </InputLabel>
            <Select
              labelId="class-select-label"
              id="class-select"
              value={selectedClass ? classValue : ''}
              label="Class"
              onChange={handleClassChange}
              size="small"
            >
              {isLoading ? (
                <MenuItem disabled>Loading...</MenuItem>
              ) : classes?.items.length > 0 ? (
                classes.items.map((classItem: any) => (
                  <MenuItem key={classItem.id} value={classItem.id}>
                    {classItem.name}
                  </MenuItem>
                ))
              ) : (
                <MenuItem disabled>No class available</MenuItem>
              )}
            </Select>
          </FormControl>
        </Grid>
        <Grid size={4}>
          <FormControl fullWidth>
            <InputLabel id="division-select-label" size="small">
              Division
            </InputLabel>
            <Select
              labelId="division-select-label"
              id="division-select"
              value={selectedDivision}
              label="Division"
              onChange={handleDivisionChange}
              size="small"
              disabled={!selectedClass}
              sx={{ cursor: !selectedClass ? 'no-drop !important' : 'default' }}
            >
              {divisions && divisions.length > 0 ? (
                divisions.map((divisionItem: any) => (
                  <MenuItem key={divisionItem.id} value={divisionItem.id}>
                    {divisionItem.name}
                  </MenuItem>
                ))
              ) : (
                <MenuItem disabled>No division available</MenuItem>
              )}
            </Select>
          </FormControl>
        </Grid>
      </Grid>

      {selectedDivision && (
        <>
          {isError && (
            <StudentFeedback
              notificationKey="STU-0674"
              presentation="toast"
              severity="error"
              sx={{ my: 2 }}
            >
              Unable to load students for the selected division.
            </StudentFeedback>
          )}
          <CustomizableTable
            tableId="upload-student-photo"
            columns={[
              { id: 'fullName', label: 'Full Name' },
              { id: 'upload', label: 'Photo Status' },
              {
                id: 'action',
                label: 'Upload Photo',
                isFilter: false,
                render(value, row) {
                  return (
                    <IconButton
                      disabled={!canWrite}
                      aria-label={`Upload photo for ${row.fullName}`}
                      onClick={() => {
                        setSelectedStudent(row);
                        dialog.onTrue();
                      }}
                    >
                      <Iconify icon="heroicons-outline:upload" />
                    </IconButton>
                  );
                },
              },
            ]}
            data={tableData}
            isLoading={studentsLoading}
            serverSidePagination
            serverSideSearch
            totalCount={students?.totalCount || 0}
            onServerPagination={(page, rowsPerPage) =>
              setTableParams((prev) => ({ ...prev, page, rowsPerPage }))
            }
            onServerSearch={(searchTerm) =>
              setTableParams((prev) => ({ ...prev, page: 1, searchTerm }))
            }
            noDataText={<>No students found for the selected division.</>}
          />
        </>
      )}

      {dialog.value && canWrite && currentSelectedStudent && (
        <StudentRecordPhotoDialog
          key={currentSelectedStudent.studentId}
          studentId={currentSelectedStudent.studentId}
          title={currentSelectedStudent.photoUrl ? 'Replace Photo' : 'Upload Photo'}
          onClose={() => {
            dialog.onFalse();
            setSelectedStudent(null);
          }}
        />
      )}
    </Box>
  );
};

export default UploadStudentPhotoScreen;
