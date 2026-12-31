import type { FormikProps } from 'formik';
import type { Division } from 'src/types/school';

import Grid from '@mui/material/Grid';
import ShakingTextField from 'src/components/shaking-text-field';
import { ResponsiveMultiSelect } from 'src/components/responsiveMultiSelect';

import { getDisplayValues, resolveMultiSelectValues } from './report-selection';

type Props = {
  formik: Pick<
    FormikProps<{ standards: string; divisions: string[] }>,
    'values' | 'errors' | 'touched' | 'setFieldValue'
  >;
  isRequired: (name: string) => boolean;
  allDivision: Division[];
};

export function ReportDivisionField({ formik, isRequired, allDivision }: Props) {
  return (
    <Grid size={{ xs: 12, sm: 6 }}>
      <ShakingTextField error={!!formik.errors.divisions && !!formik.touched.divisions}>
        <ResponsiveMultiSelect
          label={`Division${isRequired('divisions') ? ' *' : ''}`}
          options={[{ id: 'all', name: 'All' }, ...allDivision]}
          value={getDisplayValues(formik.values.divisions)}
          getOptionLabel={(opt) => opt?.name}
          getOptionValue={(opt) => opt?.id}
          disabled={!formik.values.standards}
          onChange={(selectedValues) => {
            const allRealIds = allDivision.map((d) => d.id);
            formik.setFieldValue(
              'divisions',
              resolveMultiSelectValues(selectedValues, formik.values.divisions, allRealIds)
            );
          }}
          error={!!(formik.touched.divisions && formik.errors.divisions)}
          helperText={
            formik.touched.divisions && typeof formik.errors.divisions === 'string'
              ? formik.errors.divisions
              : undefined
          }
        />
      </ShakingTextField>
    </Grid>
  );
}
