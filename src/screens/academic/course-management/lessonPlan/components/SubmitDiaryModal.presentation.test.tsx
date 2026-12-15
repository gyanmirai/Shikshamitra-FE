import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { vi, it, expect, describe } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import globalStateReducer from 'src/redux/globalState/globalSlice';
import { defaultSettings } from 'src/components/settings/config-settings';
import confirmPopupReducer from 'src/redux/confirmPopup/confirmPopupSlice';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import SubmitDiaryModal from './SubmitDiaryModal';

import type { LessonPlanRow } from '../lessonPlanData';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('next-auth/react', async (importOriginal) => ({
  ...await importOriginal<typeof import('next-auth/react')>(),
  getSession: async () => null,
}));
vi.hoisted(() => { process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000'; });

const plan: LessonPlanRow = {
  id: 'lesson-one',
  academicYear: '2026-2027',
  teacherId: 'teacher-one',
  teacherName: 'Teacher One',
  classId: 'lkg',
  className: 'LKG',
  divisionId: 'division-a',
  divisionName: 'A',
  subjectId: 'hindi',
  subjectName: 'Hindi',
  chapterId: 'chapter-one',
  chapterName: 'Swar Varnamala Recognition',
  plannedDate: '2026-09-23',
  periodId: 'period-six',
  period: 'Period 6',
  plannedTime: '03:30 PM',
  topic: 'Recognise Hindi vowels',
  learningObjective: 'Recognise and name vowels',
  teachingMethod: 'ExplanationBoardWork',
  plannedCompletionPercentage: 100,
  resourcesRequired: '',
  planStatus: 'Approved',
  diaryStatus: 'NotSubmitted',
  approvalStatus: 'Approved',
  actualCompletionPercentage: 0,
  existingChapterProgress: 0,
  source: 'Manual',
  isAiGenerated: false,
  executionStatus: 'OnTrack',
  status: 'Approved',
  reviewStatus: 'Approved',
};

function renderModal(onSave: React.ComponentProps<typeof SubmitDiaryModal>['onSave'] = vi.fn()) {
  const store = configureStore({
    reducer: {
      globalState: globalStateReducer,
      confirmPopup: confirmPopupReducer,
      [api.reducerPath]: api.reducer,
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });

  return render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <SubmitDiaryModal open plan={plan} onClose={vi.fn()} onSave={onSave} />
        </LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );
}

describe('SubmitDiaryModal presentation', () => {
  it('stages selected evidence with a clear pending-save state', () => {
    const { baseElement } = renderModal();
    fireEvent.click(screen.getByRole('tab', { name: 'Evidence' }));
    const picker = baseElement.querySelector<HTMLInputElement>('input[type=file]')!;
    fireEvent.change(picker, {
      target: { files: [new File(['evidence'], 'worksheet.pdf', { type: 'application/pdf' })] },
    });

    expect(screen.getByText('worksheet.pdf')).toBeVisible();
    expect(screen.getByText('Files will be attached when you submit.')).toBeVisible();
  });

  it('sends multipart evidence for the saved diary and retries only unconfirmed files', async () => {
    const endpoint = 'http://localhost:5000/api/academic/curriculum/teacher-diaries/diary-one/evidence';
    const uploads: { name: string; type: string }[] = [];
    const saved: object[] = [];
    let rejectSecondFile = true;
    const submit = vi.fn();

    mswServer.use(
      http.get(endpoint, () => HttpResponse.json({ evidence: saved, sharedIds: [], publishedAt: null })),
      http.post(endpoint, async ({ request }) => {
        const form = await request.formData();
        const file = form.get('file') as File;
        const type = String(form.get('type'));
        uploads.push({ name: file.name, type });
        if (file.name === 'second.pdf' && rejectSecondFile) {
          return HttpResponse.json({ detail: 'Upload unavailable.' }, { status: 503 });
        }
        const receipt = { id: file.name, name: file.name, type, contentType: file.type, size: file.size };
        saved.push(receipt);
        return HttpResponse.json(receipt);
      })
    );

    const { baseElement } = renderModal(async (_form, _submit, saveEvidence) => {
      await saveEvidence?.('diary-one');
      submit();
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Evidence' }));
    fireEvent.change(baseElement.querySelector<HTMLInputElement>('input[type=file]')!, {
      target: { files: [
        new File(['first'], 'first.png', { type: 'image/png' }),
        new File(['second'], 'second.pdf', { type: 'application/pdf' }),
      ] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('Could not confirm second.pdf was attached. Upload unavailable.')).toBeVisible();
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Remove second.pdf' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Remove first.png' })).not.toBeInTheDocument();

    rejectSecondFile = false;
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(submit).toHaveBeenCalledOnce());
    expect(uploads).toEqual([
      { name: 'first.png', type: 'ClassPhoto' },
      { name: 'second.pdf', type: 'PdfNotes' },
      { name: 'second.pdf', type: 'PdfNotes' },
    ]);
  });

  it('shows neutral lesson context and only the final submit action', () => {
    renderModal();

    const context = screen.getByLabelText('Lesson information');
    const toggle = within(context).getByRole('button', { name: /Lesson information/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveTextContent('LKG-A | Hindi');
    expect(screen.getByLabelText(/Actual Topic Covered/)).toBeVisible();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(context).getByText('LKG-A')).toBeVisible();
    expect(within(context).getByText('Hindi')).toBeVisible();
    expect(within(context).getByText('Swar Varnamala Recognition')).toBeVisible();
    expect(within(context).getByText('Recognise Hindi vowels')).toBeVisible();
    expect(within(context).getByText('100%')).toBeVisible();

    expect(screen.queryByText('Needs Revision')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Draft' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeVisible();
  });

  it('exposes the diary steps as accessible tabs', () => {
    renderModal();

    expect(screen.getByRole('tab', { name: /Teaching/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /Reflection/ })).toHaveAttribute(
      'aria-selected',
      'false'
    );
    expect(screen.getByRole('tab', { name: /Evidence/ })).toHaveAttribute('aria-selected', 'false');
    fireEvent.change(screen.getByLabelText(/Actual Topic Covered/), {
      target: { value: 'Updated classroom coverage' },
    });
    fireEvent.click(screen.getByRole('tab', { name: /Reflection/ }));
    expect(screen.getByRole('tabpanel', { name: 'Reflection' })).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: /Teaching/ }));
    expect(screen.getByLabelText(/Actual Topic Covered/)).toHaveValue('Updated classroom coverage');
  });
});
