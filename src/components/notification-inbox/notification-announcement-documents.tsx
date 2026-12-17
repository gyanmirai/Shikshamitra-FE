import type { FileData } from 'src/components/custom-upload';

import { useCallback } from 'react';
import FileUploader from 'src/components/custom-upload';
import { Alert, Button, LinearProgress } from '@mui/material';
import {
  usePersonalNotificationAnnouncementDocumentsQuery,
  useDownloadPersonalNotificationAnnouncementDocumentMutation,
} from 'src/redux/communication/notification-self-api';

export function NotificationAnnouncementDocuments({ owner, id }: { owner: string; id: string }) {
  const query = usePersonalNotificationAnnouncementDocumentsQuery({ owner, id }, {
    refetchOnMountOrArgChange: true,
  });
  const [download] = useDownloadPersonalNotificationAnnouncementDocumentMutation();
  const loadFile = useCallback(async (file: FileData, signal?: AbortSignal) => {
    const index = 'index' in file ? file.index : undefined;
    if (typeof index !== 'number') throw new Error('Missing document index.');
    signal?.throwIfAborted();
    const request = download({ owner, id, index });
    signal?.addEventListener('abort', request.abort, { once: true });
    try {
      return await request.unwrap();
    } finally {
      signal?.removeEventListener('abort', request.abort);
    }
  }, [download, id, owner]);

  if (query.isFetching) return <LinearProgress aria-label="Loading announcement documents" />;
  if (query.isError) {
    const status = query.error && 'status' in query.error ? query.error.status : undefined;
    if (status === 403 || status === 404) {
      return <Alert severity="info">These documents are no longer available.</Alert>;
    }
    return (
      <Alert severity="error" action={<Button size="small" onClick={() => query.refetch()}>Retry</Button>}>
        Could not load the announcement documents.
      </Alert>
    );
  }
  if (!query.currentData?.length) {
    return <Alert severity="info">This announcement has no documents.</Alert>;
  }
  const files = query.currentData.map(({ index, name, contentType, sizeInBytes }) => ({
    index,
    name,
    filePath: undefined,
    type: contentType,
    size: sizeInBytes,
  }));

  return <FileUploader readOnly value={files} loadFile={loadFile} onChange={() => undefined} />;
}
