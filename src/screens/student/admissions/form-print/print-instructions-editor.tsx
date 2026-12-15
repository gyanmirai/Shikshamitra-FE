import { useId } from 'react';
import { Stack, Typography } from '@mui/material';
import { sanitizeHtml } from 'src/utils/sanitize-html';
import { Editor, editorClasses } from 'src/components/editor';
import { MAX_ADMISSION_PRINT_INSTRUCTIONS_HTML_LENGTH } from 'src/redux/student/admissions/admission-form-print-settings';

import { getPrintInstructionsEditorValue } from './print-instructions-format';

type Props = {
  html?: string;
  instructions?: string;
  onChange: (html: string) => void;
};

export function PrintInstructionsEditor({ html, instructions, onChange }: Props) {
  const labelId = useId();
  const hintId = useId();
  const value = getPrintInstructionsEditorValue(html, instructions);
  const tooLong = value.length > MAX_ADMISSION_PRINT_INSTRUCTIONS_HTML_LENGTH;

  return (
    <Stack spacing={0.5}>
      <Typography id={labelId} variant="body2" component="span">
        Instruction text
      </Typography>
      <Editor
        basicFormatting
        value={value}
        onChange={onChange}
        placeholder="Enter instructions for the printed form"
        error={tooLong}
        helperText={
          tooLong && <span id={hintId}>Shorten the instructions or remove formatting.</span>
        }
        editorProps={{
          attributes: {
            role: 'textbox',
            'aria-multiline': 'true',
            'aria-labelledby': labelId,
            'aria-invalid': String(tooLong),
            ...(tooLong && { 'aria-describedby': hintId }),
          },
          transformPastedHTML: sanitizeHtml,
        }}
        sx={{
          minHeight: 144,
          [`& .${editorClasses.content.root} .tiptap.ProseMirror`]: {
            py: 1,
            textAlign: 'start',
            overflowWrap: 'anywhere',
          },
        }}
      />
    </Stack>
  );
}
