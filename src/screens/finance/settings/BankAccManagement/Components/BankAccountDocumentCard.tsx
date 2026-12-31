'use client';

import { useState } from 'react';
import { LoadingButton } from '@mui/lab';
import { Alert, Button, Stack, Typography, Skeleton } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import {
  useGetBankAccountDocumentQuery,
  useDownloadBankAccountDocumentMutation,
} from 'src/redux/finance/BankAccountManage/bankAccountApi';

import { ActivitySection, downloadActivityBlob } from './bankActivityPresentation';

export function BankAccountDocumentCard({
  bankAccountId,
  enabled,
}: {
  bankAccountId: string;
  enabled: boolean;
}) {
  const documentQuery = useGetBankAccountDocumentQuery(bankAccountId, {
    skip: !enabled,
    refetchOnMountOrArgChange: true,
  });
  const [download, downloadState] = useDownloadBankAccountDocumentMutation();
  const [downloadError, setDownloadError] = useState(false);
  const document = documentQuery.currentData?.document;

  const downloadFile = async () => {
    if (!document || downloadState.isLoading) return;
    setDownloadError(false);
    try {
      const blob = await download(bankAccountId).unwrap();
      downloadActivityBlob(blob, document.fileName);
    } catch {
      setDownloadError(true);
    }
  };

  return (
    <ActivitySection
      title="Documents"
      icon="solar:document-bold-duotone"
      help="Supporting document attached to this bank account."
    >
      {documentQuery.isError ? (
        <Alert
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={documentQuery.refetch}>
              Retry
            </Button>
          }
        >
          Could not load the bank account document.
        </Alert>
      ) : documentQuery.isFetching && !documentQuery.currentData ? (
        <Skeleton variant="rounded" height={42} aria-label="Loading document" />
      ) : document ? (
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Iconify
            icon="solar:document-bold-duotone"
            width={24}
            sx={{ color: 'text.secondary', flexShrink: 0 }}
          />
          <Stack sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
              {document.fileName}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {document.size < 1024
                ? `${document.size} B`
                : `${(document.size / 1024).toFixed(1)} KB`}
            </Typography>
          </Stack>
          <LoadingButton
            size="small"
            variant="outlined"
            loading={downloadState.isLoading}
            onClick={downloadFile}
            startIcon={<Iconify icon="solar:download-bold" />}
            sx={{ flexShrink: 0 }}
          >
            Download
          </LoadingButton>
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          No document attached.
        </Typography>
      )}
      {downloadError && (
        <Alert severity="error">Could not download the document. Please try again.</Alert>
      )}
    </ActivitySection>
  );
}
