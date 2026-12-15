import type { CertificateType } from 'src/redux/student/records/student-record-documents-api';
import type { CertificateDesign } from 'src/redux/student/records/student-certificate-design-api';

import { useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Stack, Button, Skeleton, Typography, DialogActions } from '@mui/material';
import { usePreviewCertificateDesignMutation } from 'src/redux/student/records/student-certificate-design-api';

import CertificatePdfPreview from '../components/certificate-pdf-preview';
import StudentAssignmentDrawer from '../../onboarding/student-setup/student-assignment-drawer';

type Props = {
  certificateType: CertificateType;
  design?: CertificateDesign;
  title: string;
  asDrawer?: boolean;
  loadingVersion?: boolean;
  versionError?: boolean;
  retryVersion?: () => void;
  onClose: () => void;
};

export default function DesignPreviewDialog({
  certificateType,
  design,
  title,
  asDrawer = false,
  loadingVersion,
  versionError,
  retryVersion,
  onClose,
}: Props) {
  const [prepare, preview] = usePreviewCertificateDesignMutation();
  useEffect(() => {
    if (!design) return undefined;
    const request = prepare({ certificateType, design });
    return () => request.abort();
  }, [certificateType, design, prepare]);

  const pdf = preview.originalArgs?.design === design ? preview.data?.pdfBase64 : undefined;
  const content = (
    <Stack spacing={1.5}>
      {versionError || preview.isError ? (
        <Stack alignItems="flex-start" spacing={1}>
          <Typography role="alert" variant="body2" color="error">
            {versionError
              ? 'The selected version could not be loaded.'
              : 'The sample PDF could not be rendered. Review the template layout and text.'}
          </Typography>
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            onClick={() => {
              if (versionError) retryVersion?.();
              else if (design) prepare({ certificateType, design });
            }}
          >
            Retry preview
          </Button>
        </Stack>
      ) : loadingVersion || preview.isLoading || !pdf ? (
        <Skeleton
          variant="rounded"
          role="status"
          aria-label="Loading certificate sample"
          height={480}
        />
      ) : (
        <CertificatePdfPreview pdfBase64={pdf} title={title} showPageText={false} />
      )}
    </Stack>
  );

  if (asDrawer) {
    return (
      <StudentAssignmentDrawer
        title={title}
        titleInfo="Review the rendered PDF and resolved student fields before publishing."
        busy={false}
        wide
        sx={{ zIndex: (theme) => theme.zIndex.modal + 1 }}
        onClose={onClose}
      >
        {content}
      </StudentAssignmentDrawer>
    );
  }

  return (
    <CustomDialog open maxWidth="md" fullWidth hasForm={false} title={title} handleClose={onClose}>
      <DialogScrollContent>{content}</DialogScrollContent>
      <DialogActions>
        <Button
          type="button"
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={onClose}
        >
          Close
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
