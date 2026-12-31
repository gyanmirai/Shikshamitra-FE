import type { FeedbackRow } from 'src/redux/communication/feedbackApi';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { Box, Button, TextField, Typography, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useSendSuggestionFeedbackMutation } from 'src/redux/communication/feedbackApi';

export default function SuggestionFeedbackDialog({
  row,
  onClose,
}: {
  row: FeedbackRow;
  onClose: () => void;
}) {
  const [send, mutation] = useSendSuggestionFeedbackMutation();
  const form = useFormik({
    initialValues: { feedback: '' },
    validationSchema: Yup.object({
      feedback: Yup.string().trim().required('Enter feedback').max(4000),
    }),
    onSubmit: async (values) => {
      try {
        await send({ id: row.id, feedback: values.feedback.trim() }).unwrap();
        shikshaMitraToast.success({ message: 'Feedback sent successfully' });
        onClose();
      } catch (error) {
        shikshaMitraToast.error({
          message:
            parseApiProblemDetail(error).detail || 'Unable to send feedback. Please try again.',
        });
      }
    },
  });
  const busy = form.isSubmitting || mutation.isLoading;
  const error = form.touched.feedback && form.errors.feedback;

  return (
    <CustomDialog
      open
      title="Send feedback"
      titleInfo="Your feedback will be sent privately to the original suggestion sender."
      handleClose={onClose}
      hasUnsavedChanges={form.dirty}
      disableClose={busy}
      formProps={{
        noValidate: true,
        onSubmit: (event) => {
          event.preventDefault();
          event.stopPropagation();
          form.handleSubmit();
        },
      }}
      maxWidth="sm"
    >
      <DialogScrollContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box>
            <Typography variant="subtitle2">{row.title}</Typography>
            <Typography variant="body2" color="text.secondary">
              {row.senderName || 'Anonymous sender'}
            </Typography>
            <Typography
              variant="body2"
              sx={{ mt: 1, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
            >
              {row.description}
            </Typography>
          </Box>
          <TextField
            {...form.getFieldProps('feedback')}
            label="Feedback"
            required
            multiline
            minRows={4}
            fullWidth
            size="small"
            disabled={busy}
            error={Boolean(error)}
            helperText={error}
            slotProps={{ htmlInput: { maxLength: 4000 } }}
          />
        </Box>
      </DialogScrollContent>
      <DialogActions>
        <Button
          variant="outlined"
          size="small"
          color="inherit"
          disabled={busy}
          onClick={() => {
            if (!form.dirty || window.confirm('Discard your feedback?')) onClose();
          }}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          size="small"
          color="inherit"
          type="submit"
          loading={busy}
          disabled={!form.values.feedback.trim()}
        >
          Send feedback
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
