import type { FormikProps } from 'formik';

import { Grid } from '@mui/material';
import ShakingTextField from 'src/components/shaking-text-field';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import { useTeacherSelection } from 'src/screens/academic/curriculum-management/subjectAssignment/component/subjectAssignmentForm/hooks/useTeacherSelection';

type EmployeeOption = { id: string; label: string };

type Props = {
  label: string;
  formik: Pick<
    FormikProps<{ teachers: string[] }>,
    'errors' | 'touched' | 'setFieldValue' | 'setFieldTouched'
  >;
  fetchTeacherOptions: ReturnType<typeof useTeacherSelection>['fetchTeacherOptions'];
  teacherObjs: EmployeeOption[];
  setTeacherObjs: (value: EmployeeOption[]) => void;
};

export function ReportTeacherField({
  label,
  formik,
  teacherObjs,
  setTeacherObjs,
  fetchTeacherOptions,
}: Props) {
  return (
    <Grid size={{ xs: 12, sm: 6 }}>
      <ShakingTextField error={!!(formik.touched.teachers && formik.errors.teachers)}>
        <PaginatedSearchSelect
          multiple
          disableCloseOnSelect
          label={label}
          fetchOptions={fetchTeacherOptions}
          value={teacherObjs}
          onChange={(_: unknown, newValues: EmployeeOption[]) => {
            const values = newValues || [];
            setTeacherObjs(values);
            formik.setFieldValue(
              'teachers',
              values.map((item) => item.id)
            );
          }}
          onBlur={() => formik.setFieldTouched('teachers', true)}
          getOptionLabel={(option: EmployeeOption) => option?.label || ''}
          isOptionEqualToValue={(option: EmployeeOption, val: EmployeeOption) =>
            option.id === val.id
          }
          debounceMs={400}
          minChars={0}
          size="small"
          fullWidth
          error={formik.touched.teachers && Boolean(formik.errors.teachers)}
          helperText={(formik.touched.teachers && formik.errors.teachers) as string}
        />
      </ShakingTextField>
    </Grid>
  );
}
