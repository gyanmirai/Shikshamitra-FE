import FinanceDialogStudentDetails from 'src/screens/finance/components/FinanceDialogStudentDetails';

import type { ConcessionDecisionStudent } from '../type';

export default function ConcessionDialogStudentDetails({
  student,
}: {
  student?: ConcessionDecisionStudent | null;
}) {
  return student ? (
    <FinanceDialogStudentDetails
      student={{
        studentName: student.studentName?.trim() || student.name?.trim(),
        grNumber: String(student.grNumber ?? '').trim() || student.grNo,
        rollNumber: student.rollNo,
        standardName: student.standardName,
        divisionName: student.divisionName,
      }}
    />
  ) : null;
}
