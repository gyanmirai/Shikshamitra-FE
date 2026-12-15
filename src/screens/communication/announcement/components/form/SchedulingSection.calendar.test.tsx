import { Formik } from 'formik';
import { vi, it, expect } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import SchedulingSection from './SchedulingSection';

it.each([0, 1])('limits the year list in announcement calendar %i', async (pickerIndex) => {
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Formik initialValues={{ startDate: null, endDate: null }} onSubmit={vi.fn()}>
        <SchedulingSection academicYear={{ startDate: '2030-04-01', endDate: '2031-03-31' }} />
      </Formik>
    </LocalizationProvider>
  );

  fireEvent.click(screen.getAllByRole('button', { name: /choose date/i })[pickerIndex]);
  fireEvent.click(await screen.findByRole('button', { name: /switch to year view/i }));

  const years = await screen.findByRole('radiogroup');
  expect(
    within(years)
      .getAllByRole('radio')
      .map((year) => year.textContent)
  ).toEqual(['2030', '2031']);
});
