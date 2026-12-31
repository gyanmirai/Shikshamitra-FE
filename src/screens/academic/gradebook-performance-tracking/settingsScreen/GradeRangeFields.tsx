import type { FormikProps } from 'formik';

import { Grid, TextField } from '@mui/material';

type GradeRange = { grade: string; startRange: string | number; endRange: string | number };

export function GradeRangeFields<T extends GradeRange>({ formik }: { formik: FormikProps<T> }) {
  return (
    <>
      <Grid size={{ xs: 12 }}>
        <TextField
          fullWidth
          label="Grade"
          name="grade"
          size="small"
          value={formik.values.grade}
          onChange={formik.handleChange}
          error={formik.touched.grade && Boolean(formik.errors.grade)}
        />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          fullWidth
          label="Start Range"
          name="startRange"
          size="small"
          value={formik.values.startRange}
          onChange={formik.handleChange}
          error={formik.touched.startRange && Boolean(formik.errors.startRange)}
        />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          fullWidth
          label="End Range"
          name="endRange"
          size="small"
          value={formik.values.endRange}
          onChange={formik.handleChange}
          error={formik.touched.endRange && Boolean(formik.errors.endRange)}
        />
      </Grid>
    </>
  );
}
