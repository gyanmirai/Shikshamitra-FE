import { Alert, Button } from '@mui/material';

interface QuestionPageNoticeProps {
  loaded: number;
  total: number;
  failed: boolean;
  loading: boolean;
  loadMore: () => void;
}

export function QuestionPageNotice({
  loaded,
  total,
  failed,
  loading,
  loadMore,
}: QuestionPageNoticeProps) {
  return (
    <Alert
      severity={failed ? 'error' : 'info'}
      action={
        <Button color="inherit" disabled={loading} onClick={() => loadMore()}>
          {failed ? 'Retry' : 'Load more'}
        </Button>
      }
    >
      {failed && 'Could not load more questions. '}
      {loaded} of {total} questions loaded. Column filters and selection apply to loaded rows.
      Search, sort and export include all matching questions.
    </Alert>
  );
}
