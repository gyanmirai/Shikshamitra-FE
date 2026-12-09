import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Alert, Stack, Button, Tooltip, IconButton, Typography, LinearProgress } from '@mui/material';
import {
  type DiaryEvidenceFile,
  useGetDiaryEvidenceQuery,
  useDownloadDiaryEvidenceMutation,
} from 'src/redux/academicAPI/CurriculumManagementApi/LessonPlanApi/lesson-plan-api';

import { diaryEvidenceTypes } from '../hooks/use-diary-evidence-draft';

export function DiaryEvidenceList({ diaryId, disabled }: { diaryId: string; disabled?: boolean }) {
  const { currentData, isFetching, isError, refetch } = useGetDiaryEvidenceQuery(
    { diaryId },
    { refetchOnMountOrArgChange: true }
  );
  const [download, { isLoading: isDownloading }] = useDownloadDiaryEvidenceMutation();
  const [downloadError, setDownloadError] = useState('');

  const downloadFile = async (file: DiaryEvidenceFile) => {
    setDownloadError('');
    try {
      await download({ diaryId, file }).unwrap();
    } catch {
      setDownloadError(`Could not download ${file.name}. Try again.`);
    }
  };

  if (!currentData && isFetching) return <LinearProgress aria-label="Loading saved evidence" />;
  if (isError) {
    return (
      <Alert severity="error" action={<Button color="inherit" onClick={refetch}>Retry</Button>}>
        Could not load saved evidence.
      </Alert>
    );
  }
  if (!currentData?.evidence?.length) {
    return <Typography variant="body2" color="text.secondary">No evidence attached.</Typography>;
  }

  return (
    <Stack spacing={1}>
      {downloadError && <Alert severity="error">{downloadError}</Alert>}
      <Stack component="ul" spacing={1} sx={{ p: 0, m: 0, listStyle: 'none' }} aria-label="Saved evidence">
        {currentData.evidence.map((file) => (
          <Stack
            component="li"
            key={file.id}
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}
          >
            <Box sx={{ minWidth: 0, flexGrow: 1 }}>
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{file.name}</Typography>
              <Typography variant="caption" color="text.secondary">
                {diaryEvidenceTypes.find((type) => type.value === file.type)?.label ?? file.type}
              </Typography>
              {file.caption && <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{file.caption}</Typography>}
            </Box>
            <Tooltip title="Download evidence">
              <span>
                <IconButton aria-label={`Download ${file.name}`} onClick={() => downloadFile(file)} disabled={disabled || isDownloading}>
                  <Iconify icon={GlobalIcons.download} />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}
