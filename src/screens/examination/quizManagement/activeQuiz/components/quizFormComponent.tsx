import type { RootState } from 'src/redux/store';
import type { IQuizData } from 'src/screens/examination/quiz/type';

import dayjs from 'dayjs';
import { Box } from '@mui/material';
import { useSelector } from 'react-redux';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingScreen } from 'src/components/loading-screen';
import { useRef, useState, useEffect, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomStepperWithFormik } from 'src/components/custom-stepper';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import {
  useGetQuizQuery,
  useCreateQuizMutation,
  useUpdateQuizMutation,
  useGetQuizQuestionsQuery,
  useUpdateQuizQuestionsMutation,
} from 'src/redux/academicAPI/ExaminationApi/quizManagementApi/quizManagementApi';

import { QuizBuilder } from './QuizBuilder';
import { getInitialValues } from './initialValues';
import { QuizInformation } from './QuizInformation';
import { stepValidationSchemas } from './validationSchema';

import type { QuizForm, QuizValues } from './initialValues';

const allSurveySteps = [QuizInformation, QuizBuilder];

interface AddNewQuizProps {
  dialog: ReturnType<typeof useBoolean>;
  onClose: (_e?: unknown, isSubmit?: boolean) => void;
  editData?: IQuizData | null;
}

const AddNewQuiz: React.FC<AddNewQuizProps> = ({ dialog, onClose, editData }) => {
  // State to track the current active step in the quiz creation stepper
  const [activeStep, setActiveStep] = useState(0);
  const { currentYear, currentMedium } = useSelector((state: RootState) => state.globalState);

  // Mutations
  const [createQuiz] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreateQuizMutation,
  });

  const [updateQuiz] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateQuizMutation,
  });

  const [updateQuizQuestions] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateQuizQuestionsMutation,
  });

  const handleQuizInformation = useCallback(
    async (values: QuizValues, formik: QuizForm) => {
      if (!values.quizStartDateTime || !values.quizEndDateTime)
        throw new Error('Select quiz start and end times.');
      const payload = {
        title: values.quizTitle,
        standardId: values.className,
        divisionIds: values.division.includes('all')
          ? values.division.filter((id: string) => id !== 'all')
          : values.division,
        subjectId: values.subject,
        chapterIds: values.chapter,
        totalMarks: Number(values.totalMarks),
        passingMarks: Number(values.passingMarks),
        duration: Number(values.quizDuration),
        startDateTime: values.quizStartDateTime.toISOString(),
        endDateTime: values.quizEndDateTime.toISOString(),
        quizTakenType: values.quizTakenType,
        randomOrder: values.randomOrder,
      };

      if (editData || values.quizId) {
        const res = await updateQuiz({
          quizId: editData?.id || values.quizId,
          academicMediumId: currentMedium?.id,
          body: payload,
        }).unwrap();
        return res;
      }
      const res = await createQuiz({
        academicMediumId: currentMedium?.id,
        body: payload,
      }).unwrap();

      formik.setFieldValue('quizId', res.id);
      return res;
    },
    [createQuiz, currentMedium?.id, editData, updateQuiz]
  );

  const handleQuizQuestions = useCallback(
    async (values: QuizValues) => {
      const payload = {
        questions: values.questions.map((q) => ({
          question: q.question,
          questionType: q.questionType,
          options: q.options,
          correctAnswer: q.correctAnswer,
          marks: Number(q.marks),
          questionTime: Number(q.questionTime),
          isRequired: q.isRequired,
        })),
        isQuestionUpload: values.isQuestionUpload,
      };

      const res = await updateQuizQuestions({
        quizId: values.quizId || editData?.id,
        body: payload,
      }).unwrap();
      return res;
    },
    [editData?.id, updateQuizQuestions]
  );

  const handleSave = useCallback(
    async (
      isLastStep: boolean,
      values: QuizValues,
      formik: QuizForm,
      setIsLoading: (val: boolean) => void
    ) => {
      try {
        setIsLoading(true);

        if (activeStep === 0) {
          await handleQuizInformation(values, formik);
          shikshaMitraToast.success({ message: 'Quiz information saved successfully' });
        } else if (activeStep === 1) {
          await handleQuizQuestions(values);
          shikshaMitraToast.success({ message: 'Quiz questions saved successfully' });
        }

        if (!isLastStep) {
          setActiveStep(activeStep + 1);
        } else {
          onClose(null, true);
        }
      } catch (error) {
        console.error('Error saving quiz details:', error);
      } finally {
        setIsLoading(false);
      }
    },
    [activeStep, handleQuizInformation, handleQuizQuestions, onClose]
  );

  return (
    <CustomStepperWithFormik
      initialValues={{
        ...getInitialValues(),
        quizId: editData?.id || '',
      }}
      steps={['Quiz', 'Quiz Builder']}
      activeStep={activeStep}
      handleBack={() => {
        setActiveStep(activeStep - 1);
      }}
      validateOnChange
      validationSchema={stepValidationSchemas(currentYear)[activeStep]}
      handleNext={(isLastStep, values, formik, setIsLoading) => {
        handleSave(isLastStep, values, formik, setIsLoading);
      }}
      renderItem={({ formik, activeStep: step }) => (
        <NewQuizStepForm
          activeStep={step}
          formik={formik}
          editData={editData}
          allSteps={allSurveySteps}
        />
      )}
    />
  );
};

export default AddNewQuiz;

const NewQuizStepForm = ({
  activeStep: step,
  formik,
  editData,
  allSteps,
}: {
  activeStep: number;
  formik: QuizForm;
  editData?: AddNewQuizProps['editData'];
  allSteps: typeof allSurveySteps;
}) => {
  const initializedStepsRef = useRef<Record<number, boolean>>({});
  const quizId = editData?.id || formik.values.quizId;
  const { currentMedium } = useSelector((state: RootState) => state.globalState);

  const { data: quizData, isLoading: quizLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetQuizQuery,
    params: { quizId, academicMediumId: currentMedium?.id },
    options: { skip: !quizId || step !== 0 },
  });

  const { data: questionsData, isLoading: questionsLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetQuizQuestionsQuery,
    params: quizId,
    options: { skip: !quizId || step !== 1 },
  });

  useEffect(() => {
    if (initializedStepsRef.current[step]) return;

    if (quizData && step === 0) {
      formik.setValues((pre) => ({
        ...pre,
        quizTitle: quizData.title,
        className: quizData.standardId,
        division: quizData.divisionIds,
        subject: quizData.subjectId,
        quizDuration: quizData.duration.toString(),
        chapter: quizData.chapterIds,
        totalMarks: quizData.totalMarks.toString(),
        passingMarks: quizData.passingMarks.toString(),
        quizStartDateTime: dayjs(quizData.startDateTime),
        quizEndDateTime: dayjs(quizData.endDateTime),
        quizTakenType: quizData.quizTakenType,
        randomOrder: quizData.randomOrder,
      }));
      initializedStepsRef.current[step] = true;
    } else if (questionsData && step === 1) {
      formik.setFieldValue('questions', questionsData.questions);
      formik.setFieldValue('isQuestionUpload', questionsData.isQuestionUpload);
      initializedStepsRef.current[step] = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizData, questionsData, step]);

  if (quizLoading || questionsLoading) {
    return <LoadingScreen />;
  }

  const StepComponent = allSteps[step];
  return (
    <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
      <Box p={2}>
        <StepComponent formik={formik} />
      </Box>
    </BackPopUpChecked>
  );
};
