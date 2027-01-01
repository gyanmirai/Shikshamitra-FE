import { Suspense } from 'react';
import LinearProgress from '@mui/material/LinearProgress';
import SuggestionFeedbackScreen from 'src/screens/communication/feedback/suggestionFeedback';

export default function FeedbackPage() {
  return (
    <Suspense fallback={<LinearProgress aria-label="Loading feedback" />}>
      <SuggestionFeedbackScreen />
    </Suspense>
  );
}
