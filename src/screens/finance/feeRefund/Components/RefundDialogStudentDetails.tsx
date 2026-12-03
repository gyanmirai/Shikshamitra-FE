import { GlobalIcons } from 'src/utils/icons';
import { DetailField, DetailSection } from 'src/screens/finance/components/detail-view';
import FinanceDialogStudentDetails from 'src/screens/finance/components/FinanceDialogStudentDetails';

import type { IStudentFeeData } from '../type';

export type RefundDialogStudent = Pick<
  IStudentFeeData,
  'name' | 'grNo' | 'rollNo' | 'class' | 'division' | 'standardName' | 'divisionName' | '_payerKind'
>;

export default function RefundDialogStudentDetails({ student }: { student: RefundDialogStudent }) {
  if (student._payerKind && student._payerKind !== 'Student') {
    return (
      <DetailSection
        title="Payer Details"
        icon={GlobalIcons.assigned}
        helpText="The payer associated with this refund request."
      >
        <DetailField label={student._payerKind} value={student.name} />
      </DetailSection>
    );
  }

  return (
    <FinanceDialogStudentDetails
      student={{
        studentName: student.name,
        grNumber: student.grNo,
        rollNumber: student.rollNo,
        standardName: student.standardName || student.class,
        divisionName: student.divisionName || student.division,
      }}
    />
  );
}
