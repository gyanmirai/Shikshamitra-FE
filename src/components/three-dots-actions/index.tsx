import React from 'react';
import { RouterLink } from 'src/routes/components';
import { Box, Tooltip, IconButton } from '@mui/material';

import { Iconify } from '../iconify';
import CustomTooltip from '../custom-tooltip';
import { usePopover, CustomPopover } from '../custom-popover';

import type { ThreeDotsActionsProps, ThreeDotsActionContext } from './types';

const COMPACT_ACTION_BUTTON_SX = { p: 0, width: 30, height: 30 } as const;

const ThreeDotsActions = ({
  actions = (_context: ThreeDotsActionContext) => null,
  directActions = [],
  onClickThreeDots,
  onClosePopover,
  disablePopoverClose = false,
  popoverSlotProps,
  popoverAction,
  placement = 'left-top',
  showViewIcon = false,
  showEditIcon = false,
  showDeleteIcon = false,
  showThreeDots = true,
  viewIcon = 'carbon:view-filled',
  viewLabel = 'View',
  viewHref,
  editLabel = 'Edit',
  editTooltip = editLabel,
  deleteLabel = 'Delete',
  deleteTooltip = deleteLabel,
  moreLabel = 'More actions',
  moreTooltip = moreLabel,
  disableDeleteIcon = false,
  deleteDisabledReason,
  disableEditIcon = false,
  disableViewIcon = false,
  handleViewClick = () => {},
  handleEditClick = () => {},
  onEditMouseDown,
  handleDeleteClick = () => {},
  ...props
}: ThreeDotsActionsProps) => {
  const popover = usePopover();
  return (
    <Box display="flex" gap={1} alignItems="center" {...props}>
      {showViewIcon && (
        <Tooltip title={viewLabel}>
          <span>
            <IconButton
              {...(viewHref && !disableViewIcon ? { component: RouterLink, href: viewHref } : {})}
              aria-label={viewLabel}
              data-testid="table-action-view"
              onClick={(e) => {
                e.stopPropagation();
                handleViewClick(e);
              }}
              disabled={disableViewIcon}
              sx={COMPACT_ACTION_BUTTON_SX}
            >
              <Iconify icon={viewIcon} sx={{ height: '16px', width: '16px', cursor: 'pointer' }} />
            </IconButton>
          </span>
        </Tooltip>
      )}
      {showEditIcon && (
        <Tooltip title={editTooltip}>
          <span>
            <IconButton
              aria-label={editLabel}
              data-testid="table-action-edit"
              onMouseDown={(e) => {
                e.stopPropagation();
                onEditMouseDown?.(e);
              }}
              onClick={(e) => {
                e.stopPropagation();
                handleEditClick(e);
              }}
              disabled={disableEditIcon}
              sx={COMPACT_ACTION_BUTTON_SX}
            >
              <Iconify
                icon="solar:pen-bold"
                sx={{ height: '16px', width: '16px', cursor: 'pointer' }}
              />
            </IconButton>
          </span>
        </Tooltip>
      )}
      {showDeleteIcon && (
        <CustomTooltip
          title={
            disableDeleteIcon
              ? (deleteDisabledReason ??
                'This item cannot be deleted because it is already used in other parts of the system. Please remove all references first.')
              : deleteTooltip
          }
          placement="top"
        >
          <span>
            <IconButton
              aria-label={deleteLabel}
              data-testid="table-action-delete"
              onClick={(e) => {
                e.stopPropagation();
                handleDeleteClick(e);
              }}
              disabled={disableDeleteIcon}
              sx={COMPACT_ACTION_BUTTON_SX}
            >
              <Iconify
                icon="solar:trash-bin-trash-bold"
                color={disableDeleteIcon ? 'action.disabled' : 'error.main'}
                sx={{ height: '16px', width: '16px', cursor: 'pointer' }}
              />
            </IconButton>
          </span>
        </CustomTooltip>
      )}
      {directActions.map((action) => (
        <Tooltip key={action.id} title={action.tooltip ?? action.label} describeChild>
          <span
            {...(action.disabled && action.tooltip
              ? { role: 'group', tabIndex: 0, 'aria-label': action.ariaLabel ?? action.label }
              : {})}
          >
            <IconButton
              {...(action.href && !action.disabled && !action.loading
                ? { component: RouterLink, href: action.href }
                : {})}
              aria-label={action.ariaLabel ?? action.label}
              data-testid={`table-action-${action.id}`}
              onClick={(event) => {
                event.stopPropagation();
                action.onClick?.(event);
              }}
              disabled={action.disabled || action.loading}
              loading={action.loading}
              aria-busy={action.loading || undefined}
              sx={{ ...COMPACT_ACTION_BUTTON_SX, '& *': { pointerEvents: 'none' } }}
            >
              <Iconify
                icon={action.icon}
                sx={{
                  height: '16px',
                  width: '16px',
                  color: action.disabled ? 'action.disabled' : action.color,
                  cursor: action.disabled ? 'default' : 'pointer',
                }}
              />
            </IconButton>
          </span>
        </Tooltip>
      ))}
      {showThreeDots && (
        <Tooltip title={moreTooltip} describeChild>
          <IconButton
            aria-label={moreLabel}
            aria-haspopup="menu"
            aria-expanded={popover.open}
            data-testid="table-action-more"
            onClick={(e) => {
              e.stopPropagation();
              popover.onOpen(e);
              onClickThreeDots?.(e);
            }}
            sx={{ ...COMPACT_ACTION_BUTTON_SX, '& *': { pointerEvents: 'none' } }}
          >
            <Iconify
              icon="eva:more-vertical-fill"
              sx={{ height: '16px', width: '16px', cursor: 'pointer' }}
            />
          </IconButton>
        </Tooltip>
      )}
      <CustomPopover
        action={popoverAction}
        open={popover.open}
        anchorEl={popover.anchorEl}
        onClick={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (
            event.key === 'Tab' &&
            event.target instanceof Element &&
            event.target.closest('[role="menu"]')
          ) {
            event.preventDefault();
            if (!disablePopoverClose) {
              popover.onClose();
              onClosePopover?.();
            }
          }
        }}
        onClose={() => {
          if (disablePopoverClose) return;
          popover.onClose();
          onClosePopover?.();
        }}
        slotProps={{
          ...popoverSlotProps,
          arrow: { ...popoverSlotProps?.arrow, placement },
        }}
      >
        {actions({ popover })}
      </CustomPopover>
    </Box>
  );
};

export default ThreeDotsActions;
