import type { ReactNode } from 'react';

import { useId } from 'react';
import Typography from '@mui/material/Typography';
import ExpandMore from '@mui/icons-material/ExpandMore';
import AccordionSummary from '@mui/material/AccordionSummary';
import CustomAccordion from 'src/components/custom-accordian';

import type { RoomFloorOption } from '../types/room-table';

type Props = {
  floor: RoomFloorOption;
  expanded: boolean;
  arranging: boolean;
  onToggle: () => void;
  children: ReactNode;
};

export default function RoomFloorAccordion({
  floor,
  expanded,
  arranging,
  onToggle,
  children,
}: Props) {
  const summaryId = useId();
  const title = floor.floorName || `Floor ${floor.floorNo ?? ''}`.trim();
  const count = floor.roomCount;

  return (
    <CustomAccordion
      title={title}
      expanded={expanded}
      isActive={expanded}
      onChange={onToggle}
      summary={
        <AccordionSummary
          id={summaryId}
          aria-controls={`${summaryId}-panel`}
          aria-disabled={arranging}
          expandIcon={<ExpandMore fontSize="small" />}
          sx={{
            minHeight: 44,
            px: 2,
            borderInlineStart: '2px solid',
            borderInlineStartColor: expanded ? 'primary.main' : 'transparent',
            color: 'text.primary',
            '&.Mui-expanded': { minHeight: 44, bgcolor: 'background.neutral' },
            '&:hover': { bgcolor: 'action.hover' },
            '& .MuiAccordionSummary-content': {
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 1,
              my: 0.5,
              marginInlineEnd: 1,
              minWidth: 0,
              overflowWrap: 'anywhere',
              '&.Mui-expanded': { my: 0.5 },
            },
          }}
        >
          <Typography component="span" variant="subtitle2">
            {title}
          </Typography>
          {count != null && (
            <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
              {count} {count === 1 ? 'room' : 'rooms'}
            </Typography>
          )}
        </AccordionSummary>
      }
      content={expanded ? children : null}
    />
  );
}
