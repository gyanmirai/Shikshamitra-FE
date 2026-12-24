import { it, vi, expect, afterEach } from 'vitest';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';

import PublicEmployeeApplicationScreen from './index';

// Exercise real family validation without requiring personal details for this navigation case.
vi.mock('./validation', async (original) => {
  const validation = await original<typeof import('./validation')>();
  return {
    ...validation,
    employeeApplicationValidationSchema: validation.employeeApplicationValidationSchema.pick([
      'familyInfo',
    ]),
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('stops a forward jump at a previously visited step that became invalid', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ canSubmit: true })));
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <PublicEmployeeApplicationScreen token="synthetic" />
    </LocalizationProvider>
  );
  const button = (name: string) => screen.getByRole('button', { name });
  fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
  await screen.findByTestId('employee-application-step-family');
  fireEvent.click(button('Next'));
  await waitFor(() => expect(button('Additional Details')).toBeEnabled());
  fireEvent.click(button('Family Information'));
  fireEvent.change(screen.getAllByLabelText('Occupation')[0], { target: { value: 'Teacher' } });
  fireEvent.click(button('Back'));
  fireEvent.click(button('Additional Details'));
  await waitFor(() =>
    expect(document.activeElement).toHaveAttribute('name', 'familyInfo.fatherDetails.name')
  );
  expect(button('Family Information')).toHaveAttribute('aria-current', 'step');
}, 15000);
