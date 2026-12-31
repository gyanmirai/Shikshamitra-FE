import type { DropResult } from '@hello-pangea/dnd';

import { isNaN } from 'lodash';
import { Add } from '@mui/icons-material';
import { useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Editor } from 'src/components/editor';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { Scrollbar } from 'src/components/scrollbar';
import { sanitizeHtml } from 'src/utils/sanitize-html';
import CustomDialog from 'src/components/customDialog';
import CustomSelect from 'src/components/custom-select';
import FileUploader from 'src/components/custom-upload';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ShakingTextField from 'src/components/shaking-text-field';
import { Draggable, Droppable, DragDropContext } from '@hello-pangea/dnd';
import {
  Box,
  Chip,
  Grid,
  Paper,
  Table,
  Stack,
  Radio,
  Switch,
  Button,
  TableRow,
  TextField,
  TableHead,
  TableCell,
  TableBody,
  IconButton,
  Typography,
  DialogActions,
  TableContainer,
  FormControlLabel,
} from '@mui/material';

import { useExaminationDiscardGuard } from '../../../use-examination-discard-guard';

import type { QuizForm, QuizQuestion } from './initialValues';

const QuestionList = ({
  questions,
  onDragEnd,
  onDeleteQuestion,
  onEditQuestion,
}: {
  questions: QuizQuestion[];
  onDragEnd: (result: DropResult) => void;
  onEditQuestion: (index: number) => void;
  onDeleteQuestion: (index: number) => void;
}) => {
  // Boolean state to control visibility of delete question confirmation dialog
  const deleteQuestionDialog = useBoolean();

  // State to track index of question being deleted, null when no deletion in progress
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);
  if (!questions?.length) {
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '200px',
          bgcolor: 'background.paper',
          borderRadius: 1,
          p: 3,
          mt: 2,
        }}
      >
        <Typography color="text.secondary">
          No questions added. click on &apos;+ Question&apos; to get started.{' '}
        </Typography>
      </Box>
    );
  }

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <TableContainer component={Paper} sx={{ overflowX: 'auto' }}>
        <Table sx={{ tableLayout: 'fixed', width: '100%' }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: '80px', maxWidth: '80px', whiteSpace: 'nowrap' }} />
              <TableCell sx={{ width: '80px', maxWidth: '80px', whiteSpace: 'nowrap' }}>
                Sr No.
              </TableCell>
              <TableCell sx={{ width: '80px', maxWidth: '80px', whiteSpace: 'nowrap' }}>
                Add question
              </TableCell>
              <TableCell sx={{ width: '80px', maxWidth: '80px', whiteSpace: 'nowrap' }}>
                Type
              </TableCell>
              <TableCell sx={{ width: '80px', maxWidth: '80px', whiteSpace: 'nowrap' }}>
                Required
              </TableCell>
              <TableCell sx={{ width: '80px', maxWidth: '80px', whiteSpace: 'nowrap' }}>
                Options
              </TableCell>
              <TableCell sx={{ width: '80px', maxWidth: '80px', whiteSpace: 'nowrap' }}>
                Marks
              </TableCell>
              <TableCell sx={{ width: '80px', maxWidth: '80px', whiteSpace: 'nowrap' }}>
                Time(Min)
              </TableCell>
              <TableCell sx={{ width: '80px', maxWidth: '80px', whiteSpace: 'nowrap' }}>
                Answer
              </TableCell>
              <TableCell sx={{ width: '80px', maxWidth: '80px', whiteSpace: 'nowrap' }}>
                Edit
              </TableCell>
              <TableCell sx={{ width: '80px', maxWidth: '80px', whiteSpace: 'nowrap' }}>
                Delete
              </TableCell>
            </TableRow>
          </TableHead>
          <Droppable droppableId="questions">
            {(provided) => (
              <TableBody {...provided.droppableProps} ref={provided.innerRef}>
                {questions.map((question, index) => (
                  <>
                    <Draggable key={index.toString()} draggableId={index.toString()} index={index}>
                      {(provided2, snapshot) => (
                        <TableRow
                          ref={provided2.innerRef}
                          {...provided2.draggableProps}
                          sx={{
                            '&:nth-of-type(odd)': { backgroundColor: 'rgba(0, 0, 0, 0.03)' },
                            ...(snapshot.isDragging && {
                              backgroundColor: 'rgba(63, 81, 181, 0.08) !important',
                              display: 'table', // 👈 Key Fix
                              width: '100%', // ensure full width
                              tableLayout: 'fixed',
                              borderCollapse: 'collapse',
                              boxSizing: 'border-box',
                              '& td': { borderBottom: 'none' },
                            }),
                          }}
                        >
                          <TableCell {...provided2.dragHandleProps} sx={{ width: '50px' }}>
                            <IconButton size="small" sx={{ cursor: 'grab' }}>
                              <Iconify icon="mdi:drag" />
                            </IconButton>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">{index + 1}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography
                              variant="body2"
                              dangerouslySetInnerHTML={{ __html: sanitizeHtml(question.question) }}
                            />
                          </TableCell>
                          <TableCell>{question.questionType}</TableCell>
                          <TableCell>
                            <Typography variant="body1">{question.isRequired}</Typography>
                            {question.isRequired ? (
                              <Iconify icon="mdi:tick" />
                            ) : (
                              <Iconify icon="mdi:cross-circle-outline" />
                            )}
                          </TableCell>
                          <TableCell
                            sx={{
                              width: '150px',
                              maxWidth: '150px',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                              {question.options.length
                                ? question.options.map((audience: string) => (
                                    <Chip
                                      key={audience}
                                      label={audience}
                                      size="small"
                                      variant="outlined"
                                    />
                                  ))
                                : '-'}
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">{question.marks}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">{question.questionTime}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">{question.correctAnswer}</Typography>
                          </TableCell>
                          <TableCell>
                            <IconButton size="small" onClick={() => onEditQuestion(index)}>
                              <Iconify icon={GlobalIcons.edit} />
                            </IconButton>
                          </TableCell>
                          <TableCell>
                            <IconButton
                              color="error"
                              size="small"
                              onClick={() => {
                                setDeleteIndex(index);
                                deleteQuestionDialog.onTrue();
                              }}
                            >
                              <Iconify icon={GlobalIcons.delete} />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      )}
                    </Draggable>
                    <ConfirmDialog
                      open={deleteQuestionDialog.value}
                      onClose={() => {
                        deleteQuestionDialog.onFalse();
                      }}
                      title="Delete"
                      content={
                        deleteIndex !== null
                          ? `Are you sure you want to delete Question ${deleteIndex + 1}?`
                          : ''
                      }
                      action={
                        <Button
                          variant="contained"
                          color="error"
                          size="small"
                          onClick={() => {
                            onDeleteQuestion(index);
                            deleteQuestionDialog.onFalse();
                          }}
                          // startIcon={<Iconify icon={GlobalIcons.delete} />}
                        >
                          Yes
                        </Button>
                      }
                    />
                  </>
                ))}
                {provided.placeholder}
              </TableBody>
            )}
          </Droppable>
        </Table>
      </TableContainer>
    </DragDropContext>
  );
};

