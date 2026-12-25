import type { IData } from 'src/components/customizabaleTable/types';

import { useState } from 'react';
import { notificationRecordId } from 'src/redux/academic-notifications/delivery-adapters';
import { academicNotificationCacheOwner } from 'src/redux/academic-notifications/request-context';
import { AcademicNotificationAction, useAcademicNotificationActionContext } from 'src/components/academic-notification-action';

export function getPendingReminderRecipients(rows: IData[]) {
  const recipients = new Map<string, string>();
  rows.forEach((row) => {
    if (row.isLateJoiner || (row.status !== 0 && row.status !== '0')) return;
    const studentId = notificationRecordId(String(row.studentId ?? ''));
    if (studentId) recipients.set(studentId, String(row.studentName || 'Selected student'));
  });
  return Array.from(recipients, ([studentId, studentName]) => ({ studentId, studentName }));
}

export function useLearningTaskReminder(
  kind: 'Homework' | 'Assignment',
  sourceId: string | undefined,
  recordLabel: string,
  divisionId: string
) {
  const context = useAcademicNotificationActionContext(`Academic.${kind}.Due`, sourceId);
  const [target, setTarget] = useState<{ key: string; students: { studentId: string; studentName: string }[] }>();
  const key = context ? `${academicNotificationCacheOwner(context.identity)}/${context.source.sourceId}/${divisionId}` : '';

  function selectRecipient(row: IData) {
    const studentId = notificationRecordId(String(row.studentId ?? ''));
    if (row.isLateJoiner || !key || !studentId) return;
    setTarget({ key, students: [{ studentId, studentName: String(row.studentName || 'Selected student') }] });
  }

  function selectPendingRecipients(rows: IData[]) {
    const students = getPendingReminderRecipients(rows);
    if (!key || students.length === 0) return;
    setTarget({ key, students });
  }

  return {
    onNotify: context ? selectRecipient : undefined,
    onNotifyPending: context ? selectPendingRecipients : undefined,
    dialog: context && target?.key === key ? (
      <AcademicNotificationAction context={context} recordLabel={recordLabel || kind}
        audienceLabel={target.students.length === 1
          ? `Family notification for ${target.students[0].studentName}`
          : `Family notifications for ${target.students.length} students with pending submissions`}
        selectedRecipients={target.students.map(({ studentId }) => ({ kind: 'Student', studentId }))}
        onClose={() => setTarget(undefined)} />
    ) : null,
  };
}
