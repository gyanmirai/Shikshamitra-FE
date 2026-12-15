'use client';

import type { RootState } from 'src/redux/store';

import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Box, Grid } from '@mui/material';
import { useBoolean } from 'src/hooks/use-boolean';
import { hasGrantedPermission } from 'src/utils/permissions';
import { instituteSetupPermissions } from 'src/constants/institute-setup';

import { AcademicSetupHeader } from './academic-setup-header';
import { AcademicSetupStatus } from './academic-setup-status';
import { AcademicSetupSidebar } from './academic-setup-sidebar';
import { AcademicSetupDetails } from './academic-setup-details';
import { AcademicSetupDialogs } from './academic-setup-dialogs';
import { AcademicSetupProgress } from './academic-setup-progress';
import { useAcademicSetupWorkspace } from './use-academic-setup-workspace';
import { AcademicSetupContext, useAcademicSetupContext } from './academic-setup-context';

import type { AcademicYearRecord } from './academic-setup-model';

const YearSetup = ({ initialYearId }: { initialYearId?: string } = {}) => {
  const workspace = useAcademicSetupWorkspace(initialYearId);
  const { isOnboarding } = useAcademicSetupContext();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canAdd = hasGrantedPermission(permissions, instituteSetupPermissions.academicSetupAdd);
  const canEdit = hasGrantedPermission(permissions, instituteSetupPermissions.academicSetupEdit);
  const detailsContext = useMemo(
    () => ({ isOnboarding, boards: workspace.boards }),
    [isOnboarding, workspace.boards]
  );
  const yearDialog = useBoolean();
  const boardDialog = useBoolean();
  const [editYear, setEditYear] = useState<AcademicYearRecord | null>(null);

  const openCreateYear = () => {
    setEditYear(null);
    yearDialog.onTrue();
  };
  const openEditYear = () => {
    if (!workspace.currentYear) return;
    setEditYear(workspace.currentYear);
    yearDialog.onTrue();
  };
  const closeYearDialog = () => {
    yearDialog.onFalse();
    setEditYear(null);
  };

  return (
    <Box
      data-testid="academic-hierarchy-screen"
      sx={{
        height: { xs: 'auto', md: '100%' },
        minHeight: 0,
        overflow: { xs: 'visible', md: 'hidden' },
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      <AcademicSetupHeader
        years={workspace.years}
        selectedYearId={workspace.selectedYearId}
        currentYear={workspace.currentYear}
        isLoading={workspace.isLoading}
        onSelectYear={workspace.selectYear}
        onCreateYear={canAdd ? openCreateYear : undefined}
        onEditYear={canEdit ? openEditYear : undefined}
        onAddBoard={canAdd ? boardDialog.onTrue : undefined}
      />

      <AcademicSetupProgress counts={workspace.counts} isLoading={workspace.isLoading} />

      <Box data-testid="academic-hierarchy-workspace" sx={{ flex: 1, minHeight: 0 }}>
        {workspace.isError ? (
          <AcademicSetupStatus kind="error" onRetry={workspace.retry} />
        ) : workspace.isLoading && !workspace.currentYear ? (
          <AcademicSetupStatus kind="loading" />
        ) : (
          <Grid container spacing={1} sx={{ height: { xs: 'auto', md: '100%' }, minHeight: 0 }}>
            <Grid
              size={{ xs: 12, md: 4, lg: 3 }}
              sx={{
                minHeight: 0,
                height: { xs: 'auto', md: '100%' },
                overflow: { xs: 'visible', md: 'hidden' },
              }}
            >
              <AcademicSetupSidebar
                nodes={workspace.tree}
                selectedNodeId={workspace.selectedNode?.id}
                expandedNodes={workspace.expandedNodes}
                isLoading={workspace.isLoading}
                hasAcademicYear={Boolean(workspace.currentYear)}
                onSelect={workspace.selectNode}
                onToggleExpand={workspace.toggleExpanded}
                onCollapseAll={workspace.collapseAll}
                onAddBoard={canAdd ? boardDialog.onTrue : undefined}
                onCreateYear={canAdd ? openCreateYear : undefined}
              />
            </Grid>
            <Grid
              size={{ xs: 12, md: 8, lg: 9 }}
              sx={{
                minHeight: 0,
                height: { xs: 'auto', md: '100%' },
                overflow: { xs: 'visible', md: 'hidden' },
              }}
            >
              {workspace.currentYear && workspace.selectedNode ? (
                <AcademicSetupContext.Provider value={detailsContext}>
                  <AcademicSetupDetails
                    node={workspace.selectedNode}
                    currentYear={workspace.currentYear}
                    onSelectNode={workspace.selectNode}
                    onSelectCrumb={workspace.selectCrumb}
                    onAddBoard={canAdd ? boardDialog.onTrue : undefined}
                  />
                </AcademicSetupContext.Provider>
              ) : (
                <AcademicSetupStatus
                  kind="empty"
                  onCreateYear={canAdd ? openCreateYear : undefined}
                />
              )}
            </Grid>
          </Grid>
        )}
      </Box>

      <AcademicSetupDialogs
        boards={workspace.boards}
        currentYear={workspace.currentYear}
        editYear={editYear}
        isYearDialogOpen={yearDialog.value && (editYear ? canEdit : canAdd)}
        isBoardDialogOpen={boardDialog.value && canAdd}
        onCloseYearDialog={closeYearDialog}
        onCloseBoardDialog={boardDialog.onFalse}
      />
    </Box>
  );
};

export default YearSetup;