const defaultValues = {
  question: '',
  questionType: '',
  options: [''],
  isRequired: false,
  correctAnswer: '',
  marks: '1',
  questionTime: '',
};

const QuestionForm = ({
  onSave,
  onCancel,
  onDirtyChange,
  initialData = null,
  formik,
}: {
  initialData?: QuizQuestion | null;
  onSave: (question: QuizQuestion) => void;
  onCancel: () => void;
  onDirtyChange: (dirty: boolean) => void;
  formik: QuizForm;
}) => {
  // Initialize form state with provided initial data or default values
  const initial = initialData || defaultValues;
  const [formState, setFormState] = useState(initial);
  const dirty = JSON.stringify(formState) !== JSON.stringify(initial);
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  // Get current question marks and total quiz marks
  const totalMarks = Number(formik.values.totalMarks);
  // Convert marks from form state to number
  const currentMarks = Number(formState.marks);
  // Get current question time and total quiz duration
  const currentTime = Number(formState.questionTime);
  // Convert quiz duration from formik values to a number
  // This represents the total allowed time for the quiz in minutes
  // Calculate total time taken by all questions in minutes
  const totalQuestionTimeInMinutes = formik.values.questions.reduce(
    (acc: number, question: QuizQuestion) => acc + Number(question.questionTime || 0),
    0
  );

  // Get total quiz duration in minutes
  const totalDurationInMinutes = Number(formik.values.quizDuration);

  // State to track index of option being deleted
  const [optionToDeleteIndex, setOptionToDeleteIndex] = useState<number | null>(null);

  // Calculate total marks of all questions
  const totalQuestionMarks = formik.values.questions.reduce(
    (acc: number, question: QuizQuestion) => acc + Number(question.marks || 0),
    0
  );

  // Dialog state for confirming option deletion
  const deleteOptionDialog = useBoolean();

  // State to track form validation errors
  const [errors, setErrors] = useState<
    Partial<
      Record<'question' | 'questionType' | 'correctAnswer' | 'marks' | 'questionTime', string> & {
        options: string[];
      }
    >
  >({
    question: '',
    questionType: '',
    options: [],
    correctAnswer: '',
    marks: '',
    questionTime: '',
  });

  // Reset form state when initial data changes
  useEffect(() => {
    setFormState(initial);
  }, [initial, initialData]);

  // Generic handler for updating form fields and clearing their errors
  const handleChange = (field: string, value: unknown) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  // Handler for updating individual multiple choice options
  const handleOptionChange = (index: number, value: string) => {
    const newOptions = [...formState.options];
    newOptions[index] = value;
    handleChange('options', newOptions);
  };

  // Handler for adding a new blank option to multiple choice questions
  const handleAddOption = () => {
    handleChange('options', [...formState.options, '']);
  };

  // Handler for removing an option from multiple choice questions
  // Also clears the correct answer if the removed option was selected
  const handleRemoveOption = (index: number) => {
    const updated = formState.options.filter((_: unknown, i) => i !== index);
    handleChange('options', updated);
    if (formState.correctAnswer === formState.options[index]) {
      handleChange('correctAnswer', '');
    }
  };

  const validate = () => {
    const newErrors: typeof errors = {};
    if (!formState.question.trim()) newErrors.question = 'Question is required';
    if (!formState.questionType) newErrors.questionType = 'Question Type is required';
    if (!formState.marks || isNaN(Number(formState.marks)) || Number(formState.marks) <= 0)
      newErrors.marks = 'Valid marks required';
    if (currentMarks > totalMarks) {
      newErrors.marks = 'Cannot exceed total marks.';
    } else if (totalQuestionMarks + currentMarks > totalMarks) {
      newErrors.marks = `Total marks would exceed limit. Available: ${totalMarks - totalQuestionMarks}`;
    }
    if (!formState.questionTime) newErrors.questionTime = 'Time is required';
    if (currentTime > totalDurationInMinutes) {
      newErrors.questionTime = 'Cannot exceed total duration.';
    } else if (totalQuestionTimeInMinutes + currentTime > totalDurationInMinutes) {
      newErrors.questionTime = `Total time would exceed limit. Available: ${totalDurationInMinutes - totalQuestionTimeInMinutes}`;
    }

    if (!formState.correctAnswer) newErrors.correctAnswer = 'Sample Answer required';

    if (formState.questionType === 'Multiple Choice') {
      if (formState.options.length < 2) {
        newErrors.options = ['At least two options needed'];
      } else {
        const optionErrors = formState.options.map((opt: string) =>
          !opt.trim() ? 'Option cannot be empty' : ''
        );
        if (optionErrors.some((e) => e)) {
          newErrors.options = optionErrors;
        }
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (validate()) {
      onSave({ ...formState, marks: Number(formState.marks) });
    }
  };

  const renderAnswerField = () => {
    const { questionType, correctAnswer, options } = formState;
    switch (questionType) {
      case 'Multiple Choice':
        return (
          <CustomSelect
            label="Correct Answer *"
            options={options.map((o) => ({ label: o, value: o }))}
            value={correctAnswer}
            onChange={(val) => handleChange('correctAnswer', val)}
            error={!!errors.correctAnswer}
            formControlProps={{ fullWidth: true }}
          />
        );
      case 'True / False':
        return (
          <CustomSelect
            label="Correct Answer *"
            options={[
              { label: 'True', value: 'true' },
              { label: 'False', value: 'false' },
            ]}
            value={correctAnswer}
            onChange={(val) => handleChange('correctAnswer', val)}
            error={!!errors.correctAnswer}
            formControlProps={{ fullWidth: true }}
          />
        );
      case 'Short Answer':
        return (
          <TextField
            fullWidth
            label="Sample Answer"
            value={correctAnswer}
            onChange={(e) => handleChange('correctAnswer', e.target.value)}
            size="small"
            error={!!errors.correctAnswer}
            helperText={errors.correctAnswer}
          />
        );
      default:
        return null;
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, width: '200x' }}>
      <Scrollbar sx={{ p: 2, height: '400px' }}>
        <Grid container spacing={1}>
          <Grid size={{ xs: 12, md: 4 }}>
            <ShakingTextField error={!!errors.questionType}>
              <CustomSelect
                label="Question Type *"
                options={[
                  { label: 'Multiple Choice', value: 'Multiple Choice' },
                  { label: 'True / False', value: 'True / False' },
                  { label: 'Short Answer', value: 'Short Answer' },
                ]}
                value={formState.questionType}
                onChange={(val) => {
                  handleChange('questionType', val);
                  handleChange('correctAnswer', '');
                  handleChange('options', val === 'multiple-choice' ? [''] : []);
                }}
                error={!!errors.questionType}
                helperText={errors.questionType}
                formControlProps={{ fullWidth: true }}
              />
            </ShakingTextField>
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <ShakingTextField error={!!errors.marks}>
              <TextField
                label="Marks *"
                type="number"
                value={formState.marks}
                onChange={(e) => handleChange('marks', e.target.value)}
                fullWidth
                size="small"
                error={!!errors.marks}
                helperText={errors.marks}
                onKeyDown={(e) => {
                  if (['e', 'E', '+', '-', '.'].includes(e.key)) e.preventDefault();
                }}
              />
            </ShakingTextField>
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <ShakingTextField error={!!errors.questionTime}>
              <TextField
                label="Time (Minutes) *"
                type="number"
                value={formState.questionTime}
                onChange={(e) => handleChange('questionTime', e.target.value)}
                fullWidth
                size="small"
                error={!!errors.questionTime}
                helperText={errors.questionTime}
                onKeyDown={(e) => {
                  if (['e', 'E', '+', '-', '.'].includes(e.key)) e.preventDefault();
                }}
              />
            </ShakingTextField>
          </Grid>

          <Grid size={{ xs: 12 }}>
            <Editor
              value={formState.question}
              onChange={(val) => handleChange('question', val)}
              placeholder="Question *"
              error={!!errors.question}
              helperText={errors.question}
            />
          </Grid>

          {formState.questionType === 'Multiple Choice' && (
            <Grid size={{ xs: 12 }}>
              <Grid container spacing={1}>
                {formState.options.map((opt, i) => (
                  <Grid size={{ xs: 12 }} key={i}>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Box sx={{ flex: 1 }}>
                        <ShakingTextField error={!!errors.options?.[i]}>
                          <TextField
                            label={`Option ${i + 1}`}
                            value={opt}
                            onChange={(e) => handleOptionChange(i, e.target.value)}
                            fullWidth
                            size="small"
                            error={!!errors.options?.[i]}
                            helperText={errors.options?.[i]}
                          />
                        </ShakingTextField>
                      </Box>

                      <IconButton
                        onClick={() => {
                          setOptionToDeleteIndex(i);
                          deleteOptionDialog.onTrue();
                        }}
                        size="small"
                        color="error"
                        disabled={formState.options.length <= 2}
                      >
                        <Iconify icon={GlobalIcons.delete} />
                      </IconButton>
                    </Box>
                  </Grid>
                ))}
              </Grid>

              <Button
                variant="outlined"
                size="small"
                onClick={handleAddOption}
                startIcon={<Iconify icon="mdi:plus" />}
                disabled={formState.options.length >= 5}
                sx={{ mt: 3 }}
              >
                Add Option
              </Button>

              <ConfirmDialog
                open={deleteOptionDialog.value}
                onClose={() => {
                  deleteOptionDialog.onFalse();
                  setOptionToDeleteIndex(null);
                }}
                title="Delete"
                content="Are you sure you want to delete this option?"
                action={
                  <Button
                    variant="contained"
                    color="error"
                    size="small"
                    onClick={() => {
                      if (optionToDeleteIndex !== null) handleRemoveOption(optionToDeleteIndex);
                      setOptionToDeleteIndex(null);
                      deleteOptionDialog.onFalse();
                    }}
                  >
                    Yes
                  </Button>
                }
              />
            </Grid>
          )}

          {formState.questionType && <Grid size={{ xs: 12 }}>{renderAnswerField()}</Grid>}
        </Grid>
      </Scrollbar>

      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <FormControlLabel
          control={
            <Switch
              checked={formState.isRequired}
              onChange={(e) => handleChange('isRequired', e.target.checked)}
            />
          }
          label="Required"
        />

        <Stack direction="row" spacing={1}>
          {onCancel && (
            <Button
              variant="outlined"
              onClick={() => {
                onCancel();
              }}
              size="small"
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
            >
              Cancel
            </Button>
          )}
          <Button
            variant="contained"
            onClick={handleSubmit}
            size="small"
            startIcon={<Iconify icon={GlobalIcons.submit} />}
          >
            Submit
          </Button>
        </Stack>
      </DialogActions>
    </Box>
  );
};

export const QuizBuilder = ({ formik }: { formik: QuizForm }) => {
  // Dialog state for adding new questions
  const addQuestionDialog = useBoolean();
  const [isQuestionDirty, setIsQuestionDirty] = useState(false);

  // State to track which question is being edited, storing its index and data
  const [editingQuestion, setEditingQuestion] = useState<{
    index: number;
    data: QuizQuestion;
  } | null>(null);

  // Adds a new question to the quiz and closes the add question dialog
  const handleAddQuestion = (newQuestion: QuizQuestion) => {
    formik.setFieldValue('questions', [...formik.values.questions, newQuestion]);
    addQuestionDialog.onFalse();
  };

  // Opens the edit dialog for a specific question by its index
  const handleEditQuestion = (index: number) => {
    setEditingQuestion({ index, data: formik.values.questions[index] });
  };

  // Saves the edited question and updates the questions array in formik
  const handleSaveEdit = (updatedQuestion: QuizQuestion) => {
    if (editingQuestion === null) return;

    const updatedQuestions = [...formik.values.questions];
    updatedQuestions[editingQuestion.index] = updatedQuestion;
    formik.setFieldValue('questions', updatedQuestions);
    setEditingQuestion(null);
  };

  // Handles the drag and drop reordering of questions
  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const items = Array.from(formik.values.questions);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    formik.setFieldValue('questions', items);
  };

  // Removes a question from the quiz by its index
  const handleDeleteQuestion = (indexToDelete: number) => {
    formik.setFieldValue(
      'questions',
      formik.values.questions.filter((_: unknown, index: number) => index !== indexToDelete)
    );
  };

  // Handler to remove a single file attachment

  const questionClose = useExaminationDiscardGuard(
    isQuestionDirty,
    'Your unsaved changes to this question will be lost.'
  );
  const handleClose = () =>
    questionClose.requestNavigation(() => {
      addQuestionDialog.onFalse();
      setEditingQuestion(null);
    });

  return (
    <Box sx={{ display: 'flex', gap: 1, flexDirection: 'column' }}>
      {typeof formik.errors.questions === 'string' && (
        <Typography variant="body2" color="error">
          {' '}
          {formik.errors.questions}
        </Typography>
      )}
      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <Box display="flex" gap={1}>
          <FormControlLabel
            value="generate"
            control={
              <Radio
                size="small"
                checked={!formik.values.isQuestionUpload}
                onChange={() => formik.setFieldValue('isQuestionUpload', false)}
              />
            }
            label={<Typography variant="body2">Generate Question</Typography>}
          />
          <FormControlLabel
            value="upload"
            control={
              <Radio
                size="small"
                checked={formik.values.isQuestionUpload}
                onChange={() => formik.setFieldValue('isQuestionUpload', true)}
              />
            }
            label={<Typography variant="body2">Upload Question</Typography>}
          />
        </Box>

        <Box sx={{ display: 'flex' }}>
          <Switch
            checked={formik.values.randomOrder}
            size="small"
            onChange={() => {
              formik.setFieldValue('randomOrder', !formik.values.randomOrder);
            }}
            inputProps={{ 'aria-label': 'Randomize question order' }}
          />
          <Typography sx={{ mr: 2 }} variant="body2">
            Random Questions
          </Typography>
        </Box>
      </Box>

      {!formik.values.isQuestionUpload && (
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="body2">
            <strong>Title : </strong>
            {formik.values.quizTitle}
          </Typography>
          <Button
            variant="contained"
            size="small"
            startIcon={<Add />}
            onClick={() => addQuestionDialog.onTrue()}
          >
            Add question
          </Button>
        </Box>
      )}

      <CustomDialog
        maxWidth="sm"
        open={addQuestionDialog.value || Boolean(editingQuestion)}
        handleClose={handleClose}
        title={editingQuestion ? 'Edit Question' : 'Add Question'}
        titleInfo="Set the question text, answer, marks, and time limit."
        guardUnsavedChanges={false}
      >
        <QuestionForm
          key={editingQuestion?.index ?? 'new'}
          initialData={editingQuestion?.data}
          onSave={editingQuestion ? handleSaveEdit : handleAddQuestion}
          onCancel={handleClose}
          onDirtyChange={setIsQuestionDirty}
          formik={formik}
        />
      </CustomDialog>
      {questionClose.confirmation}

      {!formik.values.isQuestionUpload ? (
        <QuestionList
          questions={formik.values.questions}
          onDragEnd={handleDragEnd}
          onDeleteQuestion={handleDeleteQuestion}
          onEditQuestion={handleEditQuestion}
        />
      ) : (
        <FileUploader
          value={formik.values.rubric}
          multiple={false}
          showVisibleDocumentCount={1}
          onChange={(value: unknown) => {
            formik.setFieldValue('rubric', value);
          }}
          primaryText="Please Upload Your Questions"
          secondaryText="Maximum file size is 5MB"
        />
      )}
    </Box>
  );
};
