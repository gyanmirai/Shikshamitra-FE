'use client';

import { ConcessionRequestStatusEnum } from 'src/redux/finance/ConcessionManagement/types';
import type { RootState } from 'src/redux/store';
import type { ConcessionApplication } from 'src/redux/finance/ConcessionManagement/types';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Add } from '@mui/icons-material';
import { Iconify } from 'src/components/iconify';
import { Box, Card, Button } from '@mui/material';
import { useBoolean } from 'src/hooks/use-boolean';
import { useDispatch, useSelector } from 'react-redux';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { useFinanceAcademicFilters } from 'src/screens/finance/hooks/useFinanceAcademicFilters';

import StudentConcessionTable from './Components/StudentConcessionTable';
import { FinanceListSkeleton, FinancePageSkeleton } from '../components/FinanceContentSkeletons';

import type { IStudentInfo } from './type';

const ConcessionRequestForm = dynamic(() => import('./Components/ConcessionRequestForm'), {
  loading: () => <FinancePageSkeleton label="Loading concession request" />,
});
const ViewConcessionRequest = dynamic(() => import('../ConcessionAdmin/ConcessionAdminViewForm'), {
  loading: () => <FinancePageSkeleton label="Loading concession details" />,
});
const ReasonApprovalForm = dynamic(() => import('./Components/ConcessionRequestApprove'), {
  loading: () => <FinanceListSkeleton label="Loading concession decision" rows={2} />,
});

