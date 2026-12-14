import type { RootState } from 'src/redux/store';

import { useStore } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { useRef, useState, useLayoutEffect } from 'react';
import { hasGrantedPermission } from 'src/utils/permissions';
import { Stack, Button, Tooltip, Typography, IconButton } from '@mui/material';
import DocumentPreviewDialog from 'src/components/preview-document/DocumentPreviewDialog';
import { useDownloadSchoolDocumentMutation } from 'src/redux/InstituteSetup/schoolDocumentsApi';
import { isAuthSessionOwnerCurrent, getAuthSessionCacheRevision } from 'src/redux/session-cache';

import { schoolDocumentActions } from '../types';
import { schoolDocumentError, formatDocumentFileSize } from '../document-form';

import type { SchoolDocumentFile } from '../types';

function documentOwner({ sessionContext, user }: RootState['auth']) {
  return sessionContext?.tenantId && user?.sub
    ? `${sessionContext.tenantId}:${user.sub}`
    : undefined;
}

export function DocumentFileList({
  documentId,
  files,
  onRemove,
  disabled = false,
}: {
  documentId: string;
  files: SchoolDocumentFile[];
  onRemove?: (fileId: string) => void;
  disabled?: boolean;
}) {
  const store = useStore<RootState>();
  const [preview, setPreview] = useState<SchoolDocumentFile | null>(null);
  const [download, downloadState] = useDownloadSchoolDocumentMutation();
  const activeDownload = useRef<{ abort: () => void } | null>(null);
  useLayoutEffect(
    () => () => {
      const request = activeDownload.current;
      activeDownload.current = null;
      request?.abort();
    },
    [documentId]
  );

  const downloadFile = async (file: SchoolDocumentFile) => {
    const { auth } = store.getState();
    const owner = documentOwner(auth);
    const revision = getAuthSessionCacheRevision();
    const canContinue = () => {
      const current = store.getState().auth;
      return (
        getAuthSessionCacheRevision() === revision &&
        documentOwner(current) === owner &&
        current.initializationVersion === auth.initializationVersion &&
        current.permissionsInitialized &&
        hasGrantedPermission(current.permissions, schoolDocumentActions.view)
      );
    };
    if (!owner || activeDownload.current || !canContinue()) return;

    const request = download({ id: documentId, fileId: file.id, expectedSessionOwner: owner });
    activeDownload.current = request;
    const canDeliver = () =>
      activeDownload.current === request &&
      canContinue() &&
      isAuthSessionOwnerCurrent(revision, owner);
    const unsubscribe = store.subscribe(() => {
      if (activeDownload.current === request && !canContinue()) {
        activeDownload.current = null;
        request.abort();
      }
    });
    try {
      const blob = await request.unwrap();
      if (!canDeliver()) return;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      if (canDeliver()) shikshaMitraToast.error({ message: schoolDocumentError(error) });
    } finally {
      unsubscribe();
      if (activeDownload.current === request) activeDownload.current = null;
      request.reset();
    }
  };
  return (
    <Stack spacing={1}>
      {files.map((file) => (
        <Stack
          key={file.id}
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          alignItems={{ sm: 'center' }}
          sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1 }}
        >
          <Stack spacing={0.25} sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {file.fileName}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {formatDocumentFileSize(file.size)}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Button
              size="small"
              disabled={disabled}
              onClick={() => setPreview(file)}
              aria-label={`Preview ${file.fileName}`}
              startIcon={<Iconify icon={GlobalIcons.eye} />}
            >
              Preview
            </Button>
            <Button
              size="small"
              disabled={disabled || downloadState.isLoading}
              aria-label={`Download ${file.fileName}`}
              loading={downloadState.isLoading && downloadState.originalArgs?.fileId === file.id}
              onClick={() => {
                downloadFile(file);
              }}
              startIcon={<Iconify icon={GlobalIcons.download} />}
            >
              Download
            </Button>
            {onRemove && (
              <Tooltip title={`Remove ${file.fileName}`}>
                <span>
                  <IconButton
                    size="small"
                    color="error"
                    disabled={disabled}
                    aria-label={`Remove ${file.fileName}`}
                    onClick={() => onRemove(file.id)}
                  >
                    <Iconify icon={GlobalIcons.delete} />
                  </IconButton>
                </span>
              </Tooltip>
            )}
          </Stack>
        </Stack>
      ))}
      {preview && (
        <DocumentPreviewDialog
          open
          onClose={() => setPreview(null)}
          documentName={preview.fileName}
          directUrl
          url={`/api/institute-setup/school-documents/${documentId}/files/${preview.id}`}
        />
      )}
    </Stack>
  );
}
