import { useState } from 'react';
import CustomDialog from 'src/components/customDialog';
import { Stack, Skeleton, Typography } from '@mui/material';
import { useGetAdmissionApplicationFormQuery } from 'src/redux/student/admissions/admission-applications-api';

import { AdmissionQueryError } from '../admission-query-error';
import { getSavedRegistrationPrintMode } from './form-print-model';
import { AdmissionFormPrintWorkspace } from './admission-form-print-workspace';

export function AdmissionApplicationPrintDialog({
  applicationId,
  initialMode,
  currentStepId,
  onClose,
}: {
  applicationId: string;
  initialMode: 'auto' | 'blank' | 'filled';
  currentStepId?: string | null;
  onClose: () => void;
}) {
  // Refetch after Save and preview; never print a cached pre-save revision.
  const query = useGetAdmissionApplicationFormQuery(applicationId, {
    refetchOnMountOrArgChange: true,
  });
  // The hook can expose a settled cache entry before its mount refetch starts.
  const [cachedRequestId] = useState(() => (query.isFetching ? undefined : query.requestId));
  const awaitingFreshResult = cachedRequestId !== undefined && cachedRequestId === query.requestId;
  const form = query.currentData;
  const persistedValues = form?.persistedValues ?? [];
  const automaticMode = initialMode === 'auto';
  return (
    <CustomDialog
      open
      fullScreen
      hasForm={false}
      guardUnsavedChanges={false}
      title="Print Registration Form"
      handleClose={onClose}
      paperProps={{ sx: { borderRadius: 0, m: 0, height: '100dvh', backgroundImage: 'none' } }}
    >
      {query.isFetching || awaitingFreshResult ? (
        <Stack
          role="status"
          aria-label="Loading saved Registration form"
          aria-busy
          alignItems="center"
          sx={{
            flex: 1,
            minHeight: 0,
            m: { xs: 1, sm: 2 },
            p: { xs: 1, sm: 2 },
            bgcolor: 'background.neutral',
            borderRadius: 1.5,
          }}
        >
          <Skeleton
            aria-hidden
            variant="rounded"
            sx={{ width: 1, maxWidth: 510, aspectRatio: '210 / 297', height: 'auto', minHeight: 0 }}
          />
        </Stack>
      ) : query.isError ? (
        <Stack sx={{ p: 2 }}>
          <AdmissionQueryError onRetry={query.refetch} />
        </Stack>
      ) : form ? (
        <AdmissionFormPrintWorkspace
          form={form.definition}
          settings={form.definition.printSettings}
          values={automaticMode ? persistedValues : (form.persistedValues ?? form.values)}
          inquiryContextSections={form.inquiryContextSections}
          inquiryContextValues={form.inquiryContextValues}
          initialMode={
            initialMode === 'auto' ? getSavedRegistrationPrintMode(persistedValues, form.definition.sections) : initialMode
          }
          currentStepId={currentStepId}
          academicYearId={form.academicYearId}
          registrationNumber={form.applicationNumber}
          academicDetails={form.printAcademicDetails}
          readOnly
        />
      ) : (
        <Typography sx={{ p: 3 }}>
          No saved Registration form is available for this application.
        </Typography>
      )}
    </CustomDialog>
  );
}
