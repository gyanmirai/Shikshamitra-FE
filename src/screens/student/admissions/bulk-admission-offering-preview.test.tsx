import type { ReactElement } from 'react';
import type { BulkAdmissionOfferingResult } from 'src/redux/student/admissions/admission-offerings-api';

import { vi, it, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, within, waitFor } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { BulkAdmissionOfferingPreview } from './bulk-admission-offering-preview';

vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden="true" /> }));
const themed = (ui: ReactElement) => (
  <ThemeProvider theme={createTheme(defaultSettings)}>{ui}</ThemeProvider>
);
const render = (ui: ReactElement) => renderWithProviders(themed(ui));

const item = {
  standardId: 'class-1',
  code: 'ADM-CLASS-1',
  isValid: true,
  canSaveInactive: true,
  canActivate: true,
  errors: [],
};
const preview = (
  items: BulkAdmissionOfferingResult['items'],
  canCommit = true
): BulkAdmissionOfferingResult => ({
  items,
  canCommit,
  createdCount: 0,
  isPreview: true,
});
const renderPreview = (result: BulkAdmissionOfferingResult | null, canCreate = true) =>
  render(
    <BulkAdmissionOfferingPreview
      preview={result}
      canCreate={canCreate}
      standardNameById={{ 'class-1': 'Class 1', 'class-2': 'Class 2' }}
    />
  );

