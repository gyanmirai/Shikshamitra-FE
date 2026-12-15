// AssessmentManagementTable.tsx
import { Label } from 'src/components/label';
import { Box, Button, Switch } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import type { IAssessment, IAssessmentManagementTableProps } from './type';

const AssessmentManagementTable = ({
  openDialog,
  setOpenDialog,
  editData,
  setEditData,
  actions,
  data,
  onEdit,
  onDelete,
  onTogglePublish,
}: IAssessmentManagementTableProps) => (
  <CustomizableTable
    tableId="assessment-management-table"
    searchFieldProps={{
      placeholder: 'Search by Class, Division, Subject...',
      label: 'Search by Class, Division, Subject...',
    }}
    noDataText="No assessments found"
    emptyAction={
      <Button size="small" variant="contained" onClick={() => setOpenDialog(true)}>
        Add assessment
      </Button>
    }
    columns={[
      { id: 'className', label: 'Class' },
      { id: 'division', label: 'Division' },
      { id: 'subject', label: 'Subject Name', minWidth: '150px', align: 'left' },
      { id: 'assessmentTitle', label: 'Assessment Title', minWidth: '200px', align: 'left' },
      { id: 'examName', label: 'Exam Name', minWidth: '150px', align: 'left' },
      { id: 'assessmentType', label: 'Assessment Type', minWidth: '200px', align: 'left' },
      { id: 'assignmentName', label: 'Assignment Name', minWidth: '200px', align: 'left' },
      {
        id: 'publish',
        label: 'Publish',
        render: (value, row) => (
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Switch
              size="small"
              checked={value}
              inputProps={{
                'aria-label': `${value ? 'Unpublish' : 'Publish'} ${row.assessmentTitle}`,
              }}
              onChange={() => onTogglePublish(row.id, !value)}
            />
          </Box>
        ),
      },
      {
        id: 'status',
        label: 'Status',
        render(value) {
          return (
            <Label
              color={
                value === 'Completed'
                  ? 'primary'
                  : value === 'Pending'
                    ? 'error'
                    : value === 'Under Review'
                      ? 'secondary'
                      : 'default'
              }
            >
              {value}
            </Label>
          );
        },
      },
      {
        id: 'actions',
        label: 'Actions',
        isSort: false,
        isFilter: false,
        sticky: true,
        render(_, row) {
          const assessment = row as IAssessment;
          return (
            <AdaptiveThreeDotsActions
              actions={[
                {
                  id: 'edit',
                  label: 'Edit assessment',
                  ariaLabel: `Edit ${assessment.assessmentTitle}`,
                  icon: 'solar:pen-bold',
                  onClick: () => onEdit(assessment),
                },
                {
                  id: 'delete',
                  label: 'Delete assessment',
                  ariaLabel: `Delete ${assessment.assessmentTitle}`,
                  icon: 'solar:trash-bin-trash-bold',
                  color: 'error.main',
                  onClick: () => onDelete(assessment),
                },
                ...actions(assessment),
              ]}
              moreLabel={`Actions for ${assessment.assessmentTitle}`}
              placement="right-top"
            />
          );
        },
      },
    ]}
    data={data}
  />
);

export default AssessmentManagementTable;
