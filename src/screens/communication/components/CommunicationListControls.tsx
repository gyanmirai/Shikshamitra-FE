import type { ReactNode } from 'react';
import type { LabelColor } from 'src/components/label';
import type { CommunicationAcademicScope } from 'src/redux/communication/communicationTypes';

import { skipToken } from '@reduxjs/toolkit/query';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { Box, Card, Tab, Tabs, Button, Skeleton } from '@mui/material';
import { useGetAcademicHierarchyQuery } from 'src/redux/board/boardApi';

const communicationFilterField = {
  sx: { width: { xs: '100%', sm: 180 }, maxWidth: '100%' },
};

const ALL = 'all';

const toScopeId = (value: string | number) => (value === ALL ? undefined : String(value));

const toOptions = (label: string, items: { id: string; name: string }[]) => [
  { value: ALL, label },
  ...items.map((item) => ({ value: item.id, label: item.name })),
];

export function CommunicationAcademicFilters({
  academicYearId,
  scope,
  onChange,
  skeletonLoading = false,
}: {
  academicYearId?: string;
  scope: CommunicationAcademicScope;
  onChange: (scope: CommunicationAcademicScope) => void;
  skeletonLoading?: boolean;
}) {
  const hierarchy = useGetAcademicHierarchyQuery(academicYearId ?? skipToken);
  const boards = hierarchy.currentData?.items ?? [];
  const mediums = boards.find((item) => item.id === scope.boardId)?.educationMediums ?? [];
  const stages = mediums.find((item) => item.id === scope.mediumId)?.educationMediumStages ?? [];
  const classes = stages.flatMap((stage) => stage.standards ?? []);
  const divisions = classes.find((item) => item.id === scope.classId)?.divisions ?? [];

  if (skeletonLoading && hierarchy.isFetching) {
    return (
      <Box
        role="status"
        aria-label="Loading academic filters"
        aria-busy="true"
        sx={{ width: 1, display: 'flex', flexWrap: 'wrap', gap: 1 }}
      >
        {['board', 'medium', 'class', 'division'].map((field) => (
          <Skeleton
            key={field}
            aria-hidden
            variant="rounded"
            height={36}
            {...communicationFilterField}
          />
        ))}
      </Box>
    );
  }

  return (
    <>
      <CustomSelect
        label="Board"
        multiple={false}
        size="small"
        formControlProps={communicationFilterField}
        value={scope.boardId ?? ALL}
        options={toOptions('All boards', boards)}
        isLoading={hierarchy.isFetching && !hierarchy.currentData}
        disabled={!academicYearId || !hierarchy.currentData}
        onChange={(value) => onChange({ boardId: toScopeId(value) })}
      />
      <CustomSelect
        label="Medium"
        multiple={false}
        size="small"
        formControlProps={communicationFilterField}
        value={scope.mediumId ?? ALL}
        options={toOptions('All mediums', mediums)}
        disabled={!scope.boardId || !mediums.length}
        onChange={(value) => onChange({ boardId: scope.boardId, mediumId: toScopeId(value) })}
      />
      <CustomSelect
        label="Class"
        multiple={false}
        size="small"
        formControlProps={communicationFilterField}
        value={scope.classId ?? ALL}
        options={toOptions('All classes', classes)}
        disabled={!scope.mediumId || !classes.length}
        onChange={(value) =>
          onChange({
            boardId: scope.boardId,
            mediumId: scope.mediumId,
            classId: toScopeId(value),
          })
        }
      />
      <CustomSelect
        label="Division"
        multiple={false}
        size="small"
        formControlProps={communicationFilterField}
        value={scope.divisionId ?? ALL}
        options={toOptions('All divisions', divisions)}
        disabled={!scope.classId || !divisions.length}
        onChange={(value) => onChange({ ...scope, divisionId: toScopeId(value) })}
      />
      {hierarchy.isError && (
        <Button size="small" color="inherit" onClick={hierarchy.refetch}>
          Retry academic filters
        </Button>
      )}
    </>
  );
}
export function CommunicationCreateButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      size="small"
      variant="contained"
      color="inherit"
      startIcon={<Iconify icon={GlobalIcons.addIcon} />}
      aria-label={`Add ${label.toLowerCase()}`}
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

export function CommunicationListFilters({
  label,
  children,
  action,
}: {
  label: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card
      component="section"
      aria-label={label}
      sx={{
        p: 1,
        gap: 1,
        flexShrink: 0,
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: { xs: 'stretch', sm: 'center' },
        boxShadow: 'var(--shadows-4)',
      }}
    >
      <Box sx={{ display: 'flex', flex: 1, minWidth: 0, flexWrap: 'wrap', gap: 1 }}>{children}</Box>
      {action && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', flexShrink: 0 }}>{action}</Box>
      )}
    </Card>
  );
}

export function CommunicationStatusTabs<T extends string | number>({
  label,
  value,
  options,
  onChange,
  loadingCounts = false,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; color: LabelColor; count?: number }[];
  onChange: (value: T) => void;
  loadingCounts?: boolean;
}) {
  return (
    <Card
      sx={{ pl: 2, pr: 1, borderRadius: 1.5, flexShrink: 0, mb: 1, boxShadow: 'var(--shadows-4)' }}
    >
      <Tabs
        aria-label={label}
        aria-busy={loadingCounts || undefined}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        value={value}
        onChange={(_, next: T) => onChange(next)}
        sx={{ '& .MuiTabs-list': { gap: 2 } }}
      >
        {options.map((option) => (
          <Tab
            key={option.value}
            value={option.value}
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {option.label}
                {loadingCounts ? (
                  <Skeleton aria-hidden variant="rounded" width={24} height={24} />
                ) : (
                  <Label color={option.color}>{option.count ?? '—'}</Label>
                )}
              </Box>
            }
          />
        ))}
      </Tabs>
    </Card>
  );
}
