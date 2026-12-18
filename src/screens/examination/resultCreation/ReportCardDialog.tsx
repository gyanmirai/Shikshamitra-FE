import type { ReportCardScope } from 'src/redux/academicAPI/ExaminationApi/ResultApi/reportCardPilotApi';

import { useRef } from 'react';
import { useFormik } from 'formik';
import { object, string } from 'yup';
import { useReactToPrint } from 'react-to-print';
import { Box, Alert, Stack, Button, Skeleton, TextField } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { ReportCardActions } from './ReportCardActions';
import { ReportCardDocument } from './ReportCardDocument';
import { useReportCardPreview } from './useReportCardPreview';
import { buildStudentResultDocumentTitle } from './resultPrintUtils';
import { useExaminationDiscardGuard } from '../use-examination-discard-guard';

type Props = { onClose: () => void } & (
  | { mode: 'demo'; scope?: never; canPublish?: never }
  | { mode: 'student'; scope: ReportCardScope; canPublish: boolean }
);

const maxRemarksLength = 500;
const validationSchema = object({
  remarks: string().max(maxRemarksLength, 'Use 500 characters or fewer.'),
});
const printPageStyle = `
  @page { size: A4 portrait; margin: 12mm; }
  @media print {
    html, body { margin: 0; background: white; color-scheme: light; }
  }
`;

export function ReportCardDialog({
  mode,
  onClose,
  scope,
  canPublish: hasPublishPermission,
}: Props) {
  const isDemo = mode === 'demo';
  const { response, error, isRefreshing, isPublishing, refresh, publish } =
    useReportCardPreview(scope);
  const printRef = useRef<HTMLDivElement>(null);
  const printReportCard = useReactToPrint({
    contentRef: printRef,
    documentTitle: buildStudentResultDocumentTitle(
      response?.card.studentName,
      response?.card.termName
    ),
    pageStyle: printPageStyle,
  });
  const formik = useFormik({
    initialValues: { remarks: '' },
    validationSchema,
    onSubmit: ({ remarks }) => refresh(remarks.trim()),
  });
  const canEditRemarks = Boolean(response && !response.publishedAt && hasPublishPermission);
  const normalizedRemarks = formik.values.remarks.trim();
  const previewMatchesRemarks = normalizedRemarks === (response?.card.remarks ?? '');
  const isBusy = formik.isSubmitting || isRefreshing || isPublishing;
  const canPublish = Boolean(
    canEditRemarks &&
    response?.canPublish &&
    response.previewToken &&
    previewMatchesRemarks &&
    !formik.errors.remarks &&
    !error &&
    !isBusy
  );
  const { requestNavigation, confirmation } = useExaminationDiscardGuard(
    canEditRemarks && formik.dirty,
    'Your report card remarks will be lost when you close this preview.',
    isPublishing
  );
  const close = () => requestNavigation(onClose);

  return (
    <>
      <CustomDialog
        open
        title={isDemo ? 'Report Card Demo' : 'Student Report Card'}
        titleInfo={
          isDemo
            ? 'See how the pilot report card groups subjects and displays marks.'
            : 'Review the marks and remarks that will appear on this report card.'
        }
        handleClose={close}
        disableClose={isPublishing}
        guardUnsavedChanges={false}
        maxWidth="md"
        hasForm={canEditRemarks}
        formProps={{
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            return formik.submitForm();
          },
        }}
      >
        <DialogScrollContent>
          <Stack spacing={2}>
            {error && (
              <Alert
                severity="error"
                action={
                  !response && (
                    <Button
                      size="small"
                      color="inherit"
                      disabled={isBusy}
                      onClick={() => refresh(normalizedRemarks)}
                    >
                      Retry
                    </Button>
                  )
                }
              >
                {error}
              </Alert>
            )}
            {!response && !error && (
              <Skeleton variant="rounded" height={232} aria-label="Loading report card" />
            )}
            {response && (
              <ReportCardDocument contentRef={printRef} response={response} isDemo={isDemo} />
            )}
            {!!response?.blockers?.length && (
              <Alert severity="info">
                {response.blockers.length === 1 ? (
                  response.blockers[0]
                ) : (
                  <Box component="ul" sx={{ m: 0, pl: 2 }}>
                    {response.blockers.map((blocker) => (
                      <li key={blocker}>{blocker}</li>
                    ))}
                  </Box>
                )}
              </Alert>
            )}
            {canEditRemarks && (
              <TextField
                {...formik.getFieldProps('remarks')}
                label="Remarks (optional)"
                fullWidth
                multiline
                minRows={2}
                maxRows={5}
                size="small"
                disabled={isBusy}
                error={Boolean(formik.errors.remarks)}
                helperText={
                  formik.errors.remarks ??
                  (previewMatchesRemarks
                    ? `${formik.values.remarks.length} of ${maxRemarksLength} characters`
                    : 'Refresh the preview to apply the remarks change.')
                }
                slotProps={{ htmlInput: { maxLength: maxRemarksLength } }}
              />
            )}
          </Stack>
        </DialogScrollContent>
        <ReportCardActions
          card={response?.card}
          canEditRemarks={canEditRemarks}
          canPublish={canPublish}
          canRefresh={!isBusy && !formik.errors.remarks}
          canPrint={!isBusy && !error && (!canEditRemarks || previewMatchesRemarks)}
          isRefreshing={isRefreshing}
          isPublishing={isPublishing}
          onClose={close}
          onPrint={() => printReportCard()}
          onPublish={() => publish(normalizedRemarks)}
        />
      </CustomDialog>
      {confirmation}
    </>
  );
}