const Concession = () => {
  // Redux state and dispatch
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canAdd = hasGrantedPermission(permissions, financePermissions.fees.concessionActions.add);
  // Redux dispatch function for dispatching actions to update the store
  const dispatch = useDispatch();
  // Boolean state to control the visibility of add concession request modal/form
  const addConcessionRequest = useBoolean();
  const [requestBusy, setRequestBusy] = useState(false);
  const [initialTab, setInitialTab] = useState<'pending' | 'approved'>('pending');
  const viewConcessionRequest = useBoolean();
  const onViewAllConcession = useBoolean();
  const academicFilters = useFinanceAcademicFilters();

  const [selectedConcession, setSelectedConcession] = useState<IStudentInfo | null>(null);

  const [rejectionRequest, setRejectionRequest] = useState<ConcessionApplication | null>(null);
  const confirmClose = useBoolean();

  const completeClose = () => {
    addConcessionRequest.onFalse();
    viewConcessionRequest.onFalse();
    setSelectedConcession(null);
    dispatch(setIsChanges(false));
    confirmClose.onFalse();
  };

  const handleClose = (_e?: unknown, isSubmit?: boolean) => {
    if (requestBusy && !isSubmit) return;
    if (!isSubmit && isChanges) {
      confirmClose.onTrue();
      return;
    }

    completeClose();
  };

  // State to store the selected student concession data
  // null when no student is selected
  const [selectedConcessionForView, setSelectedConcessionForView] = useState<IStudentInfo | null>(
    null
  );

  return (
    <Box
      sx={{
        height: '100%',
        minHeight: 0,
        overflow:
          !addConcessionRequest.value && !viewConcessionRequest.value ? 'hidden' : undefined,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {addConcessionRequest.value ? (
        <FormBusyRegion busy={requestBusy} showOverlay={false} label="Saving concession request…">
          <CustomBreadcrumbs
            description="View and manage student concession requests."
            heading={
              selectedConcession?.sourceRequestId
                ? 'Replacement Concession Request'
                : selectedConcession
                  ? 'Update Concession Request'
                  : 'Concession Request'
            }

            links={[
              { name: 'Finance', href: financePaths.dashboard },
              { name: 'Fees', href: financePaths.concession },
              {
                name: 'Concessions',
                href: financePaths.concession,
                onClick(e) {
                  handleClose(null, false);
                },
              },
              {
                name: selectedConcession?.sourceRequestId
                  ? 'Replacement Concession Request'
                  : selectedConcession
                    ? 'Update Concession Request'
                    : 'Concession Request',
              },
            ]}
            isBack
            onBack={() => {
              handleClose(null, false);
            }}
          />
        </FormBusyRegion>
      ) : !viewConcessionRequest.value ? (
        <CustomBreadcrumbs
          description="View and manage student concession requests."
          heading="Concessions"

          links={[
            { name: 'Finance', href: financePaths.dashboard },
            { name: 'Fees', href: financePaths.concession },
            { name: 'Concessions', href: financePaths.concession },
          ]}
        />
      ) : null}

      {/* Show table only when no dialog is open */}
      {!addConcessionRequest.value && !viewConcessionRequest.value && (
        <StudentConcessionTable
          initialTab={initialTab}
          primaryAction={
            canAdd ? (
              <Button
                onClick={addConcessionRequest.onTrue}
                size="small"
                startIcon={<Add />}
                variant="contained"
                sx={{ px: 4 }}
              >
                Add Concession Request
              </Button>
            ) : undefined
          }
          onRequestConcession={(data) => {
            setSelectedConcession(data);
            addConcessionRequest.onTrue();
          }}
          onViewConcession={(data) => {
            setSelectedConcessionForView(data);
            viewConcessionRequest.onTrue();
          }}
          onViewAllConcession={(data) => {
            setSelectedConcession(data);
            onViewAllConcession.onTrue();
          }}
          onReject={setRejectionRequest}
          onAddConcession={() => {
            setSelectedConcession(null);
            addConcessionRequest.onTrue();
          }}
          onEditConcession={(data) => {
            setSelectedConcession(data);
            addConcessionRequest.onTrue();
          }}
          academicFilters={academicFilters}
        />
      )}

      {/* Show add request form when add dialog is open */}
      {addConcessionRequest.value && (
        <Card sx={{ height: '100%', boxShadow: 'var(--shadows-4)' }}>
          <ConcessionRequestForm
            scopeOptions={academicFilters.canViewAllTenant ? null : academicFilters.scopeOptions}
            onBusyChange={setRequestBusy}
            open={addConcessionRequest.value}
            onClose={handleClose}
            onSaved={(status) => setInitialTab(
              status === ConcessionRequestStatusEnum.APPROVED ? 'approved' : 'pending'
            )}
            student={selectedConcession as IStudentInfo}
            editData={selectedConcession as any}
            defaultBoardId={academicFilters.selectedBoard}
            defaultMediumId={academicFilters.selectedMedium}
            defaultStandardId={
              academicFilters.selectedStandardId !== 'All Classes'
                ? academicFilters.selectedStandardId
                : ''
            }
            defaultDivisionId={
              academicFilters.selectedDivisionId !== 'All Divisions'
                ? academicFilters.selectedDivisionId
                : ''
            }
          />
        </Card>
      )}

      {/* Show view request form when view dialog is open */}
      {viewConcessionRequest.value && (
        <ViewConcessionRequest
          student={selectedConcessionForView}
          renderHeader={() => (
            <CustomBreadcrumbs
              description="View and manage student concession requests."
              heading="View Concession"
              links={[
                { name: 'Finance', href: financePaths.dashboard },
                { name: 'Fees' },
                {
                  name: 'Concessions',
                  href: financePaths.concession,
                  onClick() {
                    viewConcessionRequest.onFalse();
                    setSelectedConcessionForView(null);
                  },
                },
                { name: 'View Concession' },
              ]}
              isBack
              onBack={() => handleClose(null, false)}
            />
          )}
          onEdit={(request) => {
            if (!selectedConcessionForView) return;
            setSelectedConcession({
              ...selectedConcessionForView,
              ...request,
              id: request.studentConcessionTypeRequestId,
              concessionRequestId: request.studentConcessionTypeRequestId,
            });
            viewConcessionRequest.onFalse();
            addConcessionRequest.onTrue();
          }}
          onClose={() => {
            viewConcessionRequest.onFalse();
            setSelectedConcessionForView(null);
          }}
        />
      )}

      {rejectionRequest && (
        <ReasonApprovalForm
          asDialog
          onClose={() => setRejectionRequest(null)}
          selectedConcession={rejectionRequest}
        />
      )}
      <ConfirmDialog
        open={confirmClose.value}
        onClose={confirmClose.onFalse}
        title="Discard unsaved changes?"
        content="Your unsaved concession request changes will be lost when you leave this form."
        icon="warning"
        action={
          <Button
            startIcon={<Iconify icon="mdi:exit-to-app" />}
            color="error"
            variant="contained"
            onClick={completeClose}
          >
            Discard & leave
          </Button>
        }
      />
    </Box>
  );
};

export default Concession;
