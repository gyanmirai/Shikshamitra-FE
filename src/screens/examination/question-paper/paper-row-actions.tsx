import { GlobalIcons } from 'src/utils/icons';

import type { QuestionPaperMetadata } from './types';

export interface RowAction {
  key: string;
  label: string;
  icon: string;
  color?: 'primary' | 'error' | 'warning' | 'success' | 'info' | 'inherit';
  disabled?: boolean;
  onClick: (row: QuestionPaperMetadata) => void;
}

export function buildRowActions(
  handlers: {
    onContinueEditing: (row: QuestionPaperMetadata) => void;
    onView: (row: QuestionPaperMetadata) => void;
    onReview: (row: QuestionPaperMetadata) => void;
    onDuplicate: (row: QuestionPaperMetadata) => void;
    onDelete: (row: QuestionPaperMetadata) => void;
    onPreview: (row: QuestionPaperMetadata) => void;
    onPublish: (row: QuestionPaperMetadata) => void;
    onArchive: (row: QuestionPaperMetadata) => void;
  },
  permissions: { canView: boolean; canAdd: boolean; canDelete: boolean }
): Record<number, RowAction[]> {
  const {
    onContinueEditing,
    onView,
    onReview,
    onDuplicate,
    onDelete,
    onPreview,
    onPublish,
    onArchive,
  } = handlers;

  const actions: Record<number, RowAction[]> = {
    // Draft
    1: [
      {
        key: 'edit',
        label: 'Continue Editing',
        icon: GlobalIcons.edit,
        color: 'primary',
        onClick: onContinueEditing,
      },
      { key: 'view', label: 'View', icon: GlobalIcons.eye, onClick: onView },
      {
        key: 'duplicate',
        label: 'Duplicate',
        icon: GlobalIcons.copy,
        onClick: onDuplicate,
      },
      {
        key: 'delete',
        label: 'Delete',
        icon: GlobalIcons.delete,
        color: 'error',
        onClick: onDelete,
      },
    ],
    // Generated
    2: [
      {
        key: 'edit',
        label: 'Continue Editing',
        icon: GlobalIcons.edit,
        color: 'primary',
        onClick: onContinueEditing,
      },
      { key: 'review', label: 'Review', icon: 'mdi:checkbox-marked-outline', onClick: onReview },
      {
        key: 'duplicate',
        label: 'Duplicate',
        icon: GlobalIcons.copy,
        onClick: onDuplicate,
      },
    ],
    // Submitted
    3: [
      {
        key: 'edit',
        label: 'Edit',
        icon: GlobalIcons.edit,
        color: 'primary',
        disabled: true,
        onClick: onContinueEditing,
      },
      {
        key: 'delete',
        label: 'Delete',
        icon: GlobalIcons.delete,
        color: 'error',
        disabled: true,
        onClick: onDelete,
      },
      {
        key: 'review',
        label: 'Review Status',
        icon: 'mdi:checkbox-marked-outline',
        color: 'primary',
        onClick: onReview,
      },
      { key: 'view', label: 'View', icon: GlobalIcons.eye, onClick: onView },
    ],
    // Approved
    4: [
      {
        key: 'publish',
        label: 'Publish',
        icon: GlobalIcons.publish,
        color: 'success',
        onClick: onPublish,
      },
      { key: 'preview', label: 'Preview', icon: GlobalIcons.eye, onClick: onPreview },
      { key: 'view', label: 'View', icon: GlobalIcons.doc, onClick: onView },
    ],
    // Rejected
    5: [
      {
        key: 'edit',
        label: 'Edit & Resubmit',
        icon: GlobalIcons.edit,
        color: 'primary',
        onClick: onContinueEditing,
      },
      { key: 'view', label: 'View', icon: GlobalIcons.eye, onClick: onView },
    ],
    // Published
    6: [
      { key: 'preview', label: 'Preview', icon: GlobalIcons.eye, onClick: onPreview },
      {
        key: 'print',
        label: 'Print / Download PDF',
        icon: GlobalIcons.printer,
        onClick: onPreview,
      },
      { key: 'view', label: 'View', icon: GlobalIcons.doc, onClick: onView },
      {
        key: 'archive',
        label: 'Archive',
        icon: GlobalIcons.archive,
        color: 'warning',
        onClick: onArchive,
      },
    ],
    // Locked
    7: [
      {
        key: 'preview',
        label: 'Preview / Download',
        icon: GlobalIcons.eye,
        onClick: onPreview,
      },
      { key: 'view', label: 'View', icon: GlobalIcons.doc, onClick: onView },
      {
        key: 'archive',
        label: 'Archive',
        icon: GlobalIcons.archive,
        color: 'warning',
        onClick: onArchive,
      },
    ],
    // Archived
    8: [
      { key: 'view', label: 'View', icon: GlobalIcons.eye, onClick: onView },
      {
        key: 'delete',
        label: 'Delete',
        icon: GlobalIcons.delete,
        color: 'error',
        onClick: onDelete,
      },
    ],
  };

  return Object.fromEntries(
    Object.entries(actions).map(([status, rowActions]) => [
      status,
      rowActions.filter((action) => {
        // Draft papers remain editable from the list so authors can continue a saved paper.
        if (status === '1' && action.key === 'edit') return true;
        // Submitted papers keep Edit/Delete visible for consistent row layout, but disabled.
        if (action.disabled) return true;
        if (action.key === 'delete') return permissions.canDelete;
        if (action.key === 'view' || action.key === 'preview' || action.key === 'print')
          return permissions.canView;
        return permissions.canAdd;
      }),
    ])
  ) as Record<number, RowAction[]>;
}
