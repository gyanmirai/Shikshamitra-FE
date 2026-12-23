import type { FormikProps } from 'formik';

import { useGetPFQuery } from 'src/redux/PF/PFApi';
import { TextField, Autocomplete } from '@mui/material';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';

import type { EmployeeFormValues } from '../employee-form-initial-values';

interface RenderPfRulesProps {
  disabled?: boolean;
  formik: FormikProps<EmployeeFormValues>;
}

export const RenderPfRules = ({ disabled, formik }: RenderPfRulesProps) => {
  const { data: PFData, isLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetPFQuery,
    params: {},
  });

  const options: { id: string; name: string }[] = PFData?.items || [];
  const pfRuleValue = options.find((item) => item.id === formik.values.pfRule) || null;
  return (
    <ShakingTextField error={formik.touched.pfRule && Boolean(formik.errors.pfRule)}>
      <Autocomplete
        options={options}
        getOptionLabel={(option) => option?.name}
        renderInput={(params) => (
          <TextField
            {...params}
            label="PF Rule"
            size="small"
            fullWidth
            sx={{ width: '100%', minWidth: 'unset' }}
            error={formik.touched.pfRule && Boolean(formik.errors.pfRule)}
            helperText={formik.touched.pfRule && (formik.errors.pfRule as string)}
          />
        )}
        value={pfRuleValue}
        onChange={(e, value) => {
          formik.setFieldValue('pfRule', value?.id);
        }}
        disabled={isLoading || disabled}
      />
    </ShakingTextField>
  );
};
