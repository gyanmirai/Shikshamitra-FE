'use client';

import type { ReactNode } from 'react';

import { useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { shikshaMitraToast } from 'src/components/toast';
import { EmptyContent } from 'src/components/empty-content';
import { LoadingButton } from 'src/components/loading-button';
import { Box, Card, Paper, Stack, Button, TextField, Typography, CardContent } from '@mui/material';
import {
  useCreateAdmissionApplicantNoteMutation,
  useUpdateAdmissionApplicantNoteMutation,
} from 'src/redux/student/admissions/admission-applicants-api';

import { ADMISSION_DATE_TIME_FORMAT } from './admission-date-formats';

export type ApplicantNote = {
  id: string;
  text: string;
  creationTime: string;
  lastEditedAt?: string | null;
};
type Props = {
  applicantId: string;
  notes: ApplicantNote[];
  embedded?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onDirtyChange?: (dirty: boolean) => void;
  showEditor?: boolean;
  onEditStart?: () => void;
  onEditorClose?: () => void;
  renderSections?: (sections: {
    editor: ReactNode;
    editing: boolean;
    onEdit: (note: ApplicantNote) => void;
  }) => ReactNode;
};

export default function AdmissionApplicantNotes({
  applicantId,
  notes,
  embedded = false,
  readOnly = false,
  disabled = false,
  compact = false,
  onBusyChange,
  onDirtyChange,
  showEditor = true,
  onEditStart,
  onEditorClose,
  renderSections,
}: Props) {
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [createNote, createState] = useCreateAdmissionApplicantNoteMutation();
  const [updateNote, updateState] = useUpdateAdmissionApplicantNoteMutation();
  const isSaving = createState.isLoading || updateState.isLoading;
  const busy = disabled || isSaving;
  const editNote = (note: ApplicantNote) => {
    if (readOnly || busy) return;
    setEditingId(note.id);
    setText(note.text);
    onEditStart?.();
  };
  useEffect(() => {
    onBusyChange?.(isSaving);
  }, [isSaving, onBusyChange]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);
  useEffect(() => {
    onDirtyChange?.(Boolean(text));
  }, [text, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  const save = async () => {
    if (readOnly || busy || !text.trim()) return;
    try {
      if (editingId)
        await updateNote({ applicantId, noteId: editingId, text: text.trim() }).unwrap();
      else await createNote({ applicantId, text: text.trim() }).unwrap();
      setText('');
      setEditingId(null);
      onEditorClose?.();
      shikshaMitraToast.success({ message: editingId ? 'Note updated' : 'Note added' });
    } catch (error) {
      shikshaMitraToast.error({
        message: (error as { data?: { detail?: string } })?.data?.detail || 'Unable to save note',
      });
    }
  };
  const editor = !readOnly && showEditor && (
    <Stack spacing={1.5}>
      <TextField
        size="small"
        multiline
        minRows={2}
        maxRows={6}
        autoFocus={Boolean(onEditorClose)}
        label={renderSections ? 'Note' : editingId ? 'Edit Note' : 'Add Note'}
        placeholder="Add family context or an agreed next step."
        value={text}
        onChange={(event) => setText(event.target.value)}
        fullWidth
        disabled={busy}
        slotProps={{
          htmlInput: { maxLength: 2000 },
          formHelperText: { sx: { mx: 0, textAlign: renderSections ? 'right' : undefined } },
        }}
        helperText={`${text.length} / 2,000 characters`}
      />
      <Stack direction="row" spacing={1} justifyContent={renderSections ? 'flex-end' : undefined}>
        {(editingId || onEditorClose) && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={() => {
              setEditingId(null);
              setText('');
              onEditorClose?.();
            }}
            disabled={busy}
            sx={compact ? undefined : { minHeight: 44 }}
          >
            Cancel
          </Button>
        )}
        <LoadingButton
          size="small"
          loading={isSaving}
          variant="contained"
          onClick={save}
          disabled={busy || !text.trim()}
          startIcon={
            <Iconify icon={editingId ? 'mdi:content-save-outline' : 'mdi:note-plus-outline'} />
          }
          sx={compact ? undefined : { minHeight: 44 }}
        >
          {editingId ? 'Update Note' : 'Add Note'}
        </LoadingButton>
      </Stack>
    </Stack>
  );
  const content = renderSections ? (
    renderSections({ editor, editing: Boolean(editingId), onEdit: editNote })
  ) : (
    <Stack spacing={2}>
      {!embedded && (
        <Box>
          <Typography variant="h6">Team Notes</Typography>
          <Typography variant="body2" color="text.secondary">
            Keep internal context for the next counselor or admissions staff member.
          </Typography>
        </Box>
      )}
      {editor}
      {notes.length ? (
        <Stack spacing={1.5}>
          {notes.map((note) => (
            <Paper key={note.id} variant="outlined" sx={{ p: 1.5 }}>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                {note.text}
              </Typography>
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                justifyContent="space-between"
                sx={{ mt: 1 }}
              >
                <Typography variant="caption" color="text.secondary">
                  {fDateTime(note.creationTime, ADMISSION_DATE_TIME_FORMAT) || 'Time Not Recorded'}
                  {note.lastEditedAt
                    ? ` · edited ${fDateTime(note.lastEditedAt, ADMISSION_DATE_TIME_FORMAT)}`
                    : ''}
                </Typography>
                {!readOnly && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Iconify icon="mdi:pencil-outline" />}
                    onClick={() => {
                      setEditingId(note.id);
                      setText(note.text);
                    }}
                    disabled={busy}
                    sx={compact ? undefined : { minHeight: 44 }}
                  >
                    Edit
                  </Button>
                )}
              </Stack>
            </Paper>
          ))}
        </Stack>
      ) : (
        <EmptyContent
          filled
          title="No Team Notes Yet"
          description="Add only context that helps staff support this family’s admission journey."
          sx={{ minHeight: compact ? 96 : 190 }}
          slotProps={{ img: { maxWidth: 80 } }}
        />
      )}
    </Stack>
  );

  if (embedded) return content;

  return (
    <Card variant="outlined">
      <CardContent>{content}</CardContent>
    </Card>
  );
}
