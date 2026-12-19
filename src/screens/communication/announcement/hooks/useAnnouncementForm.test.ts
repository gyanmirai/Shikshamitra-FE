import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { createAutoAudience } from '../audienceSelection';
import { useAnnouncementForm } from './useAnnouncementForm';

const { add, update, schedule, upload } = vi.hoisted(() => ({
  add: vi.fn(),
  update: vi.fn(),
  schedule: vi.fn(),
  upload: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useSelector: () => ({
    currentYear: { id: 'year', startDate: '2000-01-01', endDate: '2100-12-31' },
  }),
}));
vi.mock('src/redux/year/yearApi', () => ({ useGetYearByIdQuery: () => ({}) }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation }: { currentQueryAndMutation: () => unknown }) =>
    currentQueryAndMutation(),
}));
vi.mock('src/redux/communication/announcement/schoolWiseAnnouncement', () => ({
  useAddAnnouncementMutation: () => [add, { isLoading: false }],
  useUpdateAnnouncementMutation: () => [update, { isLoading: false }],
  useScheduleAnnouncementMutation: () => [schedule, { isLoading: false }],
  useUploadAnnouncementAttachmentMutation: () => [upload, { isLoading: false }],
}));

beforeEach(() => {
  vi.clearAllMocks();
  upload.mockImplementation((file: File) => ({
    unwrap: async () => `/api/files/${file.name}`,
  }));
  add.mockReturnValue({ unwrap: async () => ({ id: 'draft-id' }) });
  update.mockReturnValue({ unwrap: async () => ({ id: 'draft-id' }) });
  schedule.mockReturnValue({
    unwrap: async () => ({ announcementStatus: 'Scheduled' }),
  });
});

it('blocks an incomplete publication while allowing the same values to be saved as a draft', async () => {
  const { result } = renderHook(() =>
    useAnnouncementForm({ initialValues: null, onClose: vi.fn() })
  );
  const now = new Date();
  await act(async () => {
    await result.current.formik.setValues({
      ...result.current.formik.values,
      title: 'Assembly',
      startDate: now.toISOString(),
    });
  });

  await act(async () => {
    await result.current.submit('schedule');
  });
  expect(result.current.formik.errors.description).toBe('Enter an announcement message');
  expect(result.current.confirmSchedule).toBe(false);
  expect(add).not.toHaveBeenCalled();

  await act(async () => {
    await result.current.submit('draft');
  });
  expect(add).toHaveBeenCalledOnce();
  expect(new Date(add.mock.calls[0][0].data.startDate)).toEqual(now);
  expect(schedule).not.toHaveBeenCalled();
});

it('includes selected staff role IDs in the auto audience payload', async () => {
  const { result } = renderHook(() =>
    useAnnouncementForm({ initialValues: null, onClose: vi.fn() })
  );
  await act(async () => {
    await result.current.formik.setValues({
      ...result.current.formik.values,
      title: 'Staff announcement',
      audienceMode: 'AutoGroup',
      autoGroup: {
        ...createAutoAudience(),
        roles: ['Staff'],
        staffRoleIds: ['teacher-role', 'principal-role'],
      },
    });
  });

  await act(async () => result.current.submit('draft'));

  expect(add.mock.calls[0][0].data.autoGroup.staffRoleIds).toEqual([
    'teacher-role',
    'principal-role',
  ]);
});

it('retains existing documents and retries only failed uploads before saving the draft', async () => {
  const { result } = renderHook(() =>
    useAnnouncementForm({ initialValues: null, onClose: vi.fn() })
  );
  const saved = { name: 'Existing.pdf', url: '/api/files/existing.pdf' };
  const first = new File(['guidelines'], 'Guidelines.pdf', { type: 'application/pdf' });
  const second = new File(['schedule'], 'Schedule.pdf', { type: 'application/pdf' });
  upload.mockReturnValueOnce({ unwrap: async () => '/api/files/Guidelines.pdf' });
  upload.mockReturnValueOnce({ unwrap: async () => { throw new Error('Upload failed'); } });

  await act(async () => {
    await result.current.formik.setValues({
      ...result.current.formik.values,
      title: 'Assembly',
      attachment: [saved.url, first, second],
      attachments: [saved],
    });
  });
  await act(async () => result.current.submit('draft'));
  expect(add).not.toHaveBeenCalled();

  await act(async () => result.current.submit('draft'));
  expect(upload.mock.calls).toEqual([[first], [second], [second]]);
  expect(add.mock.calls[0][0].data.attachments).toEqual([
    saved,
    { name: first.name, url: '/api/files/Guidelines.pdf', contentType: first.type, sizeInBytes: first.size },
    { name: second.name, url: '/api/files/Schedule.pdf', contentType: second.type, sizeInBytes: second.size },
  ]);
});

it('waits for scheduling confirmation and reuses the saved draft after scheduling fails', async () => {
  const onClose = vi.fn();
  const publishAt = new Date(Date.now() + 600_000);
  const dueAt = new Date(Date.now() + 1_200_000);
  const { result } = renderHook(() => useAnnouncementForm({ initialValues: null, onClose }));
  await act(async () => {
    await result.current.formik.setValues({
      ...result.current.formik.values,
      title: 'Assembly',
      description: '<p>Meet in the hall.</p>',
      type: [{ id: 'general', announcementType: 'General', description: '' }],
      priority: 1,
      audienceMode: 'AutoGroup',
      autoGroup: { ...createAutoAudience(), roles: ['Students'] },
      notification_preferences: ['In-App'],
      isAllowAcknoledgement: true,
      startDate: publishAt.toISOString(),
      endDate: dueAt.toISOString(),
    });
  });

  await act(async () => {
    await result.current.submit('schedule');
  });
  expect(result.current.confirmSchedule).toBe(true);
  expect(add).not.toHaveBeenCalled();

  const delivery = Promise.withResolvers<never>();
  schedule.mockReturnValueOnce({ unwrap: () => delivery.promise });
  let submission: Promise<void> | undefined;
  await act(async () => {
    submission = result.current.submit('schedule', true);
  });
  expect(result.current.confirmSchedule).toBe(true);
  expect(result.current.isSubmitting).toBe(true);
  await act(async () => {
    delivery.reject({ data: { detail: 'Delivery provider unavailable.' } });
    await submission;
  });
  expect(result.current.formik.status.submissionError).toBe(
    'Draft saved. Delivery provider unavailable.'
  );
  expect(result.current.confirmSchedule).toBe(false);
  expect(onClose).not.toHaveBeenCalled();

  await act(async () => {
    await result.current.submit('schedule', true);
  });
  expect(add).toHaveBeenCalledOnce();
  expect(add.mock.calls[0][0].data.importance_level).toBe('Urgent');
  expect(add.mock.calls[0][0].data.requiresAcknowledgement).toBe(false);
  expect(add.mock.calls[0][0].data).not.toHaveProperty('priorityId');
  expect(update).toHaveBeenCalledWith(expect.objectContaining({ id: 'draft-id' }));
  const { startDate, endDate } = add.mock.calls[0][0].data;
  expect(startDate).toMatch(/\+05:30$/);
  expect(new Date(startDate)).toEqual(publishAt);
  expect(new Date(endDate)).toEqual(dueAt);
  expect(schedule).toHaveBeenLastCalledWith({ id: 'draft-id', academicYearId: 'year' });
  expect(onClose).toHaveBeenCalledWith({ announcementStatus: 'Scheduled' }, true);
});
