import { useFormik } from 'formik';
import { it, vi, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import AdjustmentGeneralInfoCard from './AdjustmentGeneralInfoCard';
import { buildAdjustmentInitialValues } from '../types/adjustmentFormValues';

const lookup = vi.hoisted(() => ({
  trigger: vi.fn(),
  classQuery: vi.fn(),
  year: {
    boards: [{ id: 'board', name: 'CBSE', educationMediums: [{ id: 'medium', name: 'English' }] }],
  },
  classes: [{ id: 'class', name: 'KG', divisions: [{ id: 'division', name: 'A' }] }],
  students: {
    items: [
      {
        studentId: 'satish',
        firstName: 'Satish',
        middleName: null,
        lastName: null,
        grNumber: 'GR-KG-04',
        rollNo: 4,
      },
      {
        studentId: 'darshan',
        firstName: ' Darshan ',
        middleName: '  ',
        lastName: '',
        grNumber: 'GR-KG-05',
        rollNo: 5,
      },
      { studentId: 'no-surname', firstName: 'Mira' },
      { studentId: 'ashish', firstName: ' Ashish ', middleName: 'Haribhai', lastName: ' Jotva ' },
    ],
  },
}));

vi.mock('react-redux', () => ({ useSelector: () => ({ currentYear: lookup.year }) }));
vi.mock('src/redux/student', () => ({
  useLazyGetStudentsByDivisionQuery: () => [lookup.trigger, { currentData: lookup.students }],
}));
vi.mock('src/redux/class/classApi', () => ({
  useGetClassByMediumQuery: (...args: unknown[]) => {
    lookup.classQuery(...args);
    return { currentData: lookup.classes };
  },
}));
vi.mock('src/components/custom-select', () => ({ default: () => null }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { error: vi.fn() } }));

function StudentPicker() {
  const formik = useFormik({
    initialValues: buildAdjustmentInitialValues({
      boardId: 'board',
      mediumId: 'medium',
      standardId: 'class',
      divisionId: 'division',
    }),
    onSubmit: vi.fn(),
  });

  return <AdjustmentGeneralInfoCard formik={formik} />;
}

it('shows clean names in the options and selected value while retaining student identifiers', async () => {
  render(<StudentPicker />);
  expect(lookup.classQuery).toHaveBeenCalledWith(
    'medium',
    expect.objectContaining({ skip: false, refetchOnMountOrArgChange: false })
  );
  const input = screen.getByRole('combobox', { name: /student/i });
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));

  const satish = await screen.findByRole('option', { name: 'Satish · GR: GR-KG-04 · Roll no.: 4' });
  expect(screen.getByRole('option', { name: 'Darshan · GR: GR-KG-05 · Roll no.: 5' })).toBeVisible();
  expect(screen.getByRole('option', { name: 'Mira' })).toBeVisible();
  expect(screen.getByRole('option', { name: 'Ashish Haribhai Jotva' })).toBeVisible();

  fireEvent.click(satish);
  expect(input).toHaveValue('Satish');
});
