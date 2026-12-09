import { useState } from 'react';
import { useUploadDiaryEvidenceMutation } from 'src/redux/academicAPI/CurriculumManagementApi/LessonPlanApi/lesson-plan-api';

export const diaryEvidenceTypes = [
  { value: 'ClassPhoto', label: 'Class Photo' },
  { value: 'BoardWorkPhoto', label: 'Board Work Photo' },
  { value: 'Worksheet', label: 'Worksheet' },
  { value: 'StudentActivityImage', label: 'Student Activity Image' },
  { value: 'PdfNotes', label: 'PDF Notes' },
  { value: 'BookPage', label: 'Book Page' },
  { value: 'Classwork', label: 'Classwork' },
];

function evidenceError(error: unknown) {
  const failure = error as { data?: { detail?: string; error?: { message?: string } } };
  return failure?.data?.detail || failure?.data?.error?.message || 'Try submitting again.';
}

export function useDiaryEvidenceDraft(originalDiaryId?: string) {
  const [savedDiaryId, setSavedDiaryId] = useState<string>();
  const [files, setFiles] = useState<File[]>([]);
  const [types, setTypes] = useState(() => new Map<File, string>());
  const [upload, { isLoading: isUploading }] = useUploadDiaryEvidenceMutation();
  const getType = (file: File) => types.get(file) ?? (file.type === 'application/pdf' ? 'PdfNotes' : 'ClassPhoto');
  const changeType = (file: File, type: string) => setTypes((current) => new Map(current).set(file, type));

  const save = async (diaryId: string) => {
    setSavedDiaryId(diaryId);
    // The backend updates the diary's evidence collection on each upload.
    const attach = async (previous: Promise<void>, file: File) => {
      await previous;
      try {
        const receipt = await upload({ diaryId, file, type: getType(file) }).unwrap();
        if (!receipt?.id) throw new Error('Missing attachment confirmation');
        setFiles((current) => current.filter((item) => item !== file));
      } catch (error) {
        throw new Error(`Could not confirm ${file.name} was attached. ${evidenceError(error)}`);
      }
    };
    await files.reduce(attach, Promise.resolve());
  };

  const changeFiles = (next: File[]) => {
    setFiles(next);
    setTypes((current) => new Map([...current].filter(([file]) => next.includes(file))));
  };

  return { diaryId: savedDiaryId ?? originalDiaryId, files, changeFiles, getType, changeType, isUploading, save };
}
