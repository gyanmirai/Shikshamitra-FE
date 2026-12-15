import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import { Formik } from 'formik';
import { vi, it, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';

import SchedulingSection from './SchedulingSection';

vi.mock('@mui/x-date-pickers', () => ({
  DateTimePicker: ({
    label,
    minDateTime,
    maxDateTime,
    disabled,
  }: {
    label: string;
    minDateTime?: Dayjs;
    maxDateTime?: Dayjs;
    disabled?: boolean;
  }) => (
    <input
      aria-label={label}
      disabled={disabled}
      data-min={minDateTime?.format('YYYY-MM-DD HH:mm')}
      data-max={maxDateTime?.format('YYYY-MM-DD HH:mm')}
    />
  ),
}));

describe('announcement timing pickers', () => {
  const year = { startDate: '2030-04-01T00:00:00Z', endDate: '2031-03-31T00:00:00Z' };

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
