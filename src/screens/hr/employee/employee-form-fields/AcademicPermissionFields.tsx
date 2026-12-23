import type { ComponentProps } from 'react';
import type { FormikProps } from 'formik';
import type { AccessSelection } from 'src/utils/academicHierarchyUtils';

import { useRef, useState, useEffect } from 'react';
import { BoardScreenStep } from 'src/screens/security/accessControl';

import type { FieldsType } from './types';

const emptySelection = {
  boards: [] as string[],
  mediums: [] as string[],
  organizations: [] as string[],
  standards: [] as string[],
  divisions: [] as string[],
};

type AcademicProps = {
  allBoards?: ComponentProps<typeof BoardScreenStep>['boards'];
  formik: Pick<FormikProps<{ academicPermission: AccessSelection }>, 'values' | 'setFieldValue'>;
};

function RenderAcademicPermissionFields(props: AcademicProps) {
  const { allBoards, formik } = props;

  const [checkedItem, setCheckedItemLocal] = useState(
    formik?.values?.academicPermission || emptySelection
  );

  // Track whether the current checkedItem was set by user interaction (not from API sync)
  // to avoid overwriting user edits when formik re-renders
  const userEditedRef = useRef(false);

  useEffect(() => {
    if (!userEditedRef.current) {
      const val = formik?.values?.academicPermission;
      if (val) {
        setCheckedItemLocal(val);
      }
    }
  }, [formik?.values?.academicPermission]);

  const setCheckedItem = (value: AccessSelection) => {
    userEditedRef.current = true;
    setCheckedItemLocal(value);
    formik.setFieldValue('academicPermission', value);
  };

  const setSelectedData = (value: AccessSelection) => {
    formik.setFieldValue('academicPermissionSelectedData', value);
  };

  return (
    <BoardScreenStep
      boards={allBoards}
      checkedItem={checkedItem}
      setCheckedItem={setCheckedItem}
      setSelectedData={setSelectedData}
    />
  );
}

export const AcademicPermissionFields: FieldsType[] = [
  {
    type: 'text',
    label: 'Academic Permission',
    name: 'academicPermission',
    gridProps: { size: { xs: 12, md: 12 }, sx: { height: '100%', width: '100%' } },
    renderComp(props: AcademicProps) {
      return <RenderAcademicPermissionFields {...props} />;
    },
  },
];
