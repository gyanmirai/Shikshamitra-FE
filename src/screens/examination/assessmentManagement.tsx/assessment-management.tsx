'use client';

import type { RootState } from 'src/redux/store';
import type { Division, Standards } from 'src/types/school';
import type { TabComponentType } from 'src/screens/hr/leave-request';

import { Add } from '@mui/icons-material';
import { useBoolean } from 'src/hooks/use-boolean';
import { useSelector, useDispatch } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import CustomSelect from 'src/components/custom-select';
import { Box, Card, Alert, Button } from '@mui/material';
import { useGetClassQuery } from 'src/redux/class/classApi';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import React, { useState, useEffect, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import assessmnentData from 'src/json/academic/examination/assessmentData.json';

import AddNewAssessment from './assessmentForm';
import StudentSubmissions from './studentSubmission';
import AssessmentManagementTable from './assessmentManagementTable';
import { useExaminationDiscardGuard } from '../use-examination-discard-guard';

import type { IAssessment } from './type';

const AssessmentManagement = (props: TabComponentType) => {
  // Store assessment data array
  const [assessmentData, setAssessmentData] = useState<IAssessment[]>(assessmnentData);
  // Search parameters from props
  const { searchParams, setSearchParams } = props;
  // Currently selected assessment for editing/viewing
  const [selectedAssessment, setSelectedAssessment] = useState<IAssessment | null>(null);
  // Flag to determine if in edit mode
  const [isEdit, setIsEdit] = useState(false);

  // Selected class ID from search params
  const classes = searchParams?.classId ? searchParams?.classId : '';

  const [open, setOpen] = useState(false);

  // Dialog state for submission view
  const submissionDialog = useBoolean();
  // Dialog state for publish confirmation
  const confirmPublishDialog = useBoolean();

  // Selected division ID
  const [division, setDivision] = useState('');
  // Available division options for selected class
  const [divisionOptions, setDivisionOptions] = useState<Division[]>([]);
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const dispatch = useDispatch();
  // Query hook for fetching class data
  const { data: classData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetClassQuery,
  });
  const deleteDialog = useBoolean();

  // Temporary storage for pending status changes
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    id: string;
    value: boolean;
  } | null>(null);

  useEffect(() => {
    if (classData?.items?.length) {
      if (classes) {
        const selectedClass = classData.items.find((i: Standards) => i.id === classes);
        setDivisionOptions(selectedClass?.divisions || []);
        // Set first division if available
        if (selectedClass?.divisions?.length) {
          setDivision(selectedClass.divisions[0].id);
        }
      } else {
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

  // Function to handle closing of dialog/modal
  // Resets form state, edit mode, selected assessment and closes all dialogs
  const handleCloseDialog = () => {
    setOpen(false); // Close the dialog/modal
    setIsEdit(false); // Disable edit mode
    setSelectedAssessment(null); // Clear selected assessment
    confirmPublishDialog.onFalse(); // Close publish confirmation dialog
    submissionDialog.onFalse(); // Close submission dialog
    deleteDialog.onFalse(); // Close delete confirmation dialog
  };

  const closeForm = () => {
    setOpen(false);
    setSelectedAssessment(null);
    dispatch(setIsChanges(false));
  };
  const formClose = useExaminationDiscardGuard(
    open && isChanges,
    'Your unsaved changes to this assessment will be lost.'
  );
  const handleClose = (_event?: unknown, submitted?: boolean) => {
    if (submitted) closeForm();
    else formClose.requestNavigation(closeForm);
  };

  /**
   * Handles form submission for assessment data
   * @param values - Assessment form values to be submitted
   */
  const handleSubmit = (values: IAssessment) => {
    if (isEdit) {
      // Update existing assessment if in edit mode
      setAssessmentData((prevSubject) =>
        assessmentData.map((assessment) => (assessment.id === values.id ? values : assessment))
      );
    } else {
      // Add new assessment if not in edit mode
      setAssessmentData([...assessmentData, values]);
    }
    handleCloseDialog();
  };

  /**
   * Confirms and applies a pending status change for an assessment
   * Updates the assessment data by setting the publish status to the new value
   * Closes the confirmation dialog and resets the pending change
   */
  const confirmStatusChange = () => {
    if (pendingStatusChange) {
      const { id, value } = pendingStatusChange;
      setAssessmentData((prevSubject) =>
        prevSubject.map((assessment) =>
          assessment.id === id ? { ...assessment, publish: value } : assessment
        )
      );
    }
    confirmPublishDialog.onFalse();
    setPendingStatusChange(null);
  };

  /**
   * Deletes an assessment from the assessment data by filtering out the item with matching id
   * @param id - The unique identifier of the assessment to delete
   */
  const handleDelete = (id: string | undefined) => {
    setAssessmentData((prevData) => prevData.filter((item) => item.id !== id));
    handleCloseDialog();
  };

  const links = open
    ? [
        { name: 'Academics', href: '/academic/dashboard' },
        { name: 'Examination' },
        { name: 'Assessment' },
        { name: 'Assessment Form' },
      ]
    : [
        { name: 'Academics', href: '/academic/dashboard' },
        { name: 'Examination' },
        { name: 'Assessment' },
      ];

  const actions = useCallback(
    (row: IAssessment) => [
      ...(['Pending', 'Under Review'].includes(row.status)
        ? [
            {
              id: 'marks',
              label: 'Enter marks',
              icon: 'solar:pen-bold',
              onClick: submissionDialog.onTrue,
            },
          ]
        : []),
    ],
    [submissionDialog]
  );

  return (
    <Box height="100%" display="flex" flexDirection="column" gap={1}>
      <CustomBreadcrumbs
        sx={{ mb: 1 }}
        heading={open ? (isEdit ? 'Edit Assessment' : 'Add Assessment') : 'Assessment Management'}
        description={open ? 'Configure the assessment and its submission requirements.' : 'Review assessments and their student submissions.'}
        links={links}
        isBack={open}
        onBack={() => handleClose()}
        action={!open && (
          <Button size="small" startIcon={<Add />} variant="contained" onClick={() => setOpen(true)}>
            Add assessment
          </Button>
        )}
      />
      <Alert severity="info">This preview uses sample assessments. Changes apply only until you leave the page.</Alert>
      {open ? (
        <Card sx={{ height: '100%', boxShadow: 'var(--shadows-4)' }}>
          <AddNewAssessment
            onClose={handleClose}
            data={selectedAssessment}
            onSubmit={handleSubmit}
            isEdit={isEdit}
          />
        </Card>
      ) : (
        <>
          <Box
            display="flex"
            gap={1}
            flexWrap="wrap"
            alignItems="center"
            justifyContent="space-between"
            mb={3}
          >
            <Box display="flex" gap={1} flexWrap="wrap" sx={{ width: { xs: 1, sm: 'auto' } }}>
              <CustomSelect
                label="Class"
                options={classData?.items || []}
                labelKey="name"
                valueKey="id"
                onChange={(val) => {
                  const selectedClass: Standards = classData.items.find(
                    (i: Standards) => i.id === val
                  );
                  setSearchParams?.({
                    classId: val as string,
                  });
                  setDivisionOptions(selectedClass?.divisions || []);
                }}
                value={classes}
                formControlProps={{
                  sx: { width: '100%', minWidth: '180px' },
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
                  setDivision(val as string);
                }}
                formControlProps={{
                  sx: { width: '100%', minWidth: '180px' },
                }}
              />
            </Box>
          </Box>
          <AssessmentManagementTable
            openDialog={open}
            setOpenDialog={setOpen}
            editData={selectedAssessment}
            setEditData={setSelectedAssessment}
            actions={actions}
            data={assessmentData}
            onEdit={(assessment) => {
              setOpen(true);
              setIsEdit(true);
              setSelectedAssessment(assessment);
            }}
            onDelete={(assessment) => {
              deleteDialog.onTrue();
              setSelectedAssessment(assessment);
            }}
            onTogglePublish={(id, value) => {
              setPendingStatusChange({ id, value });
              confirmPublishDialog.onTrue();
            }}
          />
        </>
      )}

      <CustomDialog
        title="View Student Submission"
        open={submissionDialog.value}
        handleClose={submissionDialog.onFalse}
        maxWidth="md"
      >
        <StudentSubmissions />
      </CustomDialog>

      {formClose.confirmation}

      <ConfirmDialog
        open={deleteDialog.value}
        onClose={() => {
          handleCloseDialog();
        }}
        icon="error"
        title="Delete Assessment?"
        content={<>This removes <strong>{selectedAssessment?.assessmentTitle}</strong> from the assessment list.</>}
        action={
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              handleDelete(selectedAssessment?.id);
            }}
          >
            Delete assessment
          </Button>
        }
      />

      <ConfirmDialog
        open={confirmPublishDialog.value}
        onClose={() => {
          handleCloseDialog();
        }}
        icon="warning"
        title={pendingStatusChange?.value ? 'Publish Assessment?' : 'Unpublish Assessment?'}
        content={
          pendingStatusChange?.value
            ? 'This assessment will become available to students.'
            : 'This assessment will be removed from the published list.'
        }
        action={
          <Button
            variant="contained"
            color="inherit"
            size="small"
            onClick={() => {
              confirmStatusChange();
            }}
          >
            {pendingStatusChange?.value ? 'Publish assessment' : 'Unpublish assessment'}
          </Button>
        }
      />
    </Box>
  );
};

export default AssessmentManagement;
