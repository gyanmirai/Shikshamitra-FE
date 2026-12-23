import type { RootState } from 'src/redux/store';
import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CheckBox, CheckBoxOutlineBlank } from '@mui/icons-material';
import { DocumentType, DocumentTypeArray } from 'src/enums/documnet-type';
import { DialogScrollContent } from 'src/components/customDialog';
import {
  Chip,
  Stack,
  Button,
  Checkbox,
  TextField,
  Autocomplete,
  DialogActions,
} from '@mui/material';
import {
  useCreateDocumentConfigurationMutation,
  useUpdateDocumentConfigurationMutation,
} from 'src/redux/hr/employeeApi';

export type StaffDocumentSetting = {
  id: string;
  title: string;
  documentTypes: DocumentType[];
  documentSize: number;
};

const documentSizeMessage = 'Enter a whole number from 1 to 20 MB';

export const DocumentForm = ({
  handleClose,
  editData,
}: {
  handleClose?: () => void;
  editData?: StaffDocumentSetting;
}) => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const [createDocumentConfiguration, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreateDocumentConfigurationMutation,
  });
  const [updateDocumentConfiguration, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateDocumentConfigurationMutation,
  });

  const { values, setFieldValue, handleSubmit, errors, touched, handleChange, handleBlur } =
    useFormik<{
      title: string;
      documentType: { label: string; value: number }[];
      documentSize: number;
    }>({
      initialValues: {
        title: editData?.title || '',
        documentType:
          editData?.documentTypes?.map((item) => ({ label: DocumentType[item], value: item })) ||
          [],
        documentSize: editData?.documentSize || 5,
      },
      validateOnChange: true,
      validateOnBlur: true,
      validationSchema: Yup.object().shape({
        title: Yup.string()
          .trim()
          .required('Document name is required')
          .matches(/^[A-Za-z ]+$/, 'Use only letters A to Z and spaces'),
        documentType: Yup.array()
          .min(1, 'Select at least one accepted format')
          .required('Select at least one accepted format'),
        documentSize: Yup.number()
          .typeError(documentSizeMessage)
          .required('Document size is required')
          .min(1, documentSizeMessage)
          .max(20, documentSizeMessage)
          .integer(documentSizeMessage),
      }),
      onSubmit: async (formikValues) => {
        const body = {
          title: formikValues.title.trim(),
          documentTypes: formikValues.documentType.map((item) => item.value),
          documentSize: formikValues.documentSize,
        };
        try {
          if (editData) {
            await updateDocumentConfiguration({ id: editData.id, body }).unwrap();
          } else {
            await createDocumentConfiguration({ academicYearId: currentYear?.id, body }).unwrap();
          }
        } catch {
          return;
        }
        shikshaMitraToast.success({
          message: editData ? 'Document updated successfully' : 'Document added successfully',
        });
        handleClose?.();
      },
    });

  return (
    <>
      <DialogScrollContent>
        <Stack spacing={3}>
          <ShakingTextField error={touched.title && Boolean(errors.title)}>
            <TextField
              fullWidth
              size="small"
              label="Document Name *"
              name="title"
              value={values.title}
              onChange={handleChange}
              onBlur={handleBlur}
              error={touched.title && Boolean(errors.title)}
              helperText={touched.title && errors.title}
            />
          </ShakingTextField>

          <ShakingTextField error={touched.documentSize && Boolean(errors.documentSize)}>
            <TextField
              label="Document Size (MB) *"
              value={values.documentSize}
              size="small"
              type="number"
              name="documentSize"
              fullWidth
              inputProps={{ min: 1, max: 20 }}
              onChange={handleChange}
              onBlur={handleBlur}
              helperText={touched.documentSize && errors.documentSize}
              error={touched.documentSize && Boolean(errors.documentSize)}
            />
          </ShakingTextField>

          <ShakingTextField error={touched.documentType && Boolean(errors.documentType)}>
            <Autocomplete
              multiple
              options={DocumentTypeArray}
              disableCloseOnSelect
              getOptionLabel={(option) => option.label}
              value={values.documentType}
              onChange={(event, newValue) => setFieldValue('documentType', newValue || [])}
              isOptionEqualToValue={(option, value) => option.value === value.value}
              renderOption={({ key, ...props }, option, { selected }) => (
                <li key={key} {...props}>
                  <Checkbox
                    icon={<CheckBoxOutlineBlank />}
                    checkedIcon={<CheckBox />}
                    style={{ marginRight: 8 }}
                    checked={selected}
                  />
                  {option.label}
                </li>
              )}
              renderTags={(value, getTagProps) =>
                value.map((option, index) => (
                  <Chip
                    label={option.label}
                    {...getTagProps({ index })}
                    key={index}
                    variant="soft"
                    size="small"
                  />
                ))
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Accepted Format *"
                  value={`${values.documentType?.length || 0} Document Selected`}
                  size="small"
                  error={touched.documentType && Boolean(errors.documentType)}
                  helperText={
                    touched.documentType &&
                    typeof errors.documentType === 'string' &&
                    errors.documentType
                  }
                />
              )}
            />
          </ShakingTextField>
        </Stack>
      </DialogScrollContent>

      <DialogActions sx={{ p: 2 }}>
        <Button
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          variant="outlined"
          onClick={handleClose}
          size="small"
        >
          Cancel
        </Button>
        <Button
          startIcon={
            <Iconify
              icon={editData ? GlobalIcons.edit : GlobalIcons.submit}
              width={editData ? 16 : 20}
              height={editData ? 16 : 20}
            />
          }
          loading={isLoading || isUpdateLoading}
          variant="contained"
          onClick={() => handleSubmit()}
          size="small"
        >
          {editData ? 'Update' : 'Submit'}
        </Button>
      </DialogActions>
    </>
  );
};
