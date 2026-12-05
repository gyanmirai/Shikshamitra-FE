import { Label } from 'src/components/label';
import CustomizableTable from 'src/components/customizabaleTable';

const CompletedAssessment = () => (
  <CustomizableTable
    tableId="completed-assessment-table"
    columns={[
      { id: 'assessmentName', label: 'Assessment Name' },
      { id: 'class', label: 'Class' },
      { id: 'subject', label: 'Subject' },
      { id: 'completedDate', label: 'Completed Date' },
      {
        id: 'status',
        label: 'Status',
        render: (value) => (
          <Label color={value === 'Feedback given' ? 'success' : 'warning'}>{value}</Label>
        ),
      },
    ]}
    data={[
      {
        assessmentName: 'Fraction',
        class: '10th',
        subject: 'Maths',
        completedDate: '2024-10-10',
        status: 'Feedback given',
      },
      {
        assessmentName: 'Algebra',
        class: '10th',
        subject: 'Maths',
        completedDate: '2024-10-15',
        status: 'Feedback pending',
      },
    ]}
  />
);

export default CompletedAssessment;
