import type { ReactNode } from 'react';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { StudentGrNumberPreview } from 'src/redux/student/onboarding/student-onboarding-types';

import userEvent from '@testing-library/user-event';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import { GrNumberSettingsScreen, RollNumberSettingsScreen } from './numbering-rules-screen';

const mocks = vi.hoisted(() => ({
  saveGr: vi.fn(),
  saveRoll: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  dismiss: vi.fn(),
  deleteGr: vi.fn(),
  deleteRoll: vi.fn(),
  canConfigure: true,
  canDelete: false,
  deletableGrNumberRuleIds: undefined as string[] | undefined,
  deletableRollNumberRuleIds: undefined as string[] | undefined,
  inherited: false,
  legacySeries: false,
  previews: undefined as StudentGrNumberPreview[] | undefined,
}));

vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({ auth: { permissions: [
      { name: 'Students.Onboarding.Add', isGranted: mocks.canConfigure },
      { name: 'Students.Onboarding.Delete', isGranted: mocks.canDelete },
    ] } }),
}));
vi.mock('src/routes/hooks', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useGetStudentGrNumberPreviewsQuery: () => ({ currentData: mocks.previews, isFetching: false }),
}));
vi.mock('src/hooks/use-unsaved-navigation', () => ({
  useUnsavedNavigation: () => ({ requestNavigation: (run: () => void) => run() }),
}));
vi.mock('src/screens/student/setup/embedding', () => ({
  useStudentSetupFormState: vi.fn(),
  useStudentSetupEmbedding: () => ({ embedded: false }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: mocks.error,
    success: mocks.success,
    warning: mocks.warning,
    dismiss: mocks.dismiss,
  },
}));
vi.mock('./use-onboarding-academic-structure', () => ({
  useOnboardingAcademicStructure: () => ({
    allBoards: [{
      id: 'board', name: 'CBSE', type: 0,
      educationMediums: [{ id: 'medium', name: 'English', educationMediumStages: [{
        id: 'stage', name: 'Primary', standards: [{ id: 'class', name: 'Class 1' }],
      }, {
        id: 'secondary', name: 'Secondary', standards: [{ id: 'class2', name: 'Class 6' }],
      }] }, {
        id: 'gujarati',
        name: 'Gujarati',
        educationMediumStages: [{
          id: 'stage-gujarati',
          name: 'Primary',
          standards: [{ id: 'class-gujarati', name: 'Class 1' }],
        }],
      }],
    }],
  }),
}));
vi.mock('../onboarding-settings-context', async () => {
  const model = await import('../onboarding-settings-model');
  return {
    useOnboardingSettings: () => ({
      scope: model.defaultOnboardingConfigurationScope,
      isInherited: mocks.inherited,
      deletableGrNumberRuleIds: mocks.deletableGrNumberRuleIds,
      deleteGrNumberRule: mocks.deleteGr,
      deletableRollNumberRuleIds: mocks.deletableRollNumberRuleIds,
      deleteRollNumberRule: mocks.deleteRoll,
      settings: {
        grNumber: {
          configurations: mocks.legacySeries ? [{
            ...model.defaultGrNumberConfiguration,
            id: 'legacy-gr',
            name: 'Old GR',
            boardMode: 'selected', boardIds: ['board'],
            mediumMode: 'selected', academicMediumIds: ['medium'],
            stageMode: 'selected', academicMediumStageIds: ['stage'],
            classMode: 'selected', standardIds: ['class'],
            effectiveFrom: '2026-04-01',
            formatPattern: '{ACADEMIC_YEAR}-{PREFIX}{SEQUENCE}{SUFFIX}',
            sequenceScope: 'academic-year', resetPolicy: 'academic-year',
            requireManualApproval: true,
            status: 'published',
          }] : [
            {
              ...model.defaultGrNumberConfiguration,
              id: 'gr-1',
              name: 'Primary GR',
              isActive: false,
              status: 'draft',
            },
          ],
        },
        rollNumber: {
          configurations: [
            {
              ...model.defaultRollNumberConfiguration,
              id: 'roll-1',
              className: 'Class 3',
              isActive: false,
              status: 'draft',
            },
          ],
        },
      },
      saveGrNumberConfiguration: mocks.saveGr,
      saveRollNumberConfiguration: mocks.saveRoll,
    }),
  };
});
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ columns, data }: { columns: IColumn[]; data: IData[] }) => (
    <table>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column.id}>{column.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((row) => (
          <tr key={row.id}>
            {columns.map((column) => (
              <td key={column.id} align={column.align}>
                {column.render?.(row[column.id], row) ?? String(row[column.id] ?? '')}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  ),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.saveGr.mockReset().mockResolvedValue(undefined);
  mocks.saveRoll.mockReset().mockResolvedValue(undefined);
  mocks.deleteGr.mockReset().mockResolvedValue(undefined);
  mocks.deleteRoll.mockReset().mockResolvedValue(undefined);
  mocks.canConfigure = true;
  mocks.canDelete = false;
  mocks.deletableGrNumberRuleIds = undefined;
  mocks.deletableRollNumberRuleIds = undefined;
  mocks.inherited = false;
  mocks.legacySeries = false;
  mocks.previews = undefined;
});

describe('Onboarding numbering rules', () => {
  it('opens the incomplete default GR draft with its board-wide draft scope selected', async () => {
    const user = userEvent.setup();
    render(<GrNumberSettingsScreen embedded showWorkspaceBar={false} />);

    await user.click(screen.getByRole('button', { name: 'Edit Primary GR' }));
    const drawer = screen.getByRole('dialog', { name: 'Edit GR Number Series' });
    expect(within(drawer).getByRole('radio', { name: 'All sections in this board' })).toBeChecked();
    expect(within(drawer).getByText('Select a board to finish setting up the GR series.')).toBeVisible();
    expect(within(drawer).getByText('Choose a board')).toBeVisible();
  });

  it('explains the class coverage required for a roll rule', async () => {
    const user = userEvent.setup();
    render(<RollNumberSettingsScreen embedded showWorkspaceBar={false} />);

    await user.click(screen.getByRole('button', { name: 'Edit Class 3' }));
    expect(screen.getByText('Choose a board, a medium and one or more classes before publishing.'))
      .toBeVisible();
    expect(screen.getByText('This rule covers only the selected classes.')).toBeVisible();
  });

  it('shows one toast and focuses the first invalid field when publishing a GR series', async () => {
    const user = userEvent.setup();
    render(<GrNumberSettingsScreen embedded />);

    await user.click(screen.getByRole('button', { name: 'Add series' }));
    const drawer = screen.getByRole('dialog', { name: 'Add GR Number Series' });
    await user.click(within(drawer).getByRole('button', { name: 'Publish' }));

    await waitFor(() => expect(mocks.error).toHaveBeenCalledExactlyOnceWith({
      message: 'Series name is required',
    }));
    const seriesName = within(drawer).getByRole('textbox', { name: /Series name/ });
    expect(seriesName).toHaveAttribute('aria-invalid', 'true');
    expect(seriesName).toHaveFocus();
    expect(within(drawer).getByText('Series name is required')).toHaveStyle({ position: 'absolute' });
    expect(mocks.saveGr).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Publish GR Number Series?' })).not.toBeInTheDocument();
  });

  it('shows an invalid GR range in a toast when updating a published series', async () => {
    const user = userEvent.setup();
    mocks.legacySeries = true;
    render(<GrNumberSettingsScreen embedded showWorkspaceBar={false} />);

    await user.click(screen.getByRole('button', { name: 'Edit Old GR' }));
    const drawer = screen.getByRole('dialog', { name: 'Edit GR Number Series' });
    fireEvent.change(within(drawer).getByRole('spinbutton', { name: /Starting number/ }), {
      target: { value: '20' },
    });
    const maximum = within(drawer).getByRole('spinbutton', { name: 'Maximum number' });
    fireEvent.change(maximum, { target: { value: '10' } });
    await user.click(within(drawer).getByRole('button', { name: 'Update' }));

    await waitFor(() => expect(mocks.error).toHaveBeenCalledExactlyOnceWith({
      message: 'Maximum number must be greater than or equal to the starting number',
    }));
    expect(maximum).toHaveAttribute('aria-invalid', 'true');
    expect(maximum).toHaveFocus();
    expect(mocks.saveGr).not.toHaveBeenCalled();
  });

  it('requires a section and covers all its classes across mediums', async () => {
    const user = userEvent.setup();
    render(<GrNumberSettingsScreen embedded />);

    await user.click(screen.getByRole('button', { name: 'Add series' }));
    await user.type(screen.getByRole('textbox', { name: /Series name/ }), 'CBSE primary');
    await user.click(screen.getByRole('combobox', { name: /Board/ }));
    await user.click(screen.getByRole('option', { name: 'CBSE' }));
    await user.click(screen.getByRole('button', { name: 'Draft' }));
    expect(await screen.findByText('Select a GR number scope')).toBeVisible();
    await user.click(screen.getByRole('radio', { name: 'Selected section only' }));
    expect(await screen.findByText('Select a section')).toBeVisible();
    expect(mocks.saveGr).not.toHaveBeenCalled();

    await user.click(screen.getByRole('combobox', { name: /Section/ }));
    await user.click(screen.getByRole('option', { name: 'Primary' }));
    expect(screen.getByText(/unique within Primary/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Draft' }));

    await waitFor(() => expect(mocks.saveGr).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        grUniquenessScope: 'section',
        boardIds: ['board'],
        mediumMode: 'all',
        academicMediumIds: [],
        stageMode: 'selected',
        academicMediumStageIds: ['stage', 'stage-gujarati'],
        classMode: 'all',
        standardIds: [],
      })
    ));
  });

  it('clears section restrictions when all sections in the board are selected', async () => {
    const user = userEvent.setup();
    render(<GrNumberSettingsScreen embedded />);

    await user.click(screen.getByRole('button', { name: 'Add series' }));
    await user.type(screen.getByRole('textbox', { name: /Series name/ }), 'All CBSE');
    await user.click(screen.getByRole('combobox', { name: /Board/ }));
    await user.click(screen.getByRole('option', { name: 'CBSE' }));
    await user.click(screen.getByRole('radio', { name: 'Selected section only' }));
    await user.click(screen.getByRole('combobox', { name: /Section/ }));
    await user.click(screen.getByRole('option', { name: 'Primary' }));
    await user.click(screen.getByRole('radio', { name: 'All sections in this board' }));
    expect(screen.queryByRole('combobox', { name: /Section/ })).not.toBeInTheDocument();
    expect(screen.getByText('Primary, Secondary')).toBeVisible();
    expect(screen.getByText('Format example')).toBeVisible();
    expect(screen.queryByText('Next available GR number')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Draft' }));

    await waitFor(() => expect(mocks.saveGr).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        grUniquenessScope: 'board',
        boardIds: ['board'],
        mediumMode: 'all',
        academicMediumIds: [],
        stageMode: 'all',
        academicMediumStageIds: [],
        classMode: 'all',
        standardIds: [],
      })
    ));
  });

  it('shows the server preview for a published series until the draft changes', async () => {
    const user = userEvent.setup();
    mocks.legacySeries = true;
    mocks.previews = [{
      ruleId: 'legacy-gr',
      limitReached: false,
      isEffective: true,
      nextSequence: 54,
      nextPreview: 'GR-000054',
    }];
    render(<GrNumberSettingsScreen embedded showWorkspaceBar={false} />);

    await user.click(screen.getByRole('button', { name: 'Edit Old GR' }));
    expect(screen.getByText('Next GR number preview')).toBeVisible();
    expect(screen.getByText('GR-000054')).toBeVisible();
    await user.type(screen.getByRole('textbox', { name: 'Prefix' }), 'CBSE');
    expect(screen.queryByText('Next GR number preview')).not.toBeInTheDocument();
    expect(screen.getByText('Format example')).toBeVisible();
  });

  it('reports a GR scope conflict once in a publish toast', async () => {
    const user = userEvent.setup();
    const reason = 'GR number GR-001 is already used in this board. Choose a different scope or range.';
    mocks.saveGr.mockRejectedValueOnce({
      status: 400,
      data: {
        errorCode: 'Students.Onboarding.GrScopeConflict',
        data: { Reason: reason },
      },
    });
    render(<GrNumberSettingsScreen embedded showWorkspaceBar={false} />);

    await user.click(screen.getByRole('button', { name: 'Publish Primary GR' }));
    const dialog = screen.getByRole('dialog', { name: 'Publish GR Number Series?' });
    await user.click(within(dialog).getByRole('button', { name: 'Publish' }));

    await waitFor(() => expect(mocks.warning).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ message: reason })
    ));
    expect(mocks.error).not.toHaveBeenCalled();
    expect(screen.queryByText(reason)).not.toBeInTheDocument();
  });

  it('saves a version with the original hidden series settings', async () => {
    const user = userEvent.setup();
    mocks.legacySeries = true;
    render(<GrNumberSettingsScreen embedded showWorkspaceBar={false} />);

    await user.click(screen.getByRole('button', { name: 'Edit Old GR' }));
    expect(screen.getByText('Uses the current GR uniqueness rules for each board.')).toBeVisible();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Update' }));
    const confirmation = await screen.findByRole('dialog', { name: 'Update GR Number Series?' });
    expect(mocks.saveGr).not.toHaveBeenCalled();
    await user.click(within(confirmation).getByRole('button', { name: 'Update' }));

    await waitFor(() => expect(mocks.saveGr).toHaveBeenCalledWith(expect.objectContaining({
      previousVersionId: 'legacy-gr',
      name: 'Old GR',
      status: 'draft',
      stageMode: 'selected',
      academicMediumStageIds: ['stage'],
      effectiveFrom: '2026-04-01',
      formatPattern: '{ACADEMIC_YEAR}-{PREFIX}{SEQUENCE}{SUFFIX}',
      sequenceScope: 'academic-year',
      resetPolicy: 'academic-year',
      requireManualApproval: true,
    })));
    expect(mocks.saveGr.mock.calls[0][0].grUniquenessScope).toBeUndefined();
  });

  it('confirms deletion of an eligible series with Delete permission alone', async () => {
    const user = userEvent.setup();
    mocks.legacySeries = true;
    mocks.canConfigure = false;
    mocks.canDelete = true;
    mocks.deletableGrNumberRuleIds = ['legacy-gr'];
    render(<GrNumberSettingsScreen embedded showWorkspaceBar={false} />);

    const remove = screen.getByRole('button', { name: 'Delete Old GR' });
    expect(screen.queryByRole('button', { name: 'Edit Old GR' })).not.toBeInTheDocument();
    await user.click(remove);
    const dialog = screen.getByRole('dialog', { name: 'Delete GR Number Series?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(mocks.deleteGr).not.toHaveBeenCalled();
    await user.click(remove);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(mocks.deleteGr).toHaveBeenCalledExactlyOnceWith('legacy-gr');
    expect(mocks.success).toHaveBeenCalledWith({ message: 'GR number series deleted.' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows Edit, Publish, and Delete directly on a draft series row', () => {
    mocks.canDelete = true;
    mocks.deletableGrNumberRuleIds = ['gr-1'];
    render(<GrNumberSettingsScreen embedded showWorkspaceBar={false} />);

    const row = within(screen.getByRole('row', { name: /Primary GR/ }));
    expect(row.getByRole('button', { name: 'Edit Primary GR' })).toBeVisible();
    expect(row.getByRole('button', { name: 'Publish Primary GR' })).toBeVisible();
    expect(row.getByRole('button', { name: 'Delete Primary GR' })).toBeEnabled();
    expect(row.queryByRole('button', { name: /More actions/i })).not.toBeInTheDocument();
  });

  it('disables the delete action for a series the server did not mark deletable', () => {
    mocks.legacySeries = true;
    mocks.canDelete = true;
    mocks.deletableGrNumberRuleIds = [];
    render(<GrNumberSettingsScreen embedded showWorkspaceBar={false} />);

    expect(screen.getByRole('button', { name: 'Delete Old GR' })).toBeDisabled();
  });

  it('reports a student link created after the settings loaded', async () => {
    const user = userEvent.setup();
    mocks.legacySeries = true;
    mocks.canDelete = true;
    mocks.deletableGrNumberRuleIds = ['legacy-gr'];
    mocks.deleteGr.mockRejectedValueOnce({ status: 403, data: {
      error: { code: 'Students.Onboarding.IdentifierSeriesInUse' },
    } });
    render(<GrNumberSettingsScreen embedded showWorkspaceBar={false} />);

    await user.click(screen.getByRole('button', { name: 'Delete Old GR' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

    expect(mocks.error).toHaveBeenCalledWith({
      message: 'This GR series is linked to a student or another version.',
    });
    expect(mocks.success).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('hides delete actions for inherited rules and disables roll deletion without server clearance', () => {
    mocks.canDelete = true;
    mocks.inherited = true;
    mocks.deletableGrNumberRuleIds = ['gr-1', 'roll-1'];
    const { rerender } = render(<GrNumberSettingsScreen embedded showWorkspaceBar={false} />);
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
    mocks.inherited = false;
    rerender(<RollNumberSettingsScreen embedded showWorkspaceBar={false} />);
    expect(screen.getByRole('button', { name: 'Delete Class 3' })).toBeDisabled();
  });

  it('deletes a roll rule only after confirmation and keeps Publish directly available', async () => {
    const user = userEvent.setup();
    mocks.canDelete = true;
    mocks.deletableRollNumberRuleIds = ['roll-1'];
    render(<RollNumberSettingsScreen embedded showWorkspaceBar={false} />);

    expect(screen.getByRole('button', { name: 'Publish Class 3' })).toBeEnabled();
    const remove = screen.getByRole('button', { name: 'Delete Class 3' });
    await user.click(remove);
    const confirmation = screen.getByRole('dialog', { name: 'Delete Roll Number Rule?' });
    expect(mocks.deleteRoll).not.toHaveBeenCalled();
    await user.click(within(confirmation).getByRole('button', { name: 'Cancel' }));
    expect(mocks.deleteRoll).not.toHaveBeenCalled();
    await user.click(remove);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(mocks.deleteRoll).toHaveBeenCalledExactlyOnceWith('roll-1');
    expect(mocks.deleteGr).not.toHaveBeenCalled();
  });

  it('reports when the server withdraws Roll Number delete eligibility', async () => {
    const user = userEvent.setup();
    mocks.canDelete = true;
    mocks.deletableRollNumberRuleIds = ['roll-1'];
    mocks.deleteRoll.mockRejectedValueOnce({
      status: 403,
      data: { error: { code: 'Students.Onboarding.IdentifierSeriesInUse' } },
    });
    render(<RollNumberSettingsScreen embedded showWorkspaceBar={false} />);

    await user.click(screen.getByRole('button', { name: 'Delete Class 3' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(mocks.error).toHaveBeenCalledWith({
      message: 'This roll number rule may have been used or has a dependent version.',
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish Class 3' })).toBeEnabled();
  });

  it.each([
    ['NumberingRuleOverlap', 'Choose different classes'],
    ['NumberingRuleUnchanged', 'Change the number settings or class coverage'],
  ])('keeps the draft editable after %s', async (reason, guidance) => {
    const user = userEvent.setup();
    mocks.warning.mockReturnValue('notification-1');
    mocks.saveGr.mockRejectedValueOnce({
      status: 403,
      data: {
        error: {
          code: 'Students:Onboarding:PolicyScopeInvalid',
          data: { ReasonCode: reason, ConflictingRuleName: 'Class 1 GR' },
        },
      },
    });
    render(<GrNumberSettingsScreen embedded showWorkspaceBar={false} />);
    await user.click(screen.getByRole('button', { name: 'Publish Primary GR' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' }));
    expect(mocks.warning).toHaveBeenCalledOnce();
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.error).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const toast = mocks.warning.mock.calls[0][0] as {
      message: ReactNode;
      alertProps: (id: string) => { action: ReactNode };
    };
    expect(toast.message).toEqual(expect.any(String));
    const banner = render(
      <div role="alert">
        {toast.message}
        {toast.alertProps('notification-1').action}
      </div>
    );
    expect(banner.getByRole('alert')).toHaveTextContent('Class 1 GR');
    expect(banner.getByRole('alert')).toHaveTextContent(guidance);
    await user.click(banner.getByRole('button', { name: 'Edit draft' }));
    expect(mocks.dismiss).toHaveBeenCalledWith('notification-1');
    expect(screen.getByRole('dialog', { name: 'Edit GR Number Series' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: /Series name/ })).toHaveValue('Primary GR');
    expect(mocks.saveGr).toHaveBeenCalledOnce();
  });

  it.each([
    {
      Screen: GrNumberSettingsScreen,
      save: mocks.saveGr,
      name: 'Primary GR',
      title: 'Publish GR Number Series?',
    },
    {
      Screen: RollNumberSettingsScreen,
      save: mocks.saveRoll,
      name: 'Class 3',
      title: 'Publish Roll Number Rule?',
    },
  ])(
    'confirms $name publication and keeps settings errors in a single toast',
    async ({ Screen, save, name, title }) => {
      const user = userEvent.setup();
      render(<Screen embedded showWorkspaceBar={false} />);
      expect(screen.queryByRole('columnheader', { name: 'Next number' })).not.toBeInTheDocument();
      expect(screen.queryByRole('columnheader', { name: 'Version' })).not.toBeInTheDocument();
      const publishAction = screen.getByRole('button', { name: `Publish ${name}` });
      expect(publishAction.closest('td')).toHaveAttribute('align', 'left');

      await user.hover(publishAction);
      expect(await screen.findByRole('tooltip')).toHaveTextContent(/^Publish$/);
      await user.unhover(publishAction);
      await user.hover(screen.getByRole('button', { name: `Edit ${name}` }));
      await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent(/^Edit$/));
      await user.unhover(screen.getByRole('button', { name: `Edit ${name}` }));

      await user.click(publishAction);
      expect(save).not.toHaveBeenCalled();
      const dialog = screen.getByRole('dialog', { name: title });
      expect(within(dialog).getByText(name)).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      expect(save).not.toHaveBeenCalled();

      save.mockRejectedValueOnce({
        status: 400,
        data: { data: { Reason: 'studentAccount must match whether its app login is required.' } },
      });
      await user.click(publishAction);
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' }));
      expect(save).toHaveBeenCalledOnce();
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith({
        message: 'Student app login settings conflict. Ask your administrator to review them.',
      });
      expect(screen.queryByText(/must match whether|settings conflict/)).not.toBeInTheDocument();

      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(save).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'published', isActive: true })
      );
      expect(mocks.success).toHaveBeenCalledOnce();
    }
  );
});
