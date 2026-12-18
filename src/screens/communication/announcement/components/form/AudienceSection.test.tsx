import { Formik } from 'formik';
import { vi, it, expect, describe } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import AudienceSection from './AudienceSection';
import { createAutoAudience } from '../../audienceSelection';

vi.mock('src/redux/board/boardApi', () => ({
  useGetAcademicHierarchyQuery: () => ({
    currentData: {
      items: [
        {
          id: 'board',
          name: 'State Board',
          educationMediums: [
            { id: 'eng', name: 'English', educationMediumStages: [] },
            { id: 'hin', name: 'Hindi', educationMediumStages: [] },
          ],
        },
        { id: 'central', name: 'Central Board', educationMediums: [] },
      ],
    },
  }),
}));

vi.mock('src/redux/role/roleApi', () => ({
  useGetRolesQuery: () => ({
    currentData: {
      items: [
        { id: 'admin-role', name: 'Admin' },
        { id: 'principal-role', name: 'Principal' },
        { id: 'teacher-role', name: 'Teacher' },
      ],
    },
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('src/redux/communication/academic-audience-api', () => ({
  useGetCommunicationGroupAudienceQuery: () => ({
    currentData: { items: [{ id: 'group', name: 'Morning shift' }] },
  }),
}));

describe('announcement audience section', () => {
  it('loads staff role choices from the shared roles API with All first', async () => {
    render(
      <Formik
        initialValues={{
          audience: [],
          audienceMode: 'AutoGroup',
          autoGroup: { ...createAutoAudience(), roles: ['Staff'] },
        }}
        onSubmit={vi.fn()}
      >
        {({ values }) => (
          <>
            <AudienceSection academicYearId="year-id" />
            <output>{values.autoGroup?.staffRoleIds.join(',') || 'all roles'}</output>
          </>
        )}
      </Formik>
    );

    const staffRoles = screen.getByRole('combobox', { name: 'Staff roles' });
    fireEvent.keyDown(staffRoles, { key: 'ArrowDown' });
    expect(await screen.findByRole('option', { name: 'All roles' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Admin' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Principal' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Teacher' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'Teacher' }));
    expect(screen.getByText('teacher-role')).toBeInTheDocument();
  });

  it('opens with audience modes and only shows the controls for the selected mode', () => {
    render(
      <Formik initialValues={{ audience: [], audienceMode: null }} onSubmit={vi.fn()}>
        <AudienceSection academicYearId="year-id" />
      </Formik>
    );

    expect(screen.getByRole('radio', { name: 'Auto Group' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Custom Group' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Saved groups' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Auto Group' }));
    expect(screen.getByRole('combobox', { name: 'Recipients' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Class' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Division' })).toBeDisabled();
    expect(screen.queryByRole('combobox', { name: 'Saved groups' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Custom Group' }));
    expect(screen.getByRole('combobox', { name: 'Saved groups' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Recipients' })).not.toBeInTheDocument();
  });

  it('disables Medium and every lower control as soon as a second board is selected', () => {
    render(
      <Formik
        initialValues={{
          audience: [],
          audienceMode: 'AutoGroup',
          autoGroup: {
            ...createAutoAudience(),
            roles: ['Parents'],
            boardIds: ['board'],
            mediumIds: ['eng'],
          },
        }}
        onSubmit={vi.fn()}
      >
        {({ values }) => (
          <>
            <AudienceSection academicYearId="year-id" />
            <output>{values.autoGroup.mediumIds.join(',') || 'Medium cleared'}</output>
          </>
        )}
      </Formik>
    );

    expect(screen.getByRole('combobox', { name: 'Medium' })).toBeEnabled();
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Board' }), { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('option', { name: 'Central Board' }));

    ['Medium', 'Organization', 'Class', 'Division'].forEach((name) => {
      expect(screen.getByRole('combobox', { name })).toBeDisabled();
    });
    expect(screen.getByText('Medium cleared')).toBeInTheDocument();
  });
});
