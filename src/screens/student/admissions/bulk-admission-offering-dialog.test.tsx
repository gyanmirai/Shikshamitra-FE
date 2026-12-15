import type { ComponentProps } from 'react';
import type { FormSlider } from 'src/components/form-slider';
import type { AdmissionCycle } from 'src/redux/student/admissions/admission-cycles-api';

import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { renderWithProviders as render } from 'src/test/test-utils';
import { defaultSettings } from 'src/components/settings/config-settings';

import { BulkAdmissionOfferingDialog } from './bulk-admission-offering-dialog';

import type { BulkOfferingValues } from './bulk-admission-offering-model';

const mocks = vi.hoisted(() => ({
  preview: vi.fn(),
  create: vi.fn(),
  clearPreview: vi.fn(),
  loadCycles: vi.fn(),
  cyclesQuery: { isError: false },
  classLookup: vi.fn(),
  configuredByCycle: {} as Record<string, { standardId: string; stageId: string }[]>,
  configuredByScope: {} as Record<string, { standardId: string; stageId: string }[]>,
  classQueryState: { isFetching: false, isError: false },
  standards: [{ id: 'class-1', name: 'Class 1', educationMediumStageId: 'primary' }],
  previewErrors: [] as { code: string; message: string }[],
}));
vi.mock('src/redux/student/admissions/admission-cycles-api', () => ({
  useLazyGetAdmissionCyclesQuery: () => [mocks.loadCycles, mocks.cyclesQuery],
}));
vi.mock('src/components/iconify', () => ({
  Iconify: () => <span aria-hidden="true" />,
}));
vi.mock('src/components/form-slider', () => ({
  FormSlider: ({
    children,
    step,
    appear,
    active = true,
    isBackClick,
  }: ComponentProps<typeof FormSlider>) => (
    <div
      data-testid={`slide-${step}`}
      hidden={!active}
      data-appear={appear}
      data-backwards={isBackClick}
    >
      {children}
    </div>
  ),
}));
vi.mock('src/redux/student/admissions/admission-intake-profiles-api', () => ({
  useGetAdmissionIntakeSetupsQuery: () => ({ data: [] }),
}));
vi.mock('src/redux/class/classApi', () => ({
  useGetClassByMediumQuery: () => ({ currentData: mocks.standards, isSuccess: true }),
}));
vi.mock('src/redux/student/admissions/admission-offerings-api', () => ({
  useGetAdmissionOfferingClassIdentitiesQuery: (
    scope: { admissionCycleId: string; track: number },
    options: { skip: boolean }
  ) => {
    mocks.classLookup(scope, options);
    return {
      currentData:
        options.skip || mocks.classQueryState.isFetching || mocks.classQueryState.isError
          ? undefined
          : (mocks.configuredByScope[`${scope.admissionCycleId}:${scope.track}`] ??
            (scope.track === 0 ? (mocks.configuredByCycle[scope.admissionCycleId] ?? []) : [])),
      isSuccess:
        !options.skip && !mocks.classQueryState.isFetching && !mocks.classQueryState.isError,
      ...mocks.classQueryState,
    };
  },
}));
vi.mock('./use-bulk-admission-offering', () => ({
  useBulkAdmissionOffering: () => ({
    previewOfferings: mocks.preview,
    createOfferings: mocks.create,
    clearPreview: mocks.clearPreview,
    hierarchy: [],
    previewStandards: [{ id: 'class-1', name: 'Class 1' }],
    canSaveInactive: false,
    fetchWorkflows: async () => ({
      data: [{ id: 'workflow-1', name: 'School workflow', version: 1 }],
      hasMore: false,
    }),
    fetchInquiryForms: async () => ({
      data: [{ id: 'form-1', name: 'School inquiry', version: 2 }],
      hasMore: false,
    }),
    preview: {
      canCommit: false,
      items: [
        {
          standardId: 'class-1',
          code: 'ADM-CLASS-1',
          canSaveInactive: false,
          errors: mocks.previewErrors,
        },
      ],
    },
  }),
}));
vi.mock('./bulk-admission-hierarchy-fields', () => ({
  BulkAdmissionHierarchyFields: ({
    change,
    formik,
    configuredClassIds,
  }: {
    change: (updates: Partial<BulkOfferingValues>) => void;
    formik: { values: BulkOfferingValues };
    configuredClassIds: string[];
  }) => (
    <>
      <button
        type="button"
        onClick={() => {
          change({ boardId: 'board-1', mediumId: 'medium-1', standardIds: ['class-1'] });
        }}
      >
        Select Class 1
      </button>
      <output data-testid="chosen-classes">{JSON.stringify(formik.values.standardIds)}</output>
      <output data-testid="configured-classes">{JSON.stringify(configuredClassIds)}</output>
    </>
  ),
}));

