import { useState } from 'react';
import CustomUpload from 'src/components/custom-upload';
import { Stack, MenuItem, TextField, Typography } from '@mui/material';

import { DiaryEvidenceList } from './DiaryEvidenceList';
import { diaryEvidenceTypes, type useDiaryEvidenceDraft } from '../hooks/use-diary-evidence-draft';

export function DiaryEvidenceFields({ draft, busy }: {
  draft: ReturnType<typeof useDiaryEvidenceDraft>;
  busy: boolean;
}) {
  const [selectionError, setSelectionError] = useState('');

  return (
    <Stack spacing={1.5}>
      <CustomUpload
        primaryText="Select evidence files"
        secondaryText="PDF, JPG, JPEG or PNG up to 10 MB each."
        accept=".pdf,.jpg,.jpeg,.png"
        maxFileSizeMb={10}
        value={draft.files}
        disabled={busy}
        loading={draft.isUploading}
        error={selectionError}
        onReject={setSelectionError}
        onChange={(files) => draft.changeFiles(files.filter((file): file is File => file instanceof File))}
        dragProps={{ onClickCapture: () => setSelectionError(''), onDropCapture: () => setSelectionError('') }}
        renderFileDetails={(file) => file instanceof File && (
          <TextField
            select
            size="small"
            label="Evidence type"
            slotProps={{ select: { SelectDisplayProps: { 'aria-label': `Evidence type for ${file.name}` } } }}
            value={draft.getType(file)}
            disabled={busy}
            onChange={(event) => draft.changeType(file, event.target.value)}
            sx={{ mt: 1, alignSelf: 'flex-start', minWidth: 160, maxWidth: '100%' }}
          >
            {diaryEvidenceTypes.map(({ value, label }) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
          </TextField>
        )}
      />
      {draft.files.length > 0 && (
        <Typography variant="body2" color="text.secondary" role="status">
          {draft.isUploading ? 'Attaching evidence…' : 'Files will be attached when you submit.'}
        </Typography>
      )}
      {draft.diaryId && <DiaryEvidenceList diaryId={draft.diaryId} disabled={busy} />}
    </Stack>
  );
}
