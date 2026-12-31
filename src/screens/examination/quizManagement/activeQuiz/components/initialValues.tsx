import type { Dayjs } from 'dayjs';
import type { FormikProps } from 'formik';

export type QuizQuestion = {
  question: string;
  questionType: string;
  options: string[];
  isRequired: boolean;
  correctAnswer: string;
  marks: string | number;
  questionTime: string;
};
export type QuizValues = ReturnType<typeof getInitialValues> & { quizId: string; rubric?: File };
export type QuizForm = FormikProps<QuizValues>;

export const getInitialValues = () => ({
  quizTitle: '',
  className: '',
  division: [] as string[],
  subject: '',
  quizDuration: '',
  chapter: [] as string[],
  totalMarks: '',
  questions: [] as QuizQuestion[],
  passingMarks: '',
  isQuestionUpload: false,
  quizStartDateTime: null as Dayjs | null,
  quizEndDateTime: null as Dayjs | null,
  randomOrder: false,
  quizTakenType: '',
});
