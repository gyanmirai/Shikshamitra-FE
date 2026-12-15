import React, { useId } from 'react';

import { Stack, Drawer, Tooltip, IconButton, Typography } from '@mui/material';

import { GlobalIcons } from 'src/utils/icons';

import { Iconify } from 'src/components/iconify';

import AcademicTreeView from './AcademicTreeView';

import type { TreeNodeData } from './type';

export interface AcademicFilterDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply?: (
    selectedIds: string[],
    breakdown?: {
      boards: string[];
      mediums: string[];
      organizations: string[];
      standards: string[];
      divisions: string[];
    },
    /** Full list of selected nodes (flattened, unique) */
    selectedNodes?: TreeNodeData[],
    /** Full breakdown with node objects instead of just IDs */
    breakdownNodes?: {
      boards: TreeNodeData[];
      mediums: TreeNodeData[];
      organizations: TreeNodeData[];
      standards: TreeNodeData[];
      divisions: TreeNodeData[];
    },
    /**
     * Hierarchical selected data preserving parent->child structure, pruned to only selected nodes.
     * Shape mirrors initial data array (root level boards) but only includes nodes that are selected.
     */
    hierarchicalSelectedTree?: TreeNodeData[],
    currentFilterName?: string
  ) => void;
  currentFilterName?: string;
  initialSelectedNodes?: TreeNodeData[];
  academicRules: {
    boards: string[];
    mediums: string[];
    stages: string[];
    classes: string[];
    divisions: string[];
  } | null;
  fullAcademicTree?: TreeNodeData[];
}

const AcademicFilterDrawer: React.FC<AcademicFilterDrawerProps> = ({
  open,
  onClose,
  onApply,
  currentFilterName = '',
  initialSelectedNodes,
  academicRules,
  fullAcademicTree,
}) => {
  const titleId = useId();

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          'aria-labelledby': titleId,
          sx: {
            width: { xs: '100%', sm: 'min(640px, 96vw)' },
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            bgcolor: 'background.neutral',
          },
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
        sx={{
          px: { xs: 2, sm: 3 },
          py: 1,
          flexShrink: 0,
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Typography id={titleId} component="h2" variant="h6">
          Academic Filters
        </Typography>
        <Tooltip title="Close Academic Filters">
          <IconButton
            onClick={onClose}
            aria-label="Close Academic Filters"
            sx={{ width: 44, height: 44, flexShrink: 0 }}
          >
            <Iconify icon={GlobalIcons.cancel} width={20} />
          </IconButton>
        </Tooltip>
      </Stack>

      <AcademicTreeView
        onClose={onClose}
        onApply={(...rest) => onApply?.(...rest, currentFilterName)}
        initialSelectedNodes={initialSelectedNodes}
        academicRules={academicRules}
        transformedData={fullAcademicTree}
      />
    </Drawer>
  );
};

export default AcademicFilterDrawer;
