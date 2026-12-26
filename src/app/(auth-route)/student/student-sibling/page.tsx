import { redirect } from 'next/navigation';

import { studentPaths } from 'src/constants/student-menu';

export default function StudentSibling() {
  redirect(studentPaths.records.studentList);
}
