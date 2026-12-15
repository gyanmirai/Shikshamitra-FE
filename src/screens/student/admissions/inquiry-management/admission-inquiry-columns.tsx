import type { PopoverActions } from '@mui/material/Popover';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';
import type { AdmissionInquiry } from 'src/redux/student/admissions/admission-inquiries-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useRef, useState, useEffect } from 'react';
import CustomTooltip from 'src/components/custom-tooltip';
import { Stack, IconButton, Typography, CircularProgress } from '@mui/material';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { TableOverflowText } from 'src/components/customizabaleTable/components/TableOverflowText';

import { inquiryHandoffBlocker } from './use-inquiry-handoff';
import { formatAdmissionReference } from '../admission-reference';
import {
  inquirySourceLabel,
  inquiryStatusColor,
  inquiryStatusLabel,
  INQUIRY_SOURCE_OPTIONS,
  INQUIRY_STATUS_OPTIONS,
} from './admission-inquiry-list-options';

type Options = {
  canManage: boolean;
  canMove: boolean;
  isMoving: boolean;
  movingInquiryId?: string | null;
  isStatusRefreshing?: (inquiryId: string) => boolean;
  pipeline?: boolean;
  canOpenApplication?: boolean;
  counsellorNames: Record<string, string>;
  counsellorOptions: { label: string; value: string }[];
  offeringOptions: { label: string; value: string }[];
  onManage: (inquiry: AdmissionInquiry) => void;
  onFollowUp?: (inquiry: AdmissionInquiry) => void;
  onHistory?: (inquiry: AdmissionInquiry) => void;
  onCheckSiblings?: (inquiry: AdmissionInquiry) => void;
  onMove: (inquiry: AdmissionInquiry) => Promise<boolean>;
};

export function getAdmissionInquiryActions(
  inquiry: AdmissionInquiry,
  options: Options
): AdaptiveThreeDotsAction[] {
  const actions: AdaptiveThreeDotsAction[] = [];
  if (options.pipeline)
    return [
      {
        id: 'application',
        label: `Open Application For ${inquiry.applicantName}`,
        icon: 'mdi:file-document-edit-outline',
        disabled: !inquiry.applicationId || options.canOpenApplication === false,
        tooltip:
          options.canOpenApplication === false
            ? 'You Do Not Have Permission to View Applications.'
            : !inquiry.applicationId
              ? 'The Historical Application Link Could Not Be Resolved.'
              : undefined,
        onClick: () => options.onManage(inquiry),
      },
    ];
  if (options.canManage)
    actions.push({
      id: 'edit',
      label: 'Edit',
      icon: GlobalIcons.edit,
      disabled: options.isMoving,
      tooltip: options.isMoving ? 'Wait for the Inquiry to Move to the Next Stage.' : undefined,
      onClick: () => options.onManage(inquiry),
    });
  if (options.canManage && options.onFollowUp)
    actions.push({
      id: 'follow-up',
      label: 'Follow-Up',
      icon: GlobalIcons.notebook,
      disabled:
        options.isMoving ||
        Boolean(inquiry.isTransferred || inquiry.applicationId || inquiry.isDuplicate),
      tooltip:
        inquiry.isTransferred || inquiry.applicationId
          ? 'Continue This Application From Pipeline.'
          : inquiry.isDuplicate
            ? 'Continue the Original Inquiry.'
            : undefined,
      onClick: () => options.onFollowUp?.(inquiry),
    });
  if (options.canMove)
    actions.push({
      id: 'move',
      label: 'Start Application',
      icon: 'mdi:arrow-right-circle-outline',
      disabled: options.isMoving || Boolean(inquiryHandoffBlocker(inquiry)),
      loading: options.isMoving && options.movingInquiryId === inquiry.id,
      closeOnSuccess: true,
      tooltip: options.isMoving
        ? options.movingInquiryId === inquiry.id
          ? 'Starting Application…'
          : 'Wait for the current application to finish starting.'
        : inquiryHandoffBlocker(inquiry),
      onClick: () => options.onMove(inquiry),
    });
  if (options.onHistory)
    actions.push({
      id: 'history',
      label: 'Handling History',
      icon: 'mdi:history',
      disabled: options.isMoving,
      onClick: () => options.onHistory?.(inquiry),
    });
  // Promote the available handoff alongside Edit, while keeping other actions in the menu.
  if (
    options.canMove &&
    (!inquiryHandoffBlocker(inquiry) || options.movingInquiryId === inquiry.id)
  ) {
    const index = actions.findIndex((action) => action.id === 'move');
    if (index >= 0) {
      const [move] = actions.splice(index, 1);
      const editIndex = actions.findIndex((action) => action.id === 'edit');
      actions.splice(editIndex + 1, 0, move);
    }
  }
  return actions;
}

