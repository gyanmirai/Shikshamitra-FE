'use client';

import type { RootState } from 'src/redux/store';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { FeedbackRow, FeedbackCriteria } from 'src/redux/communication/feedbackApi';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Typography } from '@mui/material';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import { hasGrantedPermission } from 'src/utils/permissions';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useGetFeedbackQueueQuery } from 'src/redux/communication/feedbackApi';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { communicationPaths, communicationPermissions } from 'src/constants/comminication-menu';

import SuggestionFeedbackDialog from './suggestionFeedbackDialog';
import {
  CommunicationListFilters,
  CommunicationAcademicFilters,
} from '../components/CommunicationListControls';

const initialCriteria: FeedbackCriteria = { skipCount: 0, maxResultCount: 10 };

const messageCell = (value: unknown) => (
  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
    {String(value || '—')}
  </Typography>
);

export default function SuggestionFeedbackScreen() {
  const year = useSelector((state: RootState) => state.globalState.currentYear);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canSend = hasGrantedPermission(permissions, communicationPermissions.feedbackAdd);
  const requestedFeedback = useSearchParams().get('hasFeedback');
  const [criteria, setCriteria] = useState<FeedbackCriteria>({
    ...initialCriteria,
    hasFeedback:
      requestedFeedback === 'true' ? true : requestedFeedback === 'false' ? false : undefined,
  });
  const [selected, setSelected] = useState<FeedbackRow | null>(null);
  const query = useGetFeedbackQueueQuery(criteria, { refetchOnMountOrArgChange: true });
  const data = query.currentData;
  const rows = useMemo(
    () => data?.items.map((row) => ({ ...row, senderName: row.senderName || 'Anonymous' })) ?? [],
    [data]
  );
  const { boardId, mediumId, classId, divisionId, scope } = criteria;

  useEffect(() => {
    setCriteria((current) => ({
      ...current,
      boardId: undefined,
      mediumId: undefined,
      classId: undefined,
      divisionId: undefined,
      skipCount: 0,
    }));
  }, [year?.id]);

  useEffect(() => {
    if (data && criteria.skipCount > 0 && criteria.skipCount >= data.totalCount) {
      setCriteria((current) => ({
        ...current,
        skipCount:
          Math.max(0, Math.ceil(data.totalCount / current.maxResultCount) - 1) *
          current.maxResultCount,
      }));
    }
  }, [data, criteria.skipCount]);

  const columns: IColumn[] = [
    {
      id: 'senderName',
      label: 'Sender',
      sticky: true,
      rowHeader: true,
      minWidth: 150,
      render: (value) => value || 'Anonymous',
      exportValue: (value) => String(value || 'Anonymous'),
    },
    { id: 'scope', label: 'Scope', minWidth: 100 },
    { id: 'title', label: 'Title', minWidth: 180, render: messageCell },
    { id: 'description', label: 'Suggestion', minWidth: 250, render: messageCell },
    {
      id: 'createdAt',
      label: 'Submitted on',
      minWidth: 170,
      render: (value) => dayjs(value).format('DD MMM YYYY, h:mm A'),
    },
    { id: 'feedback', label: 'Feedback', minWidth: 240, render: messageCell },
    ...(canSend
      ? [
          {
            id: 'action',
            label: 'Actions',
            sticky: true,
            stickyPosition: 'right' as const,
            excludeFromExport: true,
            disableRowAction: true,
            isSort: false,
            isFilter: false,
            minWidth: 100,
            render: (_: unknown, row: IData) =>
              row.feedback ? null : (
                <AdaptiveThreeDotsActions
                  actions={[
                    {
                      id: 'send-feedback',
                      label: 'Send feedback',
                      ariaLabel: `Send feedback for ${row.title}`,
                      icon: GlobalIcons.sendNotification,
                      onClick: () => setSelected(row as FeedbackRow),
                    },
                  ]}
                />
              ),
          },
        ]
      : []),
  ];

  return (
    <Box
      sx={{
        height: 1,
        minHeight: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      <CustomBreadcrumbs
        heading="Feedback"
        description="Review mobile Suggestion Box submissions and send feedback to the sender."
        links={[
          { name: 'Communication', href: communicationPaths.dashboard },
          { name: 'Feedback' },
        ]}
        sx={{ px: 1, flexShrink: 0 }}
      />
      <CommunicationListFilters label="Feedback filters">
        <CommunicationAcademicFilters
          academicYearId={year?.id}
          scope={{ boardId, mediumId, classId, divisionId }}
          onChange={(academicScope) =>
            setCriteria((current) => ({
              ...current,
              boardId: undefined,
              mediumId: undefined,
              classId: undefined,
              divisionId: undefined,
              ...academicScope,
              skipCount: 0,
            }))
          }
        />
        <CustomSelect
          label="Scope"
          multiple={false}
          size="small"
          formControlProps={{ sx: { width: { xs: '100%', sm: 180 } } }}
          value={scope ?? 'all'}
          options={[
            { value: 'all', label: 'All scopes' },
            { value: 'School', label: 'School' },
            { value: 'Class', label: 'Class' },
          ]}
          onChange={(value) =>
            setCriteria((current) => ({
              ...current,
              scope: value === 'all' ? undefined : (value as FeedbackRow['scope']),
              skipCount: 0,
            }))
          }
        />
        <CustomSelect
          label="Feedback status"
          multiple={false}
          size="small"
          formControlProps={{ sx: { width: { xs: '100%', sm: 180 } } }}
          value={criteria.hasFeedback === undefined ? 'all' : String(criteria.hasFeedback)}
          options={[
            { value: 'all', label: 'All statuses' },
            { value: 'false', label: 'Awaiting feedback' },
            { value: 'true', label: 'Feedback sent' },
          ]}
          onChange={(value) =>
            setCriteria((current) => ({
              ...current,
              hasFeedback: value === 'all' ? undefined : value === 'true',
              skipCount: 0,
            }))
          }
        />
      </CommunicationListFilters>
      <CustomizableTable
        tableId="communication-feedback"
        tableTitle="Feedback"
        searchFieldProps={{
          placeholder: 'Search',
          inputProps: { 'aria-label': 'Search feedback' },
        }}
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' } }}
        tableContainerProps={{ sx: { height: 1 } }}
        columns={columns}
        data={rows}
        getRowKey={(row) => row.id}
        isLoading={query.isFetching && !data}
        isRefreshing={query.isFetching && Boolean(data)}
        error={query.isFetching ? undefined : query.error}
        onRetry={query.refetch}
        noDataText="No feedback submissions"
        externalFiltersActive={Boolean(
          boardId ||
          mediumId ||
          classId ||
          divisionId ||
          scope ||
          criteria.hasFeedback !== undefined
        )}
        onClearCriteria={() =>
          setCriteria({ ...initialCriteria, maxResultCount: criteria.maxResultCount })
        }
        serverSidePagination
        serverSideSearch
        totalCount={data?.totalCount ?? query.data?.totalCount ?? 0}
        page={Math.floor(criteria.skipCount / criteria.maxResultCount)}
        rowsPerPage={criteria.maxResultCount}
        rowsPerPageOptions={[10, 25, 50, 100]}
        defaultSearchTerm={criteria.search}
        onServerPagination={(page, maxResultCount) =>
          setCriteria((current) => ({
            ...current,
            maxResultCount,
            skipCount: (page - 1) * maxResultCount,
          }))
        }
        onServerSearch={(value) => {
          const search = value.trim() || undefined;
          setCriteria((current) =>
            search === current.search ? current : { ...current, search, skipCount: 0 }
          );
        }}
      />
      {selected && canSend && (
        <SuggestionFeedbackDialog row={selected} onClose={() => setSelected(null)} />
      )}
    </Box>
  );
}
