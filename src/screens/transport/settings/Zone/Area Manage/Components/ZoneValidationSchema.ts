import * as Yup from 'yup';

export const zoneValidationSchema = Yup.object().shape({
  zoneName: Yup.string()
    .required('Enter a zone or area name.')
    .test('min-length', 'Enter at least 2 characters.', (value) =>
      value ? value.replace(/\s/g, '').length >= 2 : false
    )
    .test('max-length', 'Enter no more than 50 characters, excluding spaces.', (value) =>
      value ? value.replace(/\s/g, '').length <= 50 : true
    ),
  description: Yup.string().max(500, 'Enter no more than 500 characters.'),
});