async function selectDefinition(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  option: string
) {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.keyboard('{ArrowDown}');
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('Bulk offering step navigation', () => {
  it('uses Discard for the unsaved confirmation and Preview for the next action', async () => {
    const user = userEvent.setup();
    const cycle = {
      id: 'cycle-1',
      name: 'School admission',
      academicYearId: 'year-1',
      status: 1,
      windowStatus: 1,
    } as AdmissionCycle;
    const onClose = vi.fn();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <BulkAdmissionOfferingDialog open cycle={cycle} onClose={onClose} />
      </ThemeProvider>
    );
    expect(screen.getByRole('button', { name: 'Preview' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Select Class 1' }));
    await user.click(screen.getByRole('button', { name: 'Close Bulk Admission Offering Drawer' }));
    const confirmation = screen.getByRole('dialog', { name: 'Discard Unsaved Changes?' });
    expect(within(confirmation).getByRole('button', { name: 'Keep editing' })).toBeVisible();
    await user.click(within(confirmation).getByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('starts in the table cycle and synchronizes a changed cycle without resetting the entered draft', async () => {
    const user = userEvent.setup();
    const cycle = {
      id: 'cycle-1',
      name: 'Table cycle',
      academicYearId: 'year-1',
      academicYearName: '2026-2027',
      status: 1,
      windowStatus: 1,
      startDate: '2026-06-01',
      endDate: '2027-03-31',
    } as AdmissionCycle;
    const second = { ...cycle, id: 'cycle-2', name: 'Second cycle' };
    mocks.loadCycles.mockReturnValue({
      unwrap: async () => ({ items: [cycle, second], totalCount: 2 }),
    });
    const onCycleChange = vi.fn();
    const view = render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <BulkAdmissionOfferingDialog
          open
          cycle={cycle}
          onClose={vi.fn()}
          onCycleChange={onCycleChange}
        />
      </ThemeProvider>
    );
    expect(
      (screen.getByRole('combobox', { name: 'Admission Cycle *' }) as HTMLInputElement).value
    ).toContain('Table cycle');
    await user.click(screen.getByRole('button', { name: 'Select Class 1' }));
    await user.click(screen.getByRole('combobox', { name: 'Admission Cycle *' }));
    await user.keyboard('{ArrowDown}');
    await user.click(await screen.findByRole('option', { name: /Second cycle/ }));
    expect(onCycleChange).toHaveBeenCalledWith(second);
    view.rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <BulkAdmissionOfferingDialog
          open
          cycle={second}
          onClose={vi.fn()}
          onCycleChange={onCycleChange}
        />
      </ThemeProvider>
    );
    expect(
      (screen.getByRole('combobox', { name: 'Admission Cycle *' }) as HTMLInputElement).value
    ).toContain('Second cycle');
    expect(screen.getByTestId('chosen-classes')).toHaveTextContent('["class-1"]');
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.cyclesQuery.isError = false;
    mocks.previewErrors = [];
    mocks.configuredByCycle = {};
    mocks.configuredByScope = {};
    mocks.classQueryState = { isFetching: false, isError: false };
  });
  it('allows RTE for a General-configured class, scopes the check by type and retains RTE after Preview/Back', async () => {
    const user = userEvent.setup();
    const cycle = {
      id: 'cycle-1',
      name: 'School admission',
      academicYearId: 'year-1',
      academicYearName: '2026-2027',
      status: 1,
      windowStatus: 1,
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    } as AdmissionCycle;
    mocks.configuredByCycle[cycle.id] = [{ standardId: 'class-1', stageId: 'primary' }];
    mocks.loadCycles.mockReturnValue({ unwrap: async () => ({ items: [cycle], totalCount: 1 }) });
    mocks.preview.mockResolvedValue({ canCommit: false });
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <BulkAdmissionOfferingDialog open cycle={cycle} onClose={vi.fn()} />
      </ThemeProvider>
    );
    await user.click(screen.getByRole('combobox', { name: 'Admission Cycle *' }));
    await user.keyboard('{ArrowDown}');
    await user.click(await screen.findByRole('option', { name: /School admission/ }));
    await user.click(screen.getByRole('button', { name: 'Select Class 1' }));
    await waitFor(() =>
      expect(screen.getByTestId('configured-classes')).toHaveTextContent('["class-1"]')
    );
    await waitFor(() => expect(screen.getByTestId('chosen-classes')).toHaveTextContent('[]'));
    await user.click(screen.getByRole('combobox', { name: /Admission Type/ }));
    await user.click(screen.getByRole('option', { name: 'RTE' }));
    expect(screen.queryByRole('combobox', { name: /Starts with/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Inquiry Form' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('configured-classes')).toHaveTextContent('[]'));
    expect(mocks.classLookup).toHaveBeenLastCalledWith(
      expect.objectContaining({ admissionCycleId: cycle.id, track: 1 }),
      expect.objectContaining({ skip: false })
    );
    await user.click(screen.getByRole('button', { name: 'Select Class 1' }));
    await selectDefinition(user, 'Published Workflow', 'School workflow · v1');
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    const previewHeading = await screen.findByRole('heading', { name: 'Preview Offerings' });
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        admissionCycle: cycle,
        track: 1,
        entryMode: 1,
        standardIds: ['class-1'],
        workflowDefinitionId: 'workflow-1',
        inquiryFormDefinitionId: '',
        inquiryIntakeProfileId: '',
      })
    );
    const preview = within(previewHeading.closest('section')!);
    expect(preview.getByRole('table', { name: 'Offerings to Create table' })).toBeVisible();
    expect(preview.queryByText('RTE')).not.toBeInTheDocument();
    expect(preview.queryByText('Direct Registration')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('combobox', { name: /Admission Type/ })).toHaveTextContent('RTE');
    expect(screen.getByTestId('chosen-classes')).toHaveTextContent('["class-1"]');
    await user.click(screen.getByRole('combobox', { name: /Admission Type/ }));
    await user.click(screen.getByRole('option', { name: 'General' }));
    await waitFor(() =>
      expect(screen.getByTestId('configured-classes')).toHaveTextContent('["class-1"]')
    );
    expect(screen.getByTestId('chosen-classes')).toHaveTextContent('[]');
    expect(screen.getByRole('combobox', { name: 'Inquiry Form' })).toBeVisible();
    expect(mocks.create).not.toHaveBeenCalled();
  }, 20000);
  it('checks the selected cycle and removes newly configured classes after changing it', async () => {
    const user = userEvent.setup();
    const cycle = {
      id: 'cycle-1',
      name: 'First cycle',
      academicYearId: 'year-1',
      academicYearName: '2026-2027',
      status: 1,
      windowStatus: 1,
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    } as AdmissionCycle;
    const second = { ...cycle, id: 'cycle-2', name: 'Second cycle' };
    mocks.configuredByCycle[second.id] = [{ standardId: 'class-1', stageId: 'primary' }];
    mocks.loadCycles.mockReturnValue({
      unwrap: async () => ({ items: [cycle, second], totalCount: 2 }),
    });
    const content = (
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <BulkAdmissionOfferingDialog open cycle={cycle} onClose={vi.fn()} />
      </ThemeProvider>
    );
    const view = render(content);
    const selectCycle = async (name: RegExp) => {
      await user.click(screen.getByRole('combobox', { name: 'Admission Cycle *' }));
      await user.keyboard('{ArrowDown}');
      await user.click(await screen.findByRole('option', { name }));
    };
    await selectCycle(/First cycle/);
    await user.click(screen.getByRole('button', { name: 'Select Class 1' }));
    expect(screen.getByTestId('chosen-classes')).toHaveTextContent('["class-1"]');
    expect(mocks.classLookup).toHaveBeenLastCalledWith(
      expect.objectContaining({
        admissionCycleId: cycle.id,
        boardId: 'board-1',
        mediumId: 'medium-1',
        campusId: null,
        track: 0,
      }),
      expect.objectContaining({ skip: false, refetchOnMountOrArgChange: true })
    );
    mocks.classQueryState.isFetching = true;
    view.rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <BulkAdmissionOfferingDialog open cycle={cycle} onClose={vi.fn()} />
      </ThemeProvider>
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Preview' })).toBeDisabled());
    expect(screen.getByTestId('chosen-classes')).toHaveTextContent('["class-1"]');
    mocks.classQueryState.isFetching = false;
    await selectCycle(/Second cycle/);
    await waitFor(() => expect(screen.getByTestId('chosen-classes')).toHaveTextContent('[]'));
    expect(screen.getByTestId('configured-classes')).toHaveTextContent('["class-1"]');
    expect(mocks.classLookup).toHaveBeenLastCalledWith(
      expect.objectContaining({ admissionCycleId: second.id }),
      expect.objectContaining({ skip: false })
    );
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    expect(mocks.preview).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  }, 20000);
  it('announces preview progress while waiting for the server', async () => {
    const user = userEvent.setup();
    const cycle = {
      id: 'cycle-1',
      name: 'General Admission',
      academicYearId: 'year-1',
      status: 1,
      windowStatus: 1,
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    } as AdmissionCycle;
    const preview = Promise.withResolvers<{ canCommit: boolean }>();
    mocks.preview.mockReturnValue(preview.promise);
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <BulkAdmissionOfferingDialog open cycle={cycle} onClose={vi.fn()} />
      </ThemeProvider>
    );

    await user.click(screen.getByRole('button', { name: 'Select Class 1' }));
    await selectDefinition(user, 'Published Workflow', 'School workflow · v1');
    await selectDefinition(user, 'Inquiry Form', 'School inquiry · v2');
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    try {
      expect(
        await screen.findByRole('progressbar', { name: 'Preparing offering preview…' })
      ).toBeVisible();
      expect(mocks.create).not.toHaveBeenCalled();
    } finally {
      preview.resolve({ canCommit: false });
      await screen.findByRole('heading', { name: 'Preview Offerings' });
    }
  });

  it('retains visible remote-select labels and selected IDs after Preview and Back', async () => {
    const user = userEvent.setup();
    mocks.preview.mockResolvedValue({ canCommit: false });
    const cycle = {
      id: 'cycle-1',
      name: 'General Admission',
      academicYearId: 'year-1',
      academicYearName: '2026-2027',
      status: 1,
      windowStatus: 1,
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    } as AdmissionCycle;
    mocks.loadCycles.mockReturnValue({ unwrap: async () => ({ items: [cycle], totalCount: 1 }) });
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <BulkAdmissionOfferingDialog open cycle={cycle} onClose={() => undefined} />
      </ThemeProvider>
    );
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.queryByText('Admission Cycle is Required')).not.toBeInTheDocument();
    expect(
      (screen.getByRole('combobox', { name: 'Admission Cycle *' }) as HTMLInputElement).value
    ).toContain('General Admission');
    expect(mocks.preview).not.toHaveBeenCalled();
    await user.click(screen.getByRole('combobox', { name: 'Admission Cycle *' }));
    await user.keyboard('{ArrowDown}');
    await user.click(await screen.findByRole('option', { name: /General Admission/ }));
    await waitFor(() =>
      expect(screen.queryByText('Admission Cycle is Required')).not.toBeInTheDocument()
    );
    await user.click(screen.getByRole('button', { name: 'Select Class 1' }));
    await selectDefinition(user, 'Published Workflow', 'School workflow · v1');
    await selectDefinition(user, 'Inquiry Form', 'School inquiry · v2');

    const configureSlide = screen.getByTestId('slide-0');
    const backButton = screen.getByRole('button', { name: 'Back' });
    expect(configureSlide).toHaveAttribute('data-appear', 'false');
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByRole('heading', { name: 'Preview Offerings' });
    expect(configureSlide).not.toBeVisible();
    expect(screen.getByTestId('slide-1')).toHaveAttribute('data-backwards', 'false');
    expect(screen.getByRole('button', { name: 'Back' })).toBe(backButton);
    expect(screen.queryByRole('combobox', { name: 'Published Workflow' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('slide-0')).toBe(configureSlide);
    expect(configureSlide).toHaveAttribute('data-backwards', 'true');
    expect(configureSlide).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Published Workflow' })).toHaveValue(
      'School workflow · v1'
    );
    expect(screen.getByRole('combobox', { name: 'Inquiry Form' })).toHaveValue(
      'School inquiry · v2'
    );
    expect(
      screen.queryByRole('combobox', { name: 'Intake & Assignment Setup (optional)' })
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    await waitFor(() => expect(mocks.preview).toHaveBeenCalledTimes(2));
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        admissionCycle: expect.objectContaining({ id: cycle.id }),
        standardIds: ['class-1'],
        workflowDefinitionId: 'workflow-1',
        inquiryFormDefinitionId: 'form-1',
      })
    );
    expect(mocks.create).not.toHaveBeenCalled();
  }, 20000);
  it('lets the user choose another open cycle, clears old preview and preserves configuration on Back', async () => {
    const user = userEvent.setup();
    const cycle = {
      id: 'cycle-1',
      name: 'First cycle',
      academicYearId: 'year-1',
      academicYearName: '2026-2027',
      status: 1,
      windowStatus: 1,
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    } as AdmissionCycle;
    const second = { ...cycle, id: 'cycle-2', name: 'Second cycle', startDate: '2026-10-10' };
    const third = { ...cycle, id: 'cycle-3', name: 'Third cycle' };
    mocks.loadCycles.mockReturnValue({
      unwrap: async () => ({
        items: [
          cycle,
          second,
          third,
          { ...cycle, id: 'draft', name: 'Draft cycle', status: 0 },
          { ...cycle, id: 'ended', name: 'Ended cycle', windowStatus: 2 },
          { ...cycle, id: 'other-year', name: 'Other year', academicYearId: 'year-2' },
        ],
        totalCount: 6,
      }),
    });
    mocks.preview.mockResolvedValue({ canCommit: false });
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <BulkAdmissionOfferingDialog open cycle={cycle} onClose={() => undefined} />
      </ThemeProvider>
    );
    const selectCycle = async (name: RegExp) => {
      await user.click(screen.getByRole('combobox', { name: 'Admission Cycle *' }));
      await user.keyboard('{ArrowDown}');
      await user.click(await screen.findByRole('option', { name }));
    };
    await selectCycle(/Second cycle/);
    expect(mocks.loadCycles).toHaveBeenCalledWith(
      expect.objectContaining({
        academicYearId: 'year-1',
        status: 1,
        windowStatus: 1,
        maxResultCount: 25,
        skipCount: 0,
      })
    );
    await user.click(screen.getByRole('button', { name: 'Select Class 1' }));
    await selectDefinition(user, 'Published Workflow', 'School workflow · v1');
    await selectDefinition(user, 'Inquiry Form', 'School inquiry · v2');
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByRole('heading', { name: 'Preview Offerings' });
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({ admissionCycle: second })
    );
    expect(screen.getByRole('heading', { name: 'Second cycle' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await user.click(screen.getByRole('combobox', { name: 'Admission Cycle *' }));
    await user.keyboard('{Escape}');
    await selectCycle(/Third cycle/);
    expect(mocks.clearPreview).toHaveBeenCalled();
    expect(screen.getByRole('combobox', { name: 'Published Workflow' })).toHaveValue(
      'School workflow · v1'
    );
    await user.click(screen.getByRole('combobox', { name: 'Admission Cycle *' }));
    await user.keyboard('{ArrowDown}');
    await screen.findByRole('option', { name: /First cycle/ });
    await waitFor(() =>
      expect(mocks.loadCycles).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: undefined })
      )
    );
    expect(
      screen.queryByRole('option', { name: /Draft cycle|Ended cycle|Other year/ })
    ).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    await waitFor(() => expect(mocks.preview).toHaveBeenCalledTimes(2));
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        admissionCycle: third,
        standardIds: ['class-1'],
        workflowDefinitionId: 'workflow-1',
        useCycleDates: true,
        openDate: null,
        closeDate: null,
      })
    );
    expect(mocks.create).not.toHaveBeenCalled();
  }, 20000);
  it('shows an actionable loading error and reloads cycle options on Retry', async () => {
    const user = userEvent.setup();
    const cycle = {
      id: 'cycle-1',
      name: 'General Admission',
      academicYearId: 'year-1',
      academicYearName: '2026-2027',
      status: 1,
      windowStatus: 1,
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    } as AdmissionCycle;
    mocks.cyclesQuery.isError = true;
    mocks.loadCycles.mockReturnValue({
      unwrap: async () => {
        throw new Error('Cycle lookup unavailable');
      },
    });
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <BulkAdmissionOfferingDialog open cycle={cycle} onClose={() => undefined} />
      </ThemeProvider>
    );
    await user.click(screen.getByRole('combobox', { name: 'Admission Cycle *' }));
    expect(await screen.findByRole('button', { name: 'Retry results' })).toBeVisible();
    await waitFor(() => expect(mocks.loadCycles).toHaveBeenCalled());
    mocks.loadCycles.mockClear();
    mocks.cyclesQuery.isError = false;
    mocks.loadCycles.mockReturnValue({ unwrap: async () => ({ items: [cycle], totalCount: 1 }) });
    await user.click(screen.getByRole('button', { name: 'Retry results' }));
    await waitFor(() => expect(mocks.loadCycles).toHaveBeenCalled());
    await user.click(screen.getByRole('combobox', { name: 'Admission Cycle *' }));
    await user.keyboard('{ArrowDown}');
    expect(await screen.findByRole('option', { name: /General Admission/ })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(mocks.preview).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('requires both definitions before preview and omits redundant server reminders', async () => {
    const user = userEvent.setup();
    const cycle = {
      id: 'cycle-1',
      name: 'General Admission',
      academicYearId: 'year-1',
      academicYearName: '2026-2027',
      status: 1,
      windowStatus: 1,
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    } as AdmissionCycle;
    mocks.loadCycles.mockReturnValue({ unwrap: async () => ({ items: [cycle], totalCount: 1 }) });
    mocks.preview.mockResolvedValue({ canCommit: false });
    mocks.previewErrors = [
      { code: 'InquiryFormMissing', message: 'Published Inquiry Form is required.' },
      { code: 'Duplicate', message: 'An offering already exists for this class.' },
    ];
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <BulkAdmissionOfferingDialog open cycle={cycle} onClose={vi.fn()} />
      </ThemeProvider>
    );
    await user.click(screen.getByRole('combobox', { name: 'Admission Cycle *' }));
    await user.keyboard('{ArrowDown}');
    await user.click(await screen.findByRole('option', { name: /General Admission/ }));
    await user.click(screen.getByRole('button', { name: 'Select Class 1' }));
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    expect(await screen.findByText('Select a published workflow.')).toBeVisible();
    expect(screen.getByText('Select a published inquiry form.')).toBeVisible();
    expect(mocks.preview).not.toHaveBeenCalled();
    await selectDefinition(user, 'Published Workflow', 'School workflow · v1');
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    expect(mocks.preview).not.toHaveBeenCalled();
    await selectDefinition(user, 'Inquiry Form', 'School inquiry · v2');
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    await screen.findByRole('heading', { name: 'Preview Offerings' });
    expect(screen.queryByText(/Published Inquiry Form is required/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create 1 Offering' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Edit offering configuration' }));
    const inquiry = screen.getByRole('combobox', { name: 'Inquiry Form' });
    expect(screen.queryByText(/Published Inquiry Form is required/)).not.toBeInTheDocument();
    expect(inquiry).toBeRequired();
    expect(mocks.create).not.toHaveBeenCalled();
  }, 20000);
});
