import type { CreateUpdateAdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import { Formik } from 'formik';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import { changeNewFormInheritance } from '../inquiry-default-fields';
import { getBlankAdmissionFormInitialValues } from '../form-dialog-model';
import {
  InheritedFieldDrawer,
  FormInheritancePanel,
  InheritedFieldSettings,
} from './form-inheritance-panel';

vi.mock('src/components/iconify', () => ({ Iconify: () => <svg aria-hidden="true" /> }));
const inheritanceContext = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('../hooks/use-form-inheritance', () => ({
  useFormInheritance: () => inheritanceContext.value,
}));
beforeEach(() => {
  inheritanceContext.value = null;
});
const inherited = {
  id: 'dob',
  code: 'DOB',
  label: 'DOB',
  fieldType: 5 as const,
  bindingType: 0 as const,
  bindingKey: 'Applicant.DateOfBirth',
  required: false,
  readOnly: false,
  displayOrder: 0,
  inheritedFrom: {
    inquiryFormDefinitionId: 'inquiry-b',
    sourceFieldCode: 'BIRTH',
    fieldIdentity: 'system:applicant.dateofbirth',
    sourceRequired: false,
    sourceReadOnly: false,
  },
};

function ReusePanel({
  enabled = false,
  failed = false,
  approved = false,
  expandWhenEnabled = true,
  compact = false,
}: {
  enabled?: boolean;
  failed?: boolean;
  approved?: boolean;
  expandWhenEnabled?: boolean;
  compact?: boolean;
}) {
  const initial = getBlankAdmissionFormInitialValues(1);
  if (approved) {
    initial.inheritance = {
      enabled: true,
      sources: [
        {
          inquiryFormDefinitionId: 'source-1',
          requiredFieldIdentities: [],
          fieldMappings: [],
          layouts: [],
        },
      ],
    };
  }
  return (
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <Formik initialValues={initial} onSubmit={() => undefined}>
        {(formik) => {
          inheritanceContext.value = {
            formik,
            enabled: formik.values.inheritance?.enabled ?? enabled,
            setEnabled: (next: boolean) =>
              formik.setValues(changeNewFormInheritance(formik.values, next)),
            sourceId: null,
            selectSource: vi.fn(),
            canViewSources: false,
            connected: [],
            loading: false,
            connectionsFailed: failed,
            fetchSources: async () => ({ data: [], hasMore: false }),
            refresh: vi.fn(),
          };
          return (
            <>
              <FormInheritancePanel compact={compact} expandWhenEnabled={expandWhenEnabled} />
              <output data-testid="reuse-draft">{JSON.stringify(formik.values)}</output>
            </>
          );
        }}
      </Formik>
    </ThemeProvider>
  );
}

it('starts unused Inquiry reuse collapsed and toggles disclosure without changing the form', async () => {
  render(<ReusePanel />);
  const original = screen.getByTestId('reuse-draft').textContent;
  expect(screen.queryByRole('switch', { name: 'Include in Registration' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Expand Reuse Inquiry Questions' }));
  expect(screen.getByRole('switch', { name: 'Include in Registration' })).not.toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Collapse Reuse Inquiry Questions' }));
  await waitFor(() =>
    expect(
      screen.queryByRole('switch', { name: 'Include in Registration' })
    ).not.toBeInTheDocument()
  );
  expect(screen.getByTestId('reuse-draft').textContent).toBe(original);
});

it('keeps Review reuse controls reachable when reuse is turned off', () => {
  render(<ReusePanel approved compact />);
  expect(screen.queryByRole('button', { name: /Collapse Reuse Inquiry Questions/i })).toBeNull();
  const toggle = screen.getByRole('switch', { name: 'Include in Registration' });
  expect(screen.getByRole('combobox', { name: 'Preview Inquiry form' })).toBeVisible();
  fireEvent.click(toggle);
  expect(toggle).not.toBeChecked();
  expect(screen.queryByRole('combobox', { name: 'Preview Inquiry form' })).toBeNull();
  fireEvent.click(toggle);
  expect(toggle).toBeChecked();
  expect(screen.getByRole('combobox', { name: 'Preview Inquiry form' })).toBeVisible();
  expect(
    JSON.parse(screen.getByTestId('reuse-draft').textContent!).inheritance.sources
  ).toHaveLength(1);
});

it('reopens reused Inquiry details when a new recovery error arrives', async () => {
  const view = render(<ReusePanel enabled />);
  fireEvent.click(screen.getByRole('button', { name: 'Collapse Reuse Inquiry Questions' }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: /^Check Again$/ })).not.toBeInTheDocument()
  );
  view.rerender(<ReusePanel enabled failed />);
  expect(await screen.findByRole('button', { name: /^Check Again$/ })).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent('Inquiry versions could not be loaded.');
});

it('starts enabled reuse collapsed when requested and opens automatically for a recovery error', async () => {
  const view = render(<ReusePanel enabled expandWhenEnabled={false} />);
  expect(screen.getByRole('button', { name: 'Expand Reuse Inquiry Questions' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
  view.rerender(<ReusePanel enabled failed expandWhenEnabled={false} />);
  expect(await screen.findByRole('button', { name: /^Check Again$/ })).toBeVisible();
});

it('shows recovery in compact Review without hiding the reuse controls', async () => {
  const view = render(<ReusePanel enabled compact />);
  view.rerender(<ReusePanel enabled failed compact />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Inquiry versions could not be loaded.');
  expect(screen.getByRole('button', { name: 'Check Again' })).toBeVisible();
  const toggle = screen.getByRole('switch', { name: 'Include in Registration' });
  expect(toggle).toBeEnabled();
  fireEvent.click(toggle);
  expect(toggle).not.toBeChecked();
});

it('turns reuse off and back on in a draft while retaining its approved Inquiry version', () => {
  render(<ReusePanel approved />);
  const toggle = screen.getByRole('switch', { name: 'Include in Registration' });
  expect(toggle).toBeEnabled();
  fireEvent.click(toggle);
  expect(toggle).not.toBeChecked();
  expect(JSON.parse(screen.getByTestId('reuse-draft').textContent!).inheritance).toMatchObject({
    enabled: false,
    useRegistrationSteps: true,
    sources: [{ inquiryFormDefinitionId: 'source-1' }],
  });
  expect(screen.queryByRole('combobox', { name: 'Preview Inquiry form' })).toBeNull();
  fireEvent.click(toggle);
  expect(toggle).toBeChecked();
  expect(
    JSON.parse(screen.getByTestId('reuse-draft').textContent!).inheritance.sources
  ).toHaveLength(1);
});

function setup(
  sourceRequired = false,
  registrationRequired = false,
  approved = true,
  custom = false,
  reference = false
) {
  const field = {
    ...inherited,
    required: sourceRequired,
    ...(custom ? { bindingType: 1 as const, bindingKey: undefined } : {}),
    ...(reference
      ? { label: 'Student name', bindingKey: 'Applicant.Name', required: false, readOnly: true }
      : {}),
  };
  const initialValues: CreateUpdateAdmissionForm = {
    ...getBlankAdmissionFormInitialValues(1),
    inheritance: {
      enabled: true,
      sources: approved
        ? [
            {
              inquiryFormDefinitionId: 'inquiry-b',
              requiredFieldIdentities: [],
              fieldMappings: [],
              layouts: [],
            },
          ]
        : [],
    },
  };
  if (registrationRequired || custom)
    initialValues.sections[0].fields = [
      { ...field, inheritedFrom: undefined, required: registrationRequired },
    ];
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <Formik initialValues={initialValues} onSubmit={() => undefined}>
        {(formik) => (
          <>
            <InheritedFieldSettings
              formik={formik}
              field={{
                ...field,
                inheritedFrom: { ...inherited.inheritedFrom, sourceRequired },
              }}
              sourceName="Inquiry B · v3"
            />
            <output data-testid="draft">{JSON.stringify(formik.values)}</output>
          </>
        )}
      </Formik>
    </ThemeProvider>
  );
  return initialValues;
}
describe('Inherited Registration field settings', () => {
  it('shows the captured full-name reference as non-required during Registration', () => {
    setup(true, false, true, false, true);
    expect(screen.getByRole('switch', { name: 'Required During Registration' })).not.toBeChecked();
    expect(screen.getByText('The captured inquiry answer is a read-only reference.')).toBeVisible();
  });

  it('keeps connection-load recovery reachable before a source has been selected', async () => {
    const refresh = vi.fn();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <Formik initialValues={getBlankAdmissionFormInitialValues(1)} onSubmit={() => undefined}>
          {(formik) => {
            inheritanceContext.value = {
              formik,
              enabled: true,
              setEnabled: vi.fn(),
              sourceId: null,
              selectSource: vi.fn(),
              canViewSources: true,
              connected: [],
              connectionsFailed: true,
              loading: false,
              fetchSources: async () => ({ data: [], hasMore: false }),
              refresh,
            };
            return <FormInheritancePanel />;
          }}
        </Formik>
      </ThemeProvider>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Check Again' }));
    expect(refresh).toHaveBeenCalledOnce();
    expect(screen.getByRole('alert')).toHaveTextContent('Inquiry versions could not be loaded.');
  });
  it('does not implicitly allow Inquiry questions through a question match before approval', () => {
    setup(false, false, false, true);
    expect(screen.getByRole('combobox', { name: 'Same Question in Registration' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('switch', { name: 'Required During Registration' })).toBeDisabled();
    expect(screen.queryByRole('combobox', { name: 'SECTION' })).not.toBeInTheDocument();
    expect(JSON.parse(screen.getByTestId('draft').textContent!).inheritance.sources).toHaveLength(
      0
    );
  });
  it('uses one picker for exact retained versions and published forms with the approved wording', async () => {
    const selectSource = vi.fn();
    const connected = ['Inquiry A', 'Inquiry B', 'Inquiry C', 'Archived Inquiry D'].map(
      (name, index) => ({
        inquiryFormDefinitionId: `source-${index}`,
        name,
        version: 1,
        connections: [],
        isApproved: false,
      })
    );
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <Formik
          initialValues={{
            ...getBlankAdmissionFormInitialValues(1),
            inheritance: { enabled: true, sources: [] },
          }}
          onSubmit={() => undefined}
        >
          {(formik) => {
            inheritanceContext.value = {
              formik,
              enabled: true,
              setEnabled: vi.fn(),
              sourceId: 'source-0',
              selectSource,
              source: { id: 'source-0', name: 'Inquiry A', version: 1 },
              canViewSources: true,
              sourceFailed: false,
              sourceLoading: false,
              connected,
              loading: false,
              failed: false,
              approved: false,
              preview: { isValid: true, issues: [] },
              fetchSources: async () => ({
                data: [
                  { id: 'source-0', name: 'Inquiry A', version: 1 },
                  { id: 'published-same-name', name: 'Inquiry A', version: 1 },
                ],
                hasMore: false,
              }),
              approve: vi.fn(),
              refresh: vi.fn(),
            };
            return <FormInheritancePanel />;
          }}
        </Formik>
      </ThemeProvider>
    );
    expect(screen.getByText('Reuse Inquiry Questions')).toBeVisible();
    expect(screen.getByRole('switch', { name: 'Include in Registration' })).toBeChecked();
    expect(screen.getAllByRole('combobox')).toHaveLength(1);
    expect(
      screen.getByRole('region', { name: 'Collapse Reuse Inquiry Questions' })
    ).toContainElement(screen.getByRole('button', { name: 'More Options' }));
    expect(screen.getByRole('button', { name: 'More Options' }).parentElement).toContainElement(
      screen.getByRole('combobox', { name: 'Preview Inquiry form' })
    );
    expect(screen.queryByText('Questions are ready to use.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Allow These Questions' })).toBeEnabled();
    expect(
      screen.queryByText('Each applicant sees the questions from their own Inquiry Form.')
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Choosing a form changes this Preview.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Check Again' })).not.toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Preview Inquiry form' }));
    await screen.findByRole('option', { name: 'Archived Inquiry D · v1' });
    await waitFor(() =>
      expect(screen.getAllByRole('option', { name: 'Inquiry A · v1' })).toHaveLength(2)
    );
    fireEvent.click(screen.getByRole('option', { name: 'Archived Inquiry D · v1' }));
    expect(selectSource).toHaveBeenCalledWith('source-3');
    fireEvent.click(screen.getByRole('button', { name: 'More Options' }));
    expect(screen.getByRole('menuitem', { name: 'Check Again' })).toBeVisible();
  });
  it('repairs an invalid empty preview through selected-source reset without discarding other draft data', async () => {
    const values = {
      ...getBlankAdmissionFormInitialValues(1),
      inheritance: {
        enabled: true,
        sources: [
          {
            inquiryFormDefinitionId: 'inquiry-b',
            requiredFieldIdentities: ['unknown-field'],
            fieldMappings: [],
            layouts: [],
          },
          {
            inquiryFormDefinitionId: 'inquiry-a',
            requiredFieldIdentities: ['keep-this'],
            fieldMappings: [],
            layouts: [],
          },
        ],
      },
    };
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <Formik initialValues={values} onSubmit={() => undefined}>
          {(formik) => {
            const valid = formik.values.inheritance.sources[0].requiredFieldIdentities.length === 0;
            inheritanceContext.value = {
              formik,
              enabled: true,
              setEnabled: vi.fn(),
              sourceId: 'inquiry-b',
              selectSource: vi.fn(),
              source: undefined,
              canViewSources: false,
              sourceFailed: false,
              sourceLoading: false,
              connected: [],
              loading: false,
              failed: false,
              approved: true,
              preview: {
                isValid: valid,
                definition: { sections: [] },
                issues: valid
                  ? []
                  : [
                      {
                        code: 'UnknownOverrideField',
                        message: 'Review the removed field override.',
                      },
                    ],
              },
              fetchSources: vi.fn(),
              approve: vi.fn(),
              refresh: vi.fn(),
            };
            return (
              <>
                <FormInheritancePanel />
                <output data-testid="draft">{JSON.stringify(formik.values)}</output>
              </>
            );
          }}
        </Formik>
      </ThemeProvider>
    );
    expect(screen.queryByText('Review the removed field override.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check Again' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'More Options' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reset Question Adjustments' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset Adjustments' }));
    await waitFor(() =>
      expect(screen.queryByText('Review the removed field override.')).not.toBeInTheDocument()
    );
    const repaired = JSON.parse(screen.getByTestId('draft').textContent!);
    expect(repaired.sections).toEqual(values.sections);
    expect(repaired.inheritance.sources[1]).toEqual(values.inheritance.sources[1]);
    expect(repaired.inheritance.sources[0].inquiryFormDefinitionId).toBe('inquiry-b');
    expect(screen.getByText('Allowed for Registration')).toBeVisible();
  });
  it('locks the source label and type and explains why deletion is unavailable', () => {
    setup();
    expect(screen.getByLabelText('Field Label')).toBeDisabled();
    expect(screen.getByLabelText('Field Label')).toHaveValue('DOB');
    expect(screen.getByLabelText('Field Type')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete field' })).toBeDisabled();
    expect(screen.getByText('Inherited fields are managed in Inquiry.')).toBeVisible();
    expect(screen.getByText('Inquiry B · v3')).toBeVisible();
    expect(screen.queryByText('Open inquiry form')).not.toBeInTheDocument();
  });
  it('locks optional Inquiry requiredness and does not offer Registration placement or order overrides', () => {
    const initialValues = setup();
    expect(screen.getByRole('switch', { name: 'Required During Registration' })).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Required During Registration' })).not.toBeChecked();
    expect(screen.queryByRole('combobox', { name: 'SECTION' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Field order')).not.toBeInTheDocument();
    expect(
      JSON.parse(screen.getByTestId('draft').textContent!).inheritance.sources[0]
        .requiredFieldIdentities
    ).toEqual([]);
    expect(JSON.parse(screen.getByTestId('draft').textContent!).sections[0].fields).toEqual(
      initialValues.sections[0].fields
    );
  });
  it('does not allow weakening a source requirement', () => {
    setup(true);
    expect(screen.getByRole('switch', { name: 'Required During Registration' })).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Required During Registration' })).toBeChecked();
  });
  it('shows the Inquiry requirement even when the duplicate Registration slot had stricter requiredness', () => {
    setup(false, true);
    expect(screen.getByRole('switch', { name: 'Required During Registration' })).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Required During Registration' })).toBeDisabled();
    expect(screen.getByText('Optional in the source inquiry.')).toBeVisible();
  });
});

it('gives the inherited question drawer an accessible title and retains its selection during close', async () => {
  const selectField = vi.fn();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <Formik initialValues={getBlankAdmissionFormInitialValues(1)} onSubmit={() => undefined}>
        {(formik) => {
          inheritanceContext.value = { formik, selectedField: inherited, selectField };
          return <InheritedFieldDrawer />;
        }}
      </Formik>
    </ThemeProvider>
  );
  expect(screen.getByRole('dialog', { name: 'Inquiry Question Settings' })).toBeVisible();
  expect(
    screen.getByRole('heading', { name: 'Inquiry Question Settings', level: 2 })
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Inquiry question settings information' })
  ).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Close Inherited Field Settings' }));
  expect(selectField).not.toHaveBeenCalled();
  await waitFor(() => expect(selectField).toHaveBeenCalledWith(null));
});
