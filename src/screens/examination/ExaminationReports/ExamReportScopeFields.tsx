import type { FormikProps } from 'formik';
import type { Standards, Organization } from 'src/types/school';

import Grid from '@mui/material/Grid';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';

interface ScopeProps {
  formik: Pick<
    FormikProps<{ organizations: string; standards: string }>,
    'values' | 'errors' | 'touched' | 'setFieldValue' | 'setFieldTouched'
  >;
  showField: (field: string) => boolean;
  isRequired: (field: string) => boolean;
}

export function ReportOrganizationField({
  formik,
  showField,
  isRequired,
  allOrganization,
}: ScopeProps & { allOrganization: Organization[] }) {
  if (!showField('organizations')) return null;
  return (
    <Grid size={{ xs: 12, sm: 6 }}>
      <ShakingTextField error={!!formik.errors.organizations && !!formik.touched.organizations}>
        <CustomSelect
          label={`Organization${isRequired('organizations') ? ' *' : ''}`}
          options={allOrganization}
          value={formik.values.organizations}
          labelKey="name"
          valueKey="id"
          onChange={(val) => formik.setFieldValue('organizations', val as string)}
          onBlur={() => formik.setFieldTouched('organizations', true)}
          error={formik.touched.organizations && Boolean(formik.errors.organizations)}
          helperText={
            formik.touched.organizations && typeof formik.errors.organizations === 'string'
              ? formik.errors.organizations
              : undefined
          }
          formControlProps={{ sx: { maxWidth: 'unset', width: '100%' } }}
        />
      </ShakingTextField>
    </Grid>
  );
}

export function ReportClassField({
  formik,
  showField,
  isRequired,
  allClass,
}: ScopeProps & { allClass: Standards[] }) {
  if (!showField('standards')) return null;
  return (
    <Grid size={{ xs: 12, sm: 6 }}>
      <ShakingTextField error={!!formik.errors.standards && !!formik.touched.standards}>
        <CustomSelect
          label={`Class${isRequired('standards') ? ' *' : ''}`}
          options={allClass}
          value={formik.values.standards}
          labelKey="name"
          valueKey="id"
          disabled={!formik.values.organizations}
          onChange={(val) => formik.setFieldValue('standards', val as string)}
          onBlur={() => formik.setFieldTouched('standards', true)}
          error={formik.touched.standards && Boolean(formik.errors.standards)}
          helperText={(formik.touched.standards && formik.errors.standards) as string}
          formControlProps={{ sx: { maxWidth: 'unset', width: '100%' } }}
        />
      </ShakingTextField>
    </Grid>
  );
}

export function ReportScopeFields({
  allClass,
  allOrganization,
  ...scope
}: ScopeProps & {
  allClass: Standards[];
  allOrganization: Organization[];
}) {
  return (
    <>
      <ReportOrganizationField {...scope} allOrganization={allOrganization} />
      <ReportClassField {...scope} allClass={allClass} />
    </>
  );
}

type ExamProps = {
  formik: Pick<FormikProps<{ exam: string }>, 'values' | 'errors' | 'touched' | 'setFieldValue'>;
  isRequired: (name: string) => boolean;
  examOptions: { id: string; name: string }[];
  shouldLoadExams: boolean;
  loading: boolean;
  examNoOptionsMessage: string;
};

export function ReportExamField({
  formik,
  isRequired,
  examOptions,
  shouldLoadExams,
  loading,
  examNoOptionsMessage,
}: ExamProps) {
  return (
    <Grid size={{ xs: 12, sm: 6 }}>
      <ShakingTextField error={!!formik.errors.exam && !!formik.touched.exam}>
        <CustomSelect
          label={`Exam${isRequired('exam') ? ' *' : ''}`}
          options={examOptions}
          labelKey="name"
          valueKey="id"
          value={formik.values.exam}
          onChange={(value) => formik.setFieldValue('exam', value)}
          error={formik.touched.exam && Boolean(formik.errors.exam)}
          helperText={(formik.touched.exam && formik.errors.exam) as string}
          disabled={!shouldLoadExams}
          isLoading={loading}
          noOptionsMessage={examNoOptionsMessage}
          formControlProps={{ sx: { maxWidth: 'unset', width: '100%' } }}
        />
      </ShakingTextField>
    </Grid>
  );
}
