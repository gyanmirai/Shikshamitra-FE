import React from 'react';
import { Button, Typography } from '@mui/material';
import { getLiveContext, formattedStudentGrNumber } from './mock-api';

export default function TestStudent({ formik, onStudentChange }: any) {
  const liveContext = getLiveContext();
  return (
    <>
      <Typography variant="body2">
        Synthetic student · {formattedStudentGrNumber} · Board / Medium / Class / Division
      </Typography>
      <Button
        variant="outlined"
        onClick={() => {
          const studentId = liveContext?.studentId ?? 'student';
          onStudentChange({
            studentId,
            grNumber: formattedStudentGrNumber,
            rollNo: 5,
            standardName: 'VIII',
            divisionName: 'A',
          });
          formik.setValues({
            ...formik.values,
            studentId,
            studentName: 'Synthetic Student',
            refundMethod: 'Cash',
            paymentDetails: { receivedBy: 'Synthetic Parent' },
            refundType: 'partial',
          });
        }}
      >
        Load test student
      </Button>
    </>
  );
}
