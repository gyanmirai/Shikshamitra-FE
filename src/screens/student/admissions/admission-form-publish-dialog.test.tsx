import type { AdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import { it, vi, expect, describe } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { AdmissionFormPublishDialog } from './admission-form-publish-dialog';

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-testid={icon} />,
}));
vi.mock('src/redux/student/admissions/admission-forms-api', () => ({
  useGetAdmissionFormUsageQuery: () => ({
    data: { offeringCount: 0, applicationCount: 0 },
    isError: false,
  }),
}));

const props = () => ({
  form: { id: 'draft', name: 'Admission inquiry', version: 1 } as AdmissionForm,
  publishing: false,
  onClose: vi.fn(),
  onPublish: vi.fn(),
});

describe('Admission form publish confirmation', () => {
  it('shows the standard publish confirmation and its consequence', () => {
    const callbacks = props();
    render(<AdmissionFormPublishDialog {...callbacks} />);

    expect(screen.getByRole('dialog', { name: 'Publish Form?' })).toBeVisible();
    expect(screen.getByTestId('CheckCircleIcon')).toHaveClass('MuiSvgIcon-colorSuccess');
    expect(screen.queryByTestId('WarningAmberIcon')).not.toBeInTheDocument();
    expect(screen.queryByTestId('InfoIcon')).not.toBeInTheDocument();
    expect(screen.queryByTestId('ErrorIcon')).not.toBeInTheDocument();
    const publishButton = screen.getByRole('button', { name: 'Publish' });
    expect(publishButton).toContainElement(screen.getByTestId('mdi:publish'));
    expect(
      screen.getByText(/Version 1 will become available for new admission offerings/)
    ).toBeVisible();
    expect(screen.getByText(/Later edits will open in a draft for review/)).toBeVisible();
    fireEvent.click(publishButton);
    expect(callbacks.onPublish).toHaveBeenCalledOnce();
  });

  it('locks confirmation while the publish action is processing', () => {
    const callbacks = { ...props(), publishing: true };
    render(<AdmissionFormPublishDialog {...callbacks} />);

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    const publish = screen.getByRole('button', { name: 'Publish' });
    expect(publish).toBeDisabled();
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
    expect(publish).toContainElement(screen.getByRole('progressbar'));
    expect(screen.queryByText(/Checking every field/)).not.toBeInTheDocument();
    expect(screen.getByText(/Version 1 will become available/)).toBeVisible();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    expect(callbacks.onClose).not.toHaveBeenCalled();
  });

});
