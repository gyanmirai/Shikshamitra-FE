import type { ConfirmDialogProps } from 'src/components/confirm-dialog/types';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { LoadingButton } from 'src/components/loading-button';
import { ConfirmDialog } from 'src/components/confirm-dialog';

type AcademicArchiveDialogProps = Pick<
  ConfirmDialogProps,
  'open' | 'onClose' | 'titleInfo' | 'content'
> & {
  title: string;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
};

export function AcademicArchiveDialog({
  loading = false,
  onConfirm,
  ...dialogProps
}: AcademicArchiveDialogProps) {
  return (
    <ConfirmDialog
      {...dialogProps}
      icon="warning"
      disableBackdropClick
      action={
        <LoadingButton
          type="button"
          loading={loading}
          size="small"
          variant="contained"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.archive} width={16} />}
          onClick={onConfirm}
        >
          Archive
        </LoadingButton>
      }
    />
  );
}
