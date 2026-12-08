import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import ThreeDotsActions from 'src/components/three-dots-actions';

import { FormBuilderDeleteUnit } from './form-builder-delete-unit';

type Props = {
  name: string;
  unit: 'step' | 'section' | 'field';
  onEdit: () => void;
  onDelete: () => void;
  onMove?: () => void;
  moreLabel?: string;
  disabled?: boolean;
  deleteDisabled?: boolean;
  deleteDisabledReason?: string;
  deleteBlockedReason?: string;
};

// Match the existing admissions workflow-card actions while keeping deletion confirmation mounted.
export function FormBuilderUnitActions({
  name,
  unit,
  onEdit,
  onDelete,
  onMove,
  moreLabel,
  disabled,
  deleteDisabled,
  deleteDisabledReason,
  deleteBlockedReason,
}: Props) {
  const confirm = useBoolean();
  return (
    <>
      <ThreeDotsActions
        placement="top-right"
        moreLabel={moreLabel ?? `Actions For ${name} ${unit}`}
        moreTooltip="More actions"
        sx={{ flexShrink: 0, '& .MuiIconButton-root': { width: 44, height: 44 } }}
        actions={({ popover }) => {
          const deleteAction = (
            <MenuItem
              disabled={disabled || deleteDisabled}
              sx={{ color: deleteBlockedReason ? 'text.secondary' : 'error.main' }}
              onClick={() => {
                popover.onClose();
                if (deleteBlockedReason)
                  shikshaMitraToast.warning({ message: deleteBlockedReason });
                else if (unit === 'field') onDelete();
                else confirm.onTrue();
              }}
            >
              <Iconify icon={deleteBlockedReason ? 'mdi:lock-outline' : 'mdi:delete-outline'} />{' '}
              Delete
            </MenuItem>
          );
          return (
            <>
              <MenuItem
                disabled={disabled}
                onClick={() => {
                  popover.onClose();
                  onEdit();
                }}
              >
                <Iconify icon="mdi:pencil-outline" /> Edit
              </MenuItem>
              {onMove && (
                <MenuItem
                  disabled={disabled}
                  onClick={() => {
                    popover.onClose();
                    onMove();
                  }}
                >
                  <Iconify icon="mdi:transfer" /> Move to
                </MenuItem>
              )}
              {deleteDisabled && deleteDisabledReason ? (
                <CustomTooltip title={deleteDisabledReason}>
                  <Box component="span" sx={{ display: 'block' }}>
                    {deleteAction}
                  </Box>
                </CustomTooltip>
              ) : (
                deleteAction
              )}
            </>
          );
        }}
      />
      {unit !== 'field' && (
        <FormBuilderDeleteUnit
          name={name}
          unit={unit}
          onDelete={onDelete}
          open={confirm.value}
          onClose={confirm.onFalse}
          hideTrigger
        />
      )}
    </>
  );
}
