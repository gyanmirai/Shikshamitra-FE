import { Suspense } from 'react';
import LinearProgress from '@mui/material/LinearProgress';
import LessonPlanScreen from 'src/screens/academic/course-management/lessonPlan/LessonPlanScreen';

const LessonPlanPage = () => (
  <Suspense fallback={<LinearProgress aria-label="Loading Lesson Plan / Teacher Diary" />}>
    <LessonPlanScreen />
  </Suspense>
);

export default LessonPlanPage;
