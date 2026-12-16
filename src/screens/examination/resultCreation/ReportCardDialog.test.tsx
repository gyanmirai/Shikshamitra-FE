import type { ReportCardPilotResponse } from 'src/redux/academicAPI/ExaminationApi/ResultApi/reportCardPilotApi';

import { renderWithProviders } from 'src/test/test-utils';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';

import { ReportCardDialog } from './ReportCardDialog';

const fixture = vi.hoisted(() => ({ demo: vi.fn(), preview: vi.fn(), publish: vi.fn() }));

vi.mock('src/redux/academicAPI/ExaminationApi/ResultApi/reportCardPilotApi', () => ({
  useGetReportCardDemoQuery: fixture.demo,
  usePreviewReportCardMutation: () => [fixture.preview, { isLoading: false }],
  usePublishReportCardMutation: () => [fixture.publish, { isLoading: false }],
}));

const scope = { examId: 'exam-1', divisionId: 'division-2', studentId: 'student-3' };
const preview: ReportCardPilotResponse = {
  card: {
    templateVersion: '1',
    schoolName: 'Sample School',
    studentName: 'Sample Learner',
    className: 'Class 8',
    divisionName: 'A',
    termName: 'Term 1',
    totalMarks: 100,
    obtainedMarks: 85,
    percentage: 85,
    grade: 'A',
    result: 'Pass',
    rows: [
      {
        subject: 'Science',
        obtained: 85,
        maximum: 100,
        grade: 'A',
        status: 'Pass',
        components: ['Physics', 'Chemistry', 'Biology'],
        componentRows: [
          {
            subject: 'Physics',
            obtained: 25,
            maximum: 30,
            grade: 'A',
            status: 'Pass',
            components: [],
          },
          {
            subject: 'Chemistry',
            obtained: 29,
            maximum: 35,
            grade: 'A',
            status: 'Pass',
            components: [],
          },
          {
            subject: 'Biology',
            obtained: 31,
            maximum: 35,
            grade: 'A',
            status: 'Pass',
            components: [],
          },
        ],
      },
    ],
    remarks: null,
  },
  publishedAt: null,
  canPublish: true,
  previewToken: 'initial-token',
  blockers: [],
};