describe('Bulk offering preview', () => {
  it('shows the preview table directly below the shared card header', () => {
    renderPreview(preview([item]));
    expect(
      screen.getByRole('heading', { name: 'Preview Offerings' }).closest('section')
    ).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Preview Offerings information' })).toBeVisible();
    ['1 Class', '1 Offering', 'General', 'Inquiry First'].forEach((text) => {
      expect(screen.queryByText(text)).not.toBeInTheDocument();
    });
    expect(screen.queryByText(/Initial status:/)).not.toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Offerings to Create table' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent?.trim())
    ).toEqual(['Class', 'Offering Code', 'Status']);
    const row = within(table).getByRole('row', { name: /Class 1/ });
    expect(within(row).getByRole('rowheader', { name: 'Class 1' })).toBeVisible();
    expect(within(row).getByRole('cell', { name: 'ADM-CLASS-1' })).toBeVisible();
    expect(within(row).getByRole('cell', { name: 'Ready to Create' })).toHaveClass(
      'MuiTableCell-alignCenter'
    );
    expect(within(table).getByRole('columnheader', { name: 'Status' })).toHaveClass(
      'MuiTableCell-alignCenter'
    );
    expect(screen.queryByText('After Creation')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('shows each class in the table without batch count labels', () => {
    renderPreview(preview([item, { ...item, standardId: 'class-2', code: 'ADM-CLASS-2' }]));

    const table = within(screen.getByRole('table', { name: 'Offerings to Create table' }));
    expect(table.getByRole('rowheader', { name: 'Class 1' })).toBeVisible();
    expect(table.getByRole('rowheader', { name: 'Class 2' })).toBeVisible();
    expect(screen.queryByText('2 Classes')).not.toBeInTheDocument();
    expect(screen.queryByText('2 Offerings')).not.toBeInTheDocument();
  });

  it('shows each blocked class issue once in its own row instead of a repeated warning paragraph', () => {
    const duplicate = {
      code: 'OfferingDuplicate',
      message: 'An offering already exists for this class and cycle.',
    };
    renderPreview(
      preview(
        [
          { ...item, canSaveInactive: false, canActivate: false, errors: [duplicate, duplicate] },
          { ...item, standardId: 'class-2', code: 'ADM-CLASS-2' },
        ],
        false
      ),
      false
    );
    expect(screen.getByText('1 of 2 classes need changes')).toBeVisible();
    expect(screen.queryByText(/Initial status:/)).not.toBeInTheDocument();
    const row = screen.getByText('Class 1').closest('tr')!;
    expect(within(row).getAllByText(duplicate.message)).toHaveLength(1);
    expect(within(row).getByText('Cannot Create')).toBeVisible();
    expect(screen.getByText('Resolve the class issues before creating offerings.')).toBeVisible();
  });

  it('omits missing-selection reminders and preserves inactive readiness status', () => {
    renderPreview(
      preview([
        {
          ...item,
          canActivate: false,
          errors: [
            { code: 'WorkflowRequired', message: 'Select a published workflow before activation.' },
            { code: 'InquiryFormMissing', message: 'Select an inquiry form before activation.' },
            { code: 'ApplicationFormMissing', message: 'Select a registration form in the workflow.' },
          ],
        },
      ])
    );
    expect(screen.getByText('Ready to Create')).toBeVisible();
    expect(screen.queryByText(/configuration needs attention before activation/)).not.toBeInTheDocument();
    expect(screen.queryByText('Configuration Checks')).not.toBeInTheDocument();
    expect(screen.queryByText(/Select (a|an) (published workflow|inquiry form|registration form)/)).not.toBeInTheDocument();
  });

  it('shows common configuration issues once while keeping duplicate issues attached to each class', () => {
    const errors = [
      { code: 'ApplicationFormMissing', message: 'Select a registration form in the workflow.' },
      { code: 'OfferingDuplicate', message: 'An offering already exists for this class.' },
    ];
    renderPreview(
      preview(
        [
          { ...item, canSaveInactive: false, errors },
          { ...item, standardId: 'class-2', canSaveInactive: false, errors },
        ],
        false
      ),
      false
    );
    expect(screen.getAllByText(/Select a registration form in the workflow\./)).toHaveLength(1);
    expect(screen.getByText('Configuration Checks')).toBeVisible();
    expect(screen.getByText('Published Workflow')).toBeVisible();
    expect(screen.getAllByText('An offering already exists for this class.')).toHaveLength(2);
  });

  it('explains missing preview and provides a correction path', () => {
    renderPreview(null, false);
    expect(
      screen.getByText('Go Back and select at least one Class', { exact: false })
    ).toBeVisible();
  });

  it('does not show raw class IDs or a false readiness message for an invalid response', () => {
    renderPreview(
      preview(
        [{ ...item, standardId: 'unknown-private-id', canSaveInactive: false, errors: [] }],
        false
      ),
      false
    );
    expect(screen.getByText('Selected Class')).toBeVisible();
    expect(screen.queryByText('unknown-private-id')).not.toBeInTheDocument();
    expect(screen.getByText(/could not be validated/)).toBeVisible();
  });

  it('keeps inquiry feedback beneath its configuration label, not in the class issue list', () => {
    renderPreview(
      preview(
        [
          {
            ...item,
            canSaveInactive: false,
            canActivate: false,
            errors: [
              { code: 'InquiryFormNotPublished', message: 'The selected Inquiry form is no longer published.' },
              { code: 'Duplicate', message: 'An offering already exists for this class.' },
            ],
          },
        ],
        false
      ),
      false
    );
    const inquiry = screen.getByText('Inquiry Form').parentElement!;
    expect(
      within(inquiry).getByText('The selected Inquiry form is no longer published.')
    ).toBeVisible();
    const row = screen.getByText('Class 1').closest('tr')!;
    expect(within(row).queryByText(/selected Inquiry form/)).not.toBeInTheDocument();
    expect(within(row).getByText('An offering already exists for this class.')).toBeVisible();
  });

  it('preserves unknown backend issues and deduplicates shared ones', () => {
    const errors = [{ code: 'NewBackendRule', message: 'Review this new server rule.' }];
    renderPreview(
      preview(
        [
          { ...item, canSaveInactive: false, errors },
          { ...item, standardId: 'class-2', canSaveInactive: false, errors },
        ],
        false
      ),
      false
    );
    expect(screen.getAllByText('Review this new server rule.')).toHaveLength(1);
    expect(screen.getByText('Other Checks')).toBeVisible();
  });

  it('provides an icon-only edit action and disables it during a request', async () => {
    const onEdit = vi.fn();
    const props = { preview: preview([item]), canCreate: true, standardNameById: {}, onEdit };
    const view = render(<BulkAdmissionOfferingPreview {...props} />);
    const edit = screen.getByRole('button', { name: 'Edit offering configuration' });
    expect(edit).toHaveTextContent(/^$/);
    await userEvent.setup().click(edit);
    expect(onEdit).toHaveBeenCalledOnce();
    view.rerender(themed(<BulkAdmissionOfferingPreview {...props} busy />));
    expect(edit).toBeDisabled();
  });

  it('collapses and expands the preview by keyboard while keeping the edit action available', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    render(
      <BulkAdmissionOfferingPreview
        preview={preview([item])}
        canCreate
        standardNameById={{ 'class-1': 'Class 1' }}
        onEdit={onEdit}
      />
    );
    const toggle = screen.getByRole('button', { name: 'Collapse Preview Offerings' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    toggle.focus();
    await user.keyboard('{Enter}');
    expect(toggle).toHaveAccessibleName('Expand Preview Offerings');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(screen.queryByRole('table')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Edit offering configuration' })).toBeVisible();
    await user.keyboard(' ');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('rowheader', { name: 'Class 1' })).toBeVisible();
    expect(onEdit).not.toHaveBeenCalled();
  });

  it('reveals new class issues when validation refreshes a collapsed preview', async () => {
    const user = userEvent.setup();
    const { rerender } = renderPreview(preview([item]));
    await user.click(screen.getByRole('button', { name: 'Collapse Preview Offerings' }));
    await waitFor(() => expect(screen.queryByRole('table')).not.toBeInTheDocument());

    rerender(
      themed(
        <BulkAdmissionOfferingPreview
          preview={preview(
            [
              {
                ...item,
                canSaveInactive: false,
                errors: [
                  { code: 'OfferingDuplicate', message: 'An offering now exists for this class.' },
                ],
              },
            ],
            false
          )}
          canCreate={false}
          standardNameById={{ 'class-1': 'Class 1' }}
        />
      )
    );
    expect(screen.getByRole('button', { name: 'Collapse Preview Offerings' })).toBeVisible();
    expect(screen.getByText('An offering now exists for this class.')).toBeVisible();
  });

  it('keeps the whole batch visible in a compact review table without pagination or utilities', () => {
    renderPreview(
      preview(
        Array.from({ length: 15 }, (_, index) => ({
          ...item,
          standardId: `class-${index + 1}`,
          code: `ADM-CLASS-${index + 1}`,
        }))
      )
    );
    const table = screen.getByRole('table', { name: 'Offerings to Create table' });
    expect(within(table).getAllByRole('row')).toHaveLength(16);
    expect(within(table).getByText('ADM-CLASS-15')).toBeVisible();
    expect(screen.queryByRole('textbox', { name: /Search/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Rows per page:')).not.toBeInTheDocument();
  });
});
