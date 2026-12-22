import type { ReactNode } from 'react';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  ReportCardTemplateGroup,
  ReportCardTemplateSubject,
} from 'src/redux/academicAPI/ExaminationApi/examSetting/reportCardTemplateApi';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Typography } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { SubjectColorIndicator } from 'src/components/subject-color/SubejctColor';

import type { GroupStatus } from './template-draft';

const statusLabels = {
  default: { text: 'Default', color: 'default' },
  draft: { text: 'Draft', color: 'warning' },
  pending: { text: 'Changes pending', color: 'warning' },
  published: { text: 'Published', color: 'success' },
} as const;

export type TemplateStatus = keyof typeof statusLabels;

type Props = {
  groups?: (ReportCardTemplateGroup & { key?: string })[];
  groupStatuses?: GroupStatus[];
  subjects?: ReportCardTemplateSubject[];
  isLoading?: boolean;
  errorContent?: ReactNode;
  emptyStatus?: TemplateStatus;
  actions?: {
    disabled: boolean;
    edit: (index: number) => void;
    remove: (index: number) => void;
    publish?: () => void;
  };
};

export function TemplateGroupsTable({
  groups = [],
  groupStatuses = [],
  subjects = [],
  isLoading,
  errorContent,
  emptyStatus,
  actions,
}: Props) {
  const subjectsById = new Map(subjects.map((subject) => [subject.id, subject]));
  const publishIndex = Math.max(
    0,
    groupStatuses.findIndex((status) => status !== 'published')
  );
  const columns: IColumn[] = [
    {
      id: 'label',
      label: 'Name',
      width: '30%',
      minWidth: 74,
      headerSx: { ...textHeaderSx, width: { xs: 'auto', sm: '30%' } },
      cellSx: { ...textCellSx, width: { xs: 'auto', sm: '30%' } },
      rowHeader: true,
      isSort: false,
      isFilter: false,
      render: (label) => (
        <Typography
          component="span"
          variant="subtitle2"
          sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
        >
          {label}
        </Typography>
      ),
    },
    {
      id: 'subjectIds',
      label: 'Details',
      minWidth: 96,
      headerSx: textHeaderSx,
      cellSx: textCellSx,
      isSort: false,
      isFilter: false,
      render: (_value, row) =>
        row.index === null ? (
          <Typography variant="body2" color="text.secondary">
            {emptyStatus === 'default' ? '—' : 'Separate subject rows'}
          </Typography>
        ) : (
          <Box
            component="ol"
            role="list"
            aria-label={`Subjects in ${groups[row.index].label}`}
            sx={{
              m: 0,
              p: 0,
              listStyle: 'none',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 1,
              whiteSpace: 'normal',
            }}
          >
            {groups[row.index].subjectIds.map((id, index) => {
              const subject = subjectsById.get(id);
              const color = subject?.color?.trim();
              return (
                <Box component="li" key={`${id}-${index}`} sx={{ maxWidth: 1 }}>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: color ? '4px minmax(0, 1fr)' : 'minmax(0, 1fr)',
                      alignItems: 'center',
                      columnGap: 0.5,
                    }}
                  >
                    {color && <SubjectColorIndicator color={color} />}
                    <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      {subject?.name ?? 'Unavailable subject'}
                    </Typography>
                  </Box>
                </Box>
              );
            })}
          </Box>
        ),
    },
    {
      id: 'status',
      label: 'Status',
      width: 144,
      minWidth: 144,
      headerSx: textHeaderSx,
      cellSx: textCellSx,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      isSort: false,
      isFilter: false,
      render: (value: TemplateStatus) =>
        value && <Label color={statusLabels[value].color}>{statusLabels[value].text}</Label>,
    },
  ];

  if (actions || isLoading || errorContent) {
    const actionWidth = { xs: 152, sm: 124 };
    columns.push({
      id: 'actions',
      label: 'Actions',
      align: 'left',
      headerAlign: 'left',
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      excludeFromExport: true,
      headerSx: { width: actionWidth, minWidth: actionWidth, px: { xs: 0.5, sm: 2 } },
      cellSx: { width: actionWidth, minWidth: actionWidth, px: { xs: 0.5, sm: 1 } },
      isSort: false,
      isFilter: false,
      render: (_value, row) =>
        actions && (
          <Box data-group-action={row.index}>
            <AdaptiveThreeDotsActions
              sx={actionSx}
              actions={[
                ...(row.index === null
                  ? []
                  : [
                      {
                        id: 'edit',
                        label: 'Edit',
                        ariaLabel: `Edit ${row.label}`,
                        icon: GlobalIcons.edit,
                        disabled: actions.disabled,
                        onClick: () => actions.edit(row.index),
                      },
                      {
                        id: 'remove',
                        label: 'Remove',
                        ariaLabel: `Remove ${row.label}`,
                        icon: GlobalIcons.delete,
                        color: 'error.main',
                        disabled: actions.disabled,
                        onClick: () => actions.remove(row.index),
                      },
                    ]),
                ...(actions.publish && (row.index === publishIndex || row.index === null)
                  ? [
                      {
                        id: 'publish',
                        label: row.index === null ? 'Publish without groups' : 'Publish template',
                        tooltip:
                          row.index === null
                            ? 'Publish this class template with separate subject rows'
                            : 'Publish all saved groups for this class',
                        icon: GlobalIcons.publish,
                        disabled: actions.disabled,
                        onClick: actions.publish,
                      },
                    ]
                  : []),
              ]}
            />
          </Box>
        ),
    });
  }

  return (
    <CustomizableTable
      tableId="report-card-template-subject-groups"
      tableTitle="Subject Groups"
      columns={columns}
      data={
        groups.length === 0 && emptyStatus
          ? [
              {
                id: 'no-groups',
                index: null,
                label: 'No subject groups for this class.',
                status: emptyStatus,
              },
            ]
          : groups.map((group, index) => ({
              id: `group-${group.key ?? index}`,
              label: group.label,
              index,
              status: groupStatuses[index],
            }))
      }
      getRowKey={(row) => row.id}
      wrapperProps={{ sx: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } }}
      tableContainerProps={{ sx: { height: 1 } }}
      showToolbar={false}
      isFilter={false}
      isSearch={false}
      isPagination={false}
      isShowedDense={false}
      isScrollbar={false}
      isLoading={isLoading}
      errorContent={errorContent}
      noDataText="Select a class to view its report card template."
    />
  );
}

const actionSx = {
  gap: { xs: 0.5, sm: 1 },
  justifyContent: 'flex-start',
  '& .MuiIconButton-root': { width: { xs: 44, sm: 30 }, height: { xs: 44, sm: 30 } },
};

const textCellSx = { px: { xs: 1, sm: 2 } };
const textHeaderSx = { ...textCellSx, whiteSpace: { xs: 'normal', sm: 'nowrap' } };
