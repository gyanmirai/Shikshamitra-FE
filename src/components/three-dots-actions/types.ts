import type { IconButtonOwnProps } from '@mui/material';
import type { ReactNode, MouseEventHandler } from 'react';

import type { UsePopoverReturn, CustomPopoverProps } from '../custom-popover';

export interface ThreeDotsActionContext {
  popover: UsePopoverReturn;
}

export interface ThreeDotsDirectAction {
  id: string;
  label: string;
  ariaLabel?: string;
  icon: string;
  color?: string;
  disabled?: boolean;
  loading?: boolean;
  tooltip?: ReactNode;
  href?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
}

export interface ThreeDotsActionsOptions {
  /** Optional surface/transition configuration for feature-owned menu positioning. */
  popoverSlotProps?: CustomPopoverProps['slotProps'];
  popoverAction?: CustomPopoverProps['action'];
  actions?: (context: ThreeDotsActionContext) => ReactNode;
  directActions?: readonly ThreeDotsDirectAction[];
  onClickThreeDots?: MouseEventHandler<HTMLButtonElement>;
  onClosePopover?: () => void;
  disablePopoverClose?: boolean;
  handleViewClick?: MouseEventHandler<HTMLButtonElement>;
  handleEditClick?: MouseEventHandler<HTMLButtonElement>;
  onEditMouseDown?: MouseEventHandler<HTMLButtonElement>;
  handleDeleteClick?: MouseEventHandler<HTMLButtonElement>;
  showViewIcon?: boolean;
  showEditIcon?: boolean;
  showDeleteIcon?: boolean;
  showThreeDots?: boolean;
  viewIcon?: string;
  viewLabel?: string;
  /** Use native link semantics for a profile/detail destination. */
  viewHref?: string;
  editLabel?: string;
  /** Short visible help when the accessible name includes record context. */
  editTooltip?: string;
  deleteLabel?: string;
  /** Short visible help when the accessible name includes record context. */
  deleteTooltip?: string;
  moreLabel?: string;
  /** Short visible help when the accessible name includes record context. */
  moreTooltip?: string;
  disableDeleteIcon?: boolean;
  deleteDisabledReason?: ReactNode;
  disableEditIcon?: boolean;
  disableViewIcon?: boolean;
  placement?:
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right'
    | 'left-top'
    | 'left-center'
    | 'left-bottom'
    | 'right-top'
    | 'right-center'
    | 'right-bottom';
}

export type ThreeDotsActionsProps = Omit<IconButtonOwnProps, 'onClick'> & ThreeDotsActionsOptions;