describe('ReportCardDialog', () => {
  beforeEach(() => vi.resetAllMocks());

  it('displays the grouped sample without exposing draft or publication actions', () => {
    fixture.demo.mockReturnValue({ data: { ...preview, canPublish: false, previewToken: null } });
    renderWithProviders(<ReportCardDialog mode="demo" onClose={vi.fn()} />);

    expect(screen.getByText('Demo preview')).toBeVisible();
    expect(screen.getByText('Sample Learner')).toBeVisible();
    const science = screen.getByRole('row', { name: /science/i });
    expect(science).toHaveTextContent('85 / 100');
    expect(screen.getByRole('row', { name: /physics/i })).toHaveTextContent('25 / 30');
    expect(screen.getByRole('row', { name: /chemistry/i })).toHaveTextContent('29 / 35');
    expect(screen.getByRole('row', { name: /biology/i })).toHaveTextContent('31 / 35');
    expect(screen.queryByRole('textbox', { name: /remarks/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /publish/i })).not.toBeInTheDocument();
    expect(fixture.preview).not.toHaveBeenCalled();
  });

  it('shows server blockers and allows remarks while publication is disabled', async () => {
    fixture.demo.mockReturnValue({});
    const blocker =
      'The paper totals differ from the stored result. Review the result before publishing this card.';
    fixture.preview.mockReturnValueOnce({
      unwrap: async () => ({
        ...preview,
        canPublish: false,
        previewToken: null,
        blockers: [blocker],
      }),
      abort: vi.fn(),
    });
    renderWithProviders(
      <ReportCardDialog mode="student" scope={scope} canPublish onClose={vi.fn()} />
    );

    expect(await screen.findByText(blocker)).toBeVisible();
    expect(screen.getByRole('textbox', { name: /remarks/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Publish report card' })).toBeDisabled();
  });

  it('requires a preview token for current remarks and renders the published snapshot', async () => {
    fixture.demo.mockReturnValue({});
    fixture.preview.mockReturnValueOnce({ unwrap: async () => preview, abort: vi.fn() });
    fixture.preview.mockReturnValueOnce({
      unwrap: async () => ({
        ...preview,
        card: { ...preview.card, remarks: 'Strong progress' },
        previewToken: 'updated-token',
      }),
    });
    fixture.publish.mockReturnValue({
      unwrap: async () => ({
        ...preview,
        card: { ...preview.card, remarks: 'Strong progress', studentName: 'Published Learner' },
        publishedAt: '2026-12-11T00:00:00.000Z',
        canPublish: false,
        previewToken: null,
      }),
    });
    renderWithProviders(
      <ReportCardDialog mode="student" scope={scope} canPublish onClose={vi.fn()} />
    );

    const remarks = await screen.findByRole('textbox', { name: /remarks/i });
    expect(fixture.preview).toHaveBeenCalledWith(scope);
    const publish = screen.getByRole('button', { name: 'Publish report card' });
    const print = screen.getByRole('button', { name: 'Print report card' });
    expect(publish).toBeEnabled();
    fireEvent.change(remarks, { target: { value: 'Strong progress' } });
    expect(publish).toBeDisabled();
    expect(print).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh preview' }));

    await waitFor(() => expect(publish).toBeEnabled());
    expect(print).toBeEnabled();
    expect(fixture.preview).toHaveBeenLastCalledWith({ ...scope, remarks: 'Strong progress' });
    expect(
      within(screen.getByRole('region', { name: 'Report card document' })).getByText(
        'Strong progress'
      )
    ).toBeVisible();
    fireEvent.click(publish);
    expect(fixture.publish).not.toHaveBeenCalled();
    const confirmation = screen.getByRole('dialog', { name: 'Publish Report Card?' });
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Publish report card' }));

    expect(await screen.findByText('Published Learner')).toBeVisible();
    expect(screen.getByText('Published report card')).toBeVisible();
    expect(fixture.publish).toHaveBeenCalledWith({
      ...scope,
      remarks: 'Strong progress',
      previewToken: 'updated-token',
    });
    expect(screen.queryByRole('textbox', { name: /remarks/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish report card' })).not.toBeInTheDocument();
  });

  it('keeps remarks and requires review of the refreshed card after a publication conflict', async () => {
    const remarks = 'Keep the lab notes.';
    const reviewed = { ...preview, card: { ...preview.card, remarks }, previewToken: 'reviewed-token' };
    fixture.demo.mockReturnValue({});
    fixture.preview.mockReturnValueOnce({ unwrap: async () => preview, abort: vi.fn() });
    fixture.preview.mockReturnValueOnce({ unwrap: async () => reviewed });
    fixture.preview.mockReturnValueOnce({
      unwrap: async () => ({
        ...reviewed,
        card: { ...reviewed.card, rows: [{ ...reviewed.card.rows[0], subject: 'Lab Sciences' }] },
        previewToken: 'current-template-token',
      }),
    });
    fixture.publish.mockReturnValueOnce({
      unwrap: async () => Promise.reject(Object.assign(new Error('Concurrency conflict'), { status: 409 })),
    });

    renderWithProviders(
      <ReportCardDialog mode="student" scope={scope} canPublish onClose={vi.fn()} />
    );

    const field = await screen.findByRole('textbox', { name: /remarks/i });
    fireEvent.change(field, { target: { value: remarks } });
    const refresh = screen.getByRole('button', { name: 'Refresh preview' });
    fireEvent.click(refresh);
    const publish = screen.getByRole('button', { name: 'Publish report card' });
    await waitFor(() => expect(publish).toBeEnabled());
    fireEvent.click(publish);
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Publish Report Card?' }))
      .getByRole('button', { name: 'Publish report card' }));

    expect(await screen.findByText('The report card changed. Refresh the preview and review it before publishing.'))
      .toBeVisible();
    expect(field).toHaveValue(remarks);
    expect(publish).toBeDisabled();
    fireEvent.click(refresh);
    expect(await screen.findByRole('row', { name: /lab sciences/i })).toBeVisible();
    expect(publish).toBeEnabled();
    expect(fixture.preview).toHaveBeenLastCalledWith({ ...scope, remarks });
    expect(fixture.publish).toHaveBeenCalledTimes(1);
  }, 20_000);
});
