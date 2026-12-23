import type { RootState } from 'src/redux/store';

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { Alert, Button } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useLazyGetEmployeeByIdQuery } from 'src/redux/hr/employeeApi';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';

import EmployeeViewSkeleton from './employee-view-skeleton';

const EmployeeView = dynamic(() => import('./employee-view'), {
  loading: () => <EmployeeViewSkeleton />,
});

export default function EmployeeProfile({
  searchParams,
  setSearchParams,
}: {
  searchParams: Record<string, string>;
  setSearchParams: (key: string, value: string) => void;
}) {
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const dispatch = useDispatch();
  const employeeId = searchParams.employee?.trim();
  const [getEmployeeById, query] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useLazyGetEmployeeByIdQuery,
    popupConfig: { error: false },
  });

  useEffect(() => {
    if (employeeId) getEmployeeById(employeeId);
  }, [getEmployeeById, employeeId]);

  const current = query.originalArgs === employeeId;
  const isError = current && query.isError;
  const employee = current && !isError ? query.currentData : undefined;
  const status = Number(query.error?.status);
  const accessDenied = status === 401 || status === 403;
  const heading = employee?.fullName ? `${employee.fullName} Profile` : 'Staff Profile';
  const goBack = () => {
    if (!isChanges || window.confirm('Are you sure you want to leave this page?')) {
      setSearchParams('employee', '');
      dispatch(setIsChanges(false));
    }
  };

  return (
    <>
      <CustomBreadcrumbs
        sx={{ flexShrink: 0 }}
        heading={heading}
        links={[
          { name: 'Staff Directory', onClick: goBack },
          { name: heading },
        ]}
        description={
          employee?.fullName
            ? `View and manage ${employee.fullName} information including personal details, documents, payroll, transportation, academic records and communications`
            : 'View and manage staff information, documents and employment records.'
        }
        isBack
        onBack={goBack}
      />
      {isError && status !== 404 ? (
        <Alert
          severity="error"
          action={!accessDenied && (
            <Button onClick={() => getEmployeeById(employeeId)}>Retry</Button>
          )}
        >
          {accessDenied
            ? 'This staff profile is unavailable with your current access.'
            : 'Could not load this staff profile. Check your connection and try again.'}
        </Alert>
      ) : (
        <EmployeeView
          employee={employee}
          isLoading={!employee && !isError}
          isError={isError}
          searchParams={searchParams}
          setSearchParams={setSearchParams}
        />
      )}
    </>
  );
}
