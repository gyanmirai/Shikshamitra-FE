import type { ConfigType } from 'dayjs';
import type { PayrollComponentOption } from 'src/redux/hr/payroll-component-options';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  useGetEarningComponentsQuery,
  useGetDeductionComponentsQuery,
} from 'src/redux/hr/employee-payroll-api';
import {
  Box,
  Chip,
  Button,
  Checkbox,
  TextField,
  Typography,
  Autocomplete,
  DialogActions,
  CircularProgress,
} from '@mui/material';

export type StaffSalaryComponent = Partial<PayrollComponentOption> & {
  _id?: string;
  componentId?: string;
  name?: string;
  amount?: number | string | null;
  percentage?: number | null;
  applicableMonth?: ConfigType;
  isTemp?: boolean;
  usesMasterValue?: boolean;
  semanticType?: string;
};

type ComponentChoice = StaffSalaryComponent & { __selectAll?: boolean };

const getId = (item: StaffSalaryComponent) => item._id ?? item.componentId ?? item.id;

type Props = {
  open: boolean;
  onClose: () => void;
  onAdd: (selected: StaffSalaryComponent[]) => void;
  type: 'earning' | 'deduction';
  employeeId?: string;
  values?: StaffSalaryComponent[];
};

export default function PayrollComponentDialog({
  values: componentValues,
  open,
  onClose,
  onAdd,
  type,
  employeeId,
}: Props) {
  const { data: components, isLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation:
      type === 'earning' ? useGetEarningComponentsQuery : useGetDeductionComponentsQuery,
    params: {},
  });

  const options: StaffSalaryComponent[] = components?.items ?? [];
  const autocompleteOptions: ComponentChoice[] =
    isLoading || !options.length ? [] : [{ __selectAll: true }, ...options];
  const optionsById = new Map(options.map((item) => [getId(item), item]));
  const selectedOptions = (items: StaffSalaryComponent[]) =>
    items.map((item) => optionsById.get(getId(item))).filter((item) => item !== undefined);

  const formik = useFormik({
    initialValues: {
      selectedComponents: selectedOptions(componentValues ?? []),
    },
    enableReinitialize: true,
    validationSchema: Yup.object({
      selectedComponents: Yup.array().min(1, 'Please select at least one Component'),
    }),
    onSubmit: (values, { resetForm }) => {
      onAdd(values.selectedComponents);
      resetForm();
      onClose();
    },
  });

  const syncedValue = selectedOptions(formik.values.selectedComponents);

  const handleClose = () => {
    formik.resetForm();
    onClose();
  };
  useFormikErrorFocus(formik);

  return (
    <CustomDialog
      open={open}
      handleClose={handleClose}
      formProps={{
        onSubmit: (event) => {
          event.preventDefault();
          formik.handleSubmit();
        },
        noValidate: true,
      }}
      title={
        <Box display="flex" flexDirection="row" gap={1} alignItems="center">
          <Typography variant="h5">
            Add {type === 'earning' ? 'Earning' : 'Deduction'} Components
          </Typography>
          {syncedValue.length > 0 && (
            <Chip
              label={`${syncedValue.length} selected`}
              size="small"
              color={type === 'earning' ? 'success' : 'error'}
              variant="soft"
              sx={{ fontWeight: 700, fontSize: '0.7rem' }}
            />
          )}
          <CustomTooltip
            sx={{ textAlign: 'justify' }}
            arrow
            placement="right"
            title={`Add ${type === 'earning' ? 'Earning' : 'Deduction'} Components to the staff's payroll`}
          >
            <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
          </CustomTooltip>
        </Box>
      }
      maxWidth="sm"
    >
      <DialogScrollContent>
        <Autocomplete
          multiple
          fullWidth
          loading={isLoading}
          loadingText={
            <Box display="flex" alignItems="center" gap={1} justifyContent="center" py={1.5}>
              <CircularProgress size={20} color="inherit" />
              <Typography variant="body2" color="text.secondary">
                Loading components...
              </Typography>
            </Box>
          }
          size="small"
          options={autocompleteOptions}
          getOptionLabel={(option) =>
            option.__selectAll
              ? 'Select all components'
              : option?.earningComponentName || option?.deductionComponentName || ''
          }
          isOptionEqualToValue={(option, value) =>
            !option.__selectAll && getId(option) === getId(value)
          }
          disableCloseOnSelect
          slotProps={{
            chip: {
              size: 'small',
              variant: 'soft',
            },
          }}
          renderOption={(props, option, { selected }) => {
            if (option.__selectAll) {
              const allSelected = syncedValue.length === options.length;
              const { key, ...optionProps } = props;
              return (
                <li key={key} {...optionProps} role="option" aria-selected={allSelected}>
                  <Checkbox
                    checked={allSelected}
                    tabIndex={-1}
                    inputProps={{ 'aria-hidden': true }}
                    size="small"
                    sx={{ mr: 1, p: 0.5 }}
                  />
                  <Typography variant="body2" fontWeight={600}>
                    {allSelected ? 'Deselect All' : 'Select All'}
                  </Typography>
                </li>
              );
            }
            const { key, ...restProps } = props;
            return (
              <li key={key} {...restProps}>
                <Checkbox
                  checked={selected}
                  tabIndex={-1}
                  inputProps={{ 'aria-hidden': true }}
                  size="small"
                  sx={{ mr: 1, p: 0.5 }}
                />
                {option?.earningComponentName || option?.deductionComponentName || ''}
              </li>
            );
          }}
          value={syncedValue}
          onChange={(_event, newValue) =>
            formik.setFieldValue(
              'selectedComponents',
              newValue.some((option) => option.__selectAll)
                ? syncedValue.length === options.length
                  ? []
                  : options
                : newValue
            )
          }
          renderInput={(params) => (
            <TextField
              {...params}
              name="selectedComponents"
              label="Components *"
              error={formik.touched.selectedComponents && Boolean(formik.errors.selectedComponents)}
              helperText={
                formik.touched.selectedComponents && (formik.errors.selectedComponents as string)
              }
            />
          )}
        />
      </DialogScrollContent>

      <DialogActions>
        <Button
          size="small"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={handleClose}
          variant="outlined"
        >
          Cancel
        </Button>
        <Button
          size="small"
          startIcon={<Iconify icon={GlobalIcons.submit} />}
          type="submit"
          disabled={isLoading || formik.isSubmitting}
          variant="contained"
        >
          Submit
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