function InquiryRowActions({ inquiry, options }: { inquiry: AdmissionInquiry; options: Options }) {
  const anchor = useRef<HTMLButtonElement | null>(null);
  const popoverAction = useRef<PopoverActions>(null);
  const [paper, setPaper] = useState<HTMLDivElement | null>(null);
  const [opensAbove, setOpensAbove] = useState(false);
  const moving = options.isMoving && options.movingInquiryId === inquiry.id;

  useEffect(() => {
    if (!paper) return undefined;
    // Icons and fonts can settle after the opening transition. Keep the arrow
    // attached to the trigger when that changes the menu's measured width.
    const observer = new ResizeObserver(() => popoverAction.current?.updatePosition());
    observer.observe(paper);
    return () => observer.disconnect();
  }, [paper]);

  return (
    <Stack>
      <AdaptiveThreeDotsActions
        directActionLimit={3}
        collapseOnOverflow={false}
        disablePopoverClose={moving}
        moreLabel={`Actions For ${inquiry.applicantName}`}
        moreTooltip="More actions"
        placement={opensAbove ? 'bottom-right' : 'top-right'}
        popoverAction={popoverAction}
        onClickThreeDots={(event) => {
          anchor.current = event.currentTarget;
          setOpensAbove(false);
        }}
        popoverSlotProps={{
          paper: { ref: setPaper, sx: { mt: opensAbove ? -1 : 1 } },
          transition: {
            onEntering: (node: HTMLElement) => {
              const trigger = anchor.current;
              const viewport = trigger?.ownerDocument.defaultView;
              if (!trigger || !viewport) return;
              const bounds = trigger.getBoundingClientRect();
              const below = viewport.innerHeight - bounds.bottom;
              const gap =
                Math.abs(Number.parseFloat(viewport.getComputedStyle(node).marginTop)) || 0;
              // Include MUI Popover's standard 16px viewport gutter. Measure the real menu,
              // so disabled entries and theme sizing do not leave the last row covered.
              setOpensAbove(below < node.offsetHeight + gap + 16 && bounds.top > below);
            },
          },
        }}
        sx={{
          gap: 0.5,
          justifyContent: 'flex-start',
          '& .MuiIconButton-root': {
            width: { xs: 44, sm: 30 },
            height: { xs: 44, sm: 30 },
          },
        }}
        actions={getAdmissionInquiryActions(inquiry, options)}
      />
    </Stack>
  );
}

export function buildAdmissionInquiryColumns(options: Options): IColumn[] {
  return [
    {
      id: 'inquiryNumber',
      label: 'Inquiry',
      minWidth: 150,
      filterType: 'string',
      sticky: true,
      stickyPosition: 'left',
      stickyOnMobile: false,
      render: (value) => formatAdmissionReference(String(value)),
    },
    {
      id: 'applicantName',
      label: 'Student Name',
      minWidth: 220,
      sticky: true,
      stickyPosition: 'left',
      stickyOnMobile: false,
      render: (value, row) => {
        const inquiry = row as AdmissionInquiry;
        const name = String(value);
        const linked = inquiry.hasLinkedSiblings;
        const checkSiblings = options.onCheckSiblings;
        if (options.pipeline || !checkSiblings || (!linked && !inquiry.hasPossibleSiblingMatch))
          return name;
        const label = linked ? 'Siblings linked' : 'Check Parent Details';
        return (
          <Stack direction="row" alignItems="center" spacing={0.5} sx={{ minWidth: 0 }}>
            <TableOverflowText>{name}</TableOverflowText>
            <CustomTooltip title={label} placement="right" describeChild>
              <IconButton
                size="small"
                aria-label={`${label} for ${name}`}
                aria-haspopup="dialog"
                onClick={(event) => {
                  event.stopPropagation();
                  checkSiblings(inquiry);
                }}
                sx={{
                  flexShrink: 0,
                  width: { xs: 44, sm: 30 },
                  height: { xs: 44, sm: 30 },
                  color: linked ? 'success.main' : 'text.secondary',
                }}
              >
                <Iconify
                  icon={linked ? 'mdi:account-group' : GlobalIcons.family}
                  width={18}
                  aria-hidden="true"
                />
              </IconButton>
            </CustomTooltip>
          </Stack>
        );
      },
    },
    {
      id: 'standardName',
      label: 'Class',
      minWidth: 190,
      filterType: 'string',
      filterOperators: ['contains', 'equals', 'startsWith', 'endsWith'],
      render: (_value, row) => (row as AdmissionInquiry).standardName || '—',
    },
    {
      id: 'normalizedPhone',
      label: 'Phone',
      minWidth: 140,
      filterType: 'string',
      render: (value) => (value ? String(value) : '—'),
    },
    {
      id: 'source',
      label: 'Source',
      minWidth: 130,
      filterType: 'enum',
      enumOptions: INQUIRY_SOURCE_OPTIONS,
      render: (value, row) => {
        const inquiry = row as AdmissionInquiry;
        return (
          <Stack spacing={0.25}>
            <Typography variant="body2">{inquirySourceLabel(value)}</Typography>
            {inquiry.sourceDetail && (
              <TableOverflowText variant="caption" color="text.secondary">
                {inquiry.sourceDetail}
              </TableOverflowText>
            )}
          </Stack>
        );
      },
    },
    {
      id: 'status',
      label: 'Status',
      stickyOnMobile: false,
      minWidth: 140,
      filterType: 'enum',
      enumOptions: INQUIRY_STATUS_OPTIONS,
      sticky: true,
      stickyPosition: 'right',
      render: (value, row) =>
        options.isStatusRefreshing?.((row as AdmissionInquiry).id) ? (
          <Label
            startIcon={
              <CircularProgress size={16} color="inherit" aria-label="Updating inquiry status" />
            }
          >
            Updating…
          </Label>
        ) : (
          <Label color={inquiryStatusColor(value)}>{inquiryStatusLabel(value)}</Label>
        ),
    },
    {
      id: 'actions',
      label: 'Actions',
      width: 172,
      minWidth: 172,
      headerSx: { px: 1, minWidth: { xs: 216, sm: 172 } },
      cellSx: { px: 1, minWidth: { xs: 216, sm: 172 } },
      align: 'left',
      headerAlign: 'left',
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      isSort: false,
      isFilter: false,
      excludeFromExport: true,
      render: (_, row) => {
        const inquiry = row as AdmissionInquiry;
        return <InquiryRowActions inquiry={inquiry} options={options} />;
      },
    },
  ];
}
