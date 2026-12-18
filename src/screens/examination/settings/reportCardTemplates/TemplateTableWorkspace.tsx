import type { RefObject } from 'react';
import type {
  ReportCardTemplateGroup,
  ReportCardTemplateSubject,
} from 'src/redux/academicAPI/ExaminationApi/examSetting/reportCardTemplateApi';

import { Stack } from '@mui/material';
import { FormBusyRegion } from 'src/components/form-busy-region';

import { TemplateGroupsTable } from './TemplateGroupsTable';

import type { GroupStatus } from './template-draft';
import type { TemplateStatus } from './TemplateGroupsTable';

type Props = {
  region: RefObject<HTMLDivElement | null>;
  groups: ReportCardTemplateGroup[];
  groupStatuses: GroupStatus[];
  subjects: ReportCardTemplateSubject[];
  editable: boolean;
  busy: boolean;
  emptyStatus: TemplateStatus;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
  onPublish?: () => void;
};

export function TemplateTableWorkspace({
  region,
  groups,
  groupStatuses,
  subjects,
  editable,
  busy,
  emptyStatus,
  onEdit,
  onRemove,
  onPublish,
}: Props) {
  return (
    <Stack
      ref={region}
      tabIndex={-1}
      role="region"
      aria-label="Template editor"
      sx={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' }}
    >
      <FormBusyRegion busy={busy} showOverlay={false} fillContent flattenFieldset>
        <TemplateGroupsTable
          groups={groups}
          groupStatuses={groupStatuses}
          subjects={subjects}
          emptyStatus={emptyStatus}
          actions={
            editable
              ? {
                  disabled: busy,
                  edit: onEdit,
                  remove: onRemove,
                  publish: onPublish,
                }
              : undefined
          }
        />
      </FormBusyRegion>
    </Stack>
  );
}
