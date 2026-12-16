'use client';

import { useRef } from 'react';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useReactToPrint } from 'react-to-print';
import CancelButton from 'src/components/cancel-button';
import { Box, Alert, Button, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useGetStudentResultDetailsQuery } from 'src/redux/academicAPI/ExaminationApi/ResultApi/resultApi';

import { ReportCardDialog } from './ReportCardDialog';
import StudentResultSections from './StudentResultSections';
import { buildStudentResultDocumentTitle } from './resultPrintUtils';
import StudentResultPrintReport, {
  STUDENT_RESULT_PRINT_PAGE_STYLE,
} from './StudentResultPrintReport';

type StudentDetailsDialogProps = {
  onClose: () => void;
  studentId: string;
  examId: string;
  divisionId?: string;
  examName?: string;
  schoolName?: string;
  reportCardAccess?: { canPublish: boolean };
};

export default function StudentDetailsDialog({
  onClose,
  studentId,
  examId,
  divisionId,
  examName,
  schoolName,
  reportCardAccess,
}: StudentDetailsDialogProps) {
  const reportCard = useBoolean();
  const reportCardScope =
    reportCardAccess && divisionId ? { examId, divisionId, studentId } : null;
  const printRef = useRef<HTMLDivElement>(null);
  const { currentData, isFetching, isError, error, refetch } = useGetStudentResultDetailsQuery(
    { examId, studentId, divisionId },
    { refetchOnMountOrArgChange: true }
  );
  const data = isError ? undefined : currentData;
  const missing = error && 'status' in error && error.status === 404;
  const loading = isFetching && !data;
  const documentTitle = buildStudentResultDocumentTitle(
    data?.studentName,
    data?.examName || examName
  );
  const printResult = useReactToPrint({
    contentRef: printRef,
    documentTitle,
    pageStyle: STUDENT_RESULT_PRINT_PAGE_STYLE,
  });

  return (
    <CustomDialog
      open
      handleClose={onClose}
      title={examName ? `Result Details · ${examName}` : 'Result Details'}
      titleInfo="Review the saved result and subject marks before printing or saving a PDF."
      maxWidth="md"
      hasForm={false}
      guardUnsavedChanges={false}
    >
      <DialogScrollContent>
        {data || loading ? (
          <StudentResultSections data={data} />
        ) : (
          <Alert
            severity={missing ? 'info' : 'error'}
            action={
              !missing && (
                <Button size="small" color="inherit" onClick={refetch}>
                  Retry
                </Button>
              )
            }
          >
            {missing
              ? 'No result is recorded for this student and exam.'
              : 'Unable to load the result details.'}
          </Alert>
        )}
      </DialogScrollContent>
      <DialogActions sx={{ flexWrap: 'wrap', rowGap: 1 }}>
        <CancelButton buttonText="Close" onClick={onClose} />
        {reportCardScope && (
          <Button
            variant="outlined"
            size="small"
            startIcon={<Iconify icon="mdi:file-document-outline" />}
            onClick={reportCard.onTrue}
          >
            Report card
          </Button>
        )}
        <Button
          onClick={printResult}
          disabled={!data}
          variant="outlined"
          size="small"
          startIcon={<Iconify icon="mdi:printer" />}
        >
          Print result
        </Button>
        <Button
          onClick={printResult}
          disabled={!data}
          variant="contained"
          size="small"
          startIcon={<Iconify icon="mdi:file-pdf-box" />}
        >
          Save PDF
        </Button>
      </DialogActions>
      {data && (
        <Box
          aria-hidden="true"
          sx={{ position: 'fixed', left: '-10000px', top: 0, width: '210mm' }}
        >
          <StudentResultPrintReport
            {...data}
            ref={printRef}
            examName={data.examName || examName}
            rank={data.rank ?? undefined}
            schoolName={schoolName === 'DDVS' ? '' : schoolName}
          />
        </Box>
      )}
      {reportCard.value && reportCardScope && (
        <ReportCardDialog
          mode="student"
          scope={reportCardScope}
          canPublish={Boolean(reportCardAccess?.canPublish)}
          onClose={reportCard.onFalse}
        />
      )}
    </CustomDialog>
  );
}
