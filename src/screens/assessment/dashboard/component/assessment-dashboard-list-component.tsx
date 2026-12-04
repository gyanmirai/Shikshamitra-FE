import React from 'react';
import { Box, Typography } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';

const AssessmentDashboardListComponent = () => (
    <Box>
      <Typography component="span" variant="h6" gutterBottom>
        Assessment List
      </Typography>
      <CustomizableTable
        tableId="assessment-list-table"
        columns={[
          { id: 'assessmentTitle', label: 'Assessment Title' },
          { id: 'subject', label: 'Subject' },
          { id: 'dueDate', label: 'Due Date' },
          { id: 'assignedTeach', label: 'Assigned teacher' },

          {
            id: 'status',
            label: 'Status',
          },
        ]}
        data={[
          {
            assessmentTitle: '10th Grade',
            subject: 'Mathematics',
            dueDate: '12-01-2021',
            assignedTeach: 'Written',
            status: 'Completed',
            action: 'View',
          },
          {
            assessmentTitle: '10th Grade',
            subject: 'Mathematics',
            dueDate: '12-01-2021',
            assignedTeach: 'Written',
            status: 'Completed',
            action: 'View',
          },
        ]}
      />
    </Box>
  );

export default AssessmentDashboardListComponent;
