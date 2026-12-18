import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import { Formik } from 'formik';
import { vi, it, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';

import SchedulingSection from './SchedulingSection';

vi.mock('@mui/x-date-pickers', () => ({
  renderTimeViewClock: vi.fn(),
  DateTimePicker: ({
    label,
    format,
    viewRenderers,
    minDateTime,
    maxDateTime,
    disabled,
  }: {
    label: string;
    format?: string;
    viewRenderers?: { hours?: unknown; minutes?: unknown };
    minDateTime?: Dayjs;
    maxDateTime?: Dayjs;
    disabled?: boolean;
  }) => (
    <input
      aria-label={label}
      disabled={disabled}
      data-format={format}
      data-clock={Boolean(viewRenderers?.hours && viewRenderers.minutes)}
      data-min={minDateTime?.format('YYYY-MM-DD HH:mm')}
      data-max={maxDateTime?.format('YYYY-MM-DD HH:mm')}
    />
  ),
}));

describe('announcement timing pickers', () => {
  const year = { startDate: '2030-04-01T00:00:00Z', endDate: '2031-03-31T00:00:00Z' };

  it('starts the publish clock at the current school minute and the due clock one minute later', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2030-04-04T19:07:42Z'));
    try {
      render(
        <Formik initialValues={{ startDate: null, endDate: null }} onSubmit={vi.fn()}>
          <SchedulingSection academicYear={year} />
        </Formik>
      );

      ['Publish date and time', 'Due date and time'].forEach((label, index) => {
        const field = screen.getByRole('textbox', { name: label });
        expect(field).toHaveAttribute(
          'data-min',
          index === 0 ? '2030-04-05 00:37' : '2030-04-05 00:38'
        );
        expect(field).toHaveAttribute('data-format', 'DD/MM/YYYY h:mm a');
        expect(field).toHaveAttribute('data-clock', 'true');
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('limits both picker calendars to the saved academic year', () => {
    render(
      <Formik initialValues={{ startDate: null, endDate: null }} onSubmit={vi.fn()}>
        <SchedulingSection academicYear={year} />
      </Formik>
    );

    ['Publish date and time', 'Due date and time'].forEach((label) => {
      const field = screen.getByRole('textbox', { name: label });
      expect(field).toHaveAttribute('data-min', '2030-04-01 00:00');
      expect(field).toHaveAttribute('data-max', '2031-03-31 23:59');
    });
  });

  it('allows due times starting in the minute after publication', () => {
    render(
      <Formik
        initialValues={{ startDate: dayjs('2030-04-03T09:15:00+05:30'), endDate: null }}
        onSubmit={vi.fn()}
      >
        <SchedulingSection academicYear={year} />
      </Formik>
    );

    expect(screen.getByRole('textbox', { name: 'Due date and time' })).toHaveAttribute(
      'data-min',
      '2030-04-03 09:16'
    );
  });

  it('disables both pickers while academic-year dates are unavailable', () => {
    render(
      <Formik initialValues={{ startDate: null, endDate: null }} onSubmit={vi.fn()}>
        <SchedulingSection />
      </Formik>
    );

    expect(screen.getByRole('textbox', { name: 'Publish date and time' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Due date and time' })).toBeDisabled();
  });
});
