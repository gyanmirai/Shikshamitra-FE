'use client';

import type { FC } from 'react';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { Box, Stack, Button, Typography } from '@mui/material';
import { dialogActionsClasses } from '@mui/material/DialogActions';

import { FinanceLifecycleImpact } from './FinanceLifecycleImpact';

export interface IDownstreamUsageWarningProps {
  open: boolean;
  itemName: string;
  itemType?: string; // e.g., 'Charge Category', 'Income Category'
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
  usages?: readonly string[];
}

/**
 * Dialog warning that appears when updating an item that is already used downstream
 * Informs user that changes will affect other parts of the system
 */
export const DownstreamUsageWarning: FC<IDownstreamUsageWarningProps> = ({
  open,
  itemName,
  itemType = 'Item',
  onConfirm,
  onCancel,
  isLoading = false,
  usages,
}) => (
  <ConfirmDialog
    open={open}
    title="Item is Already in Use"
    onClose={onCancel}
    disableBackdropClick={false}
    icon={<Iconify icon={GlobalIcons.info} width={20} sx={{ color: 'text.secondary' }} />}
    sx={{ [`& .${dialogActionsClasses.root} > :not(:first-of-type)`]: { ml: 1 } }}
    content={
      <Stack spacing={1.5}>
        <Box
          sx={{
            p: 1.5,
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            bgcolor: 'action.hover',
            overflowWrap: 'anywhere',
          }}
        >
          <Typography variant="caption" component="div" color="text.secondary">
            {itemType}
          </Typography>
          <Typography variant="subtitle2" component="div">
            {itemName}
          </Typography>
        </Box>
        <FinanceLifecycleImpact usages={usages} />
        <Typography variant="body2">Saving applies your edits to the current setting.</Typography>
        <Typography variant="subtitle2" component="p">
          Do you want to continue?
        </Typography>
      </Stack>
    }
    action={
      <Button
        type="button"
        size="small"
        variant="contained"
        color="inherit"
        onClick={onConfirm}
        loading={isLoading}
        startIcon={<Iconify icon={GlobalIcons.edit} width={16} />}
      >
        Continue Update
      </Button>
    }
  />
);

export default DownstreamUsageWarning;
