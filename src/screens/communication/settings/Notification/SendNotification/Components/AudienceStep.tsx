'use client';

import type { FormikProps } from 'formik';

import { Checkbox, FormHelperText } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';

import { useAudienceStep } from '../hooks/useAudienceStep';

import type { IAudienceMember, INotificationSendSchema } from './type';

const AudienceStep = ({ formik }: { formik: FormikProps<INotificationSendSchema> }) => {
  const audience = useAudienceStep(formik);
  const selectedOnPage = audience.displayData.filter((member) => member.isSelect).length;

  return (
    <>
      <CustomizableTable
        tableId="communication-student-audience"
        tableTitle="Student audience"
        columns={[
          {
            id: 'selection',
            label: '',
            isSort: false,
            isFilter: false,
            renderColumn: () => (
              <Checkbox
                inputProps={{ 'aria-label': 'Select all students on this page' }}
                checked={selectedOnPage > 0 && selectedOnPage === audience.displayData.length}
                indeterminate={selectedOnPage > 0 && selectedOnPage < audience.displayData.length}
                onChange={(_, checked) => audience.selectRows(audience.displayData, checked)}
              />
            ),
            render: (_value, row) => {
              const member = row as IAudienceMember;
              return (
                <Checkbox
                  inputProps={{ 'aria-label': `Select ${member.name}` }}
                  checked={member.isSelect}
                  onChange={(_, checked) => audience.selectRows([member], checked)}
                />
              );
            },
          },
          { id: 'name', label: 'Name', isSort: false, isFilter: false },
          { id: 'division', label: 'Division', isSort: false, isFilter: false },
          { id: 'identifier', label: 'GR No.', isSort: false, isFilter: false },
          { id: 'rollNumber', label: 'Roll No.', isSort: false, isFilter: false },
        ]}
        data={audience.displayData}
        isLoading={audience.isFetching}
        error={audience.error}
        onRetry={audience.refetch}
        isFilter={false}
        showExport={false}
        serverSidePagination
        serverSideSearch
        page={audience.page}
        rowsPerPage={audience.pageSize}
        rowsPerPageOptions={[10, 25, 50]}
        totalCount={audience.totalCount}
        onServerPagination={audience.changePage}
        onServerSearch={audience.changeSearch}
      />
      {formik.touched.members && formik.errors.members && (
        <FormHelperText error>{String(formik.errors.members)}</FormHelperText>
      )}
    </>
  );
};

export default AudienceStep;
