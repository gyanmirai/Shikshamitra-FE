import type {
  StaffDocumentScope,
  StaffDocumentRequirement,
} from 'src/redux/transport/vehicle-management/driver-conductor-api';

import { useState } from 'react';
import { IconButton } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import DocumentPreviewDialog from 'src/components/preview-document/DocumentPreviewDialog';

export default function StaffDocumentPreviewAction({
  document,
  scope,
  disabled,
}: {
  document: StaffDocumentRequirement;
  scope: StaffDocumentScope;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { academicMediumId, employeeId, role, staffId } = scope;
  const params = new URLSearchParams({ academicMediumId });
  if (employeeId) params.set('employeeId', employeeId);
  if (role !== undefined) params.set('role', String(role));
  if (staffId) params.set('staffId', staffId);

  return (
    <>
      <CustomTooltip title="Preview">
        <IconButton
          type="button"
          size="small"
          aria-label={`Preview ${document.name}`}
          aria-haspopup="dialog"
          disabled={disabled}
          onClick={() => setOpen(true)}
        >
          <Iconify icon={GlobalIcons.eye} width={16} />
        </IconButton>
      </CustomTooltip>
      {open && (
        <DocumentPreviewDialog
          open
          directUrl
          onClose={() => setOpen(false)}
          documentName={`${document.name} · Document Preview`}
          url={`/api/transport/staff/employee-documents/${encodeURIComponent(document.documentTypeId)}/file?${params}`}
        />
      )}
    </>
  );
}
