import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import React, { useId, useMemo, useState } from 'react';
import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Tooltip,
  Checkbox,
  Collapse,
  Skeleton,
  IconButton,
  Typography,
} from '@mui/material';

import { flattenTree, pruneTreeBySelectedIds } from './academicTreeUtils';

import type { TreeNodeData } from './type';

const nodeTypeLabels: Record<string, string> = {
  boards: 'Board',
  mediums: 'Medium',
  organizations: 'Stage',
  standards: 'Class',
  divisions: 'Division',
};

const treeListSx = { m: 0, p: 0, listStyle: 'none' };

interface TreeNodeProps {
  node: TreeNodeData;
  getSelectionState: (node: TreeNodeData) => { checked: boolean; mixed: boolean };
  toggleSubtree: (node: TreeNodeData) => void;
}

const TreeNode = ({ node, getSelectionState, toggleSubtree }: TreeNodeProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const branchId = useId();
  const childCount = node.children?.length ?? 0;
  const { checked, mixed } = getSelectionState(node);
  const expandLabel = `${isExpanded ? 'Collapse' : 'Expand'} ${node.name}`;

  return (
    <Box component="li" sx={{ '& + &': { mt: 0.5 } }}>
      <Stack
        direction="row"
        alignItems="center"
        sx={{
          minHeight: 44,
          minWidth: 0,
          paddingInlineEnd: 1,
          borderRadius: 1,
          bgcolor: checked || mixed ? 'action.selected' : 'transparent',
          '&:hover, &:focus-within': { bgcolor: 'action.hover' },
        }}
      >
        {childCount > 0 ? (
          <Tooltip title={expandLabel}>
            <IconButton
              type="button"
              aria-label={expandLabel}
              aria-expanded={isExpanded}
              aria-controls={branchId}
              onClick={() => setIsExpanded((expanded) => !expanded)}
              sx={{ width: 44, height: 44, flexShrink: 0, color: 'text.secondary' }}
            >
              <Iconify
                icon={GlobalIcons.expandMore}
                width={18}
                sx={{ transform: isExpanded ? undefined : 'rotate(-90deg)' }}
              />
            </IconButton>
          </Tooltip>
        ) : (
          <Box aria-hidden sx={{ width: 44, flexShrink: 0 }} />
        )}

        <Stack
          component="label"
          direction="row"
          alignItems="center"
          spacing={0.5}
          sx={{ minWidth: 0, flex: 1, minHeight: 44, cursor: 'pointer' }}
        >
          <Checkbox
            size="small"
            checked={checked}
            indeterminate={mixed}
            onChange={() => toggleSubtree(node)}
            slotProps={{
              input: { 'aria-label': node.name, 'aria-checked': mixed ? 'mixed' : undefined },
            }}
            sx={{ width: 40, height: 44, flexShrink: 0 }}
          />
          <Stack
            component="span"
            direction="row"
            alignItems="baseline"
            sx={{ minWidth: 0, gap: 0.75, flexWrap: 'wrap', py: 0.5 }}
          >
            <Typography
              component="span"
              variant="body2"
              sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}
            >
              {node.name}
            </Typography>
            {nodeTypeLabels[node.type] && (
              <Typography component="span" variant="caption" color="text.secondary">
                {nodeTypeLabels[node.type]}
              </Typography>
            )}
          </Stack>
        </Stack>

        {childCount > 0 && (
          <Typography
            component="span"
            variant="caption"
            color="text.secondary"
            sx={{ ml: 1, flexShrink: 0 }}
          >
            {childCount} {childCount === 1 ? 'item' : 'items'}
          </Typography>
        )}
      </Stack>

      {childCount > 0 && (
        <Box id={branchId}>
          <Collapse in={isExpanded} timeout={0} mountOnEnter>
            <Box
              component="ul"
              role="list"
              sx={{
                ...treeListSx,
                mt: 0.5,
                marginInlineStart: { xs: 1.5, sm: 2.75 },
                paddingInlineStart: { xs: 0.5, sm: 0.75 },
                borderInlineStart: '1px solid',
                borderColor: 'divider',
              }}
            >
              {node.children?.map((child) => (
                <TreeNode
                  key={child.id}
                  node={child}
                  getSelectionState={getSelectionState}
                  toggleSubtree={toggleSubtree}
                />
              ))}
            </Box>
          </Collapse>
        </Box>
      )}
    </Box>
  );
};

interface AcademicTreeViewProps {
  /**
   * Callback with selected node IDs (legacy first argument) and optional rich payload (second arg).
   * Note: For backward compatibility we keep the original signature of first param as string[] of IDs.
   */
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
    hierarchicalSelectedTree?: TreeNodeData[]
  ) => void;
  applyLabel?: string;
  /** Disable the Apply button (e.g., while submitting) */
  applying?: boolean;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  onClose?: () => void;
  initialSelectedNodes?: TreeNodeData[];
  academicRules: {
    boards: string[];
    mediums: string[];
    stages: string[];
    classes: string[];
    divisions: string[];
  } | null;
  transformedData?: TreeNodeData[];
}

const AcademicTreeView: React.FC<AcademicTreeViewProps> = ({
  onApply,
  applyLabel = 'Apply',
  applying = false,
  isLoading = false,
  isError = false,
  onRetry,
  onClose = () => {},
  initialSelectedNodes = [],
  academicRules,
  transformedData: propsTransformedData = [],
}) => {
  // Use props data
  const transformedData = useMemo(() => propsTransformedData, [propsTransformedData]);

  /**
   * Maintain separate selection maps per node type storing FULL node objects.
   * This enables downstream consumers to have all metadata without re-fetching.
   * Keys are node IDs for O(1) lookup; values are the corresponding TreeNodeData objects.
   */
  const [selectedByType, setSelectedByType] = useState<{
    boards: Map<string, TreeNodeData>;
    mediums: Map<string, TreeNodeData>;
    organizations: Map<string, TreeNodeData>;
    standards: Map<string, TreeNodeData>;
    divisions: Map<string, TreeNodeData>;
  }>({
    boards: new Map(),
    mediums: new Map(),
    organizations: new Map(),
    standards: new Map(),
    divisions: new Map(),
  });

  const typeKeys = ['boards', 'mediums', 'organizations', 'standards', 'divisions'] as const;

  /**
   * Aggregated selected structures
   * - aggregatedSelectedIds: quick lookup for selection state.
   * - aggregatedSelectedNodes: array of node objects for output.
   */
  const { aggregatedSelectedIds, aggregatedSelectedNodes } = useMemo(() => {
    const allNodes: TreeNodeData[] = [];
    const pushValues = (m: Map<string, TreeNodeData>) => m.forEach((v) => allNodes.push(v));
    pushValues(selectedByType.boards);
    pushValues(selectedByType.mediums);
    pushValues(selectedByType.organizations);
    pushValues(selectedByType.standards);
    pushValues(selectedByType.divisions);
    const idSet = new Set(allNodes.map((n) => n.id));
    return { aggregatedSelectedIds: idSet, aggregatedSelectedNodes: allNodes };
  }, [selectedByType]);

  const idToNode = useMemo(() => {
    const map = new Map<string, TreeNodeData>();
    const walk = (nodes: TreeNodeData[]) => {
      nodes.forEach((n) => {
        map.set(n.id, n);
        if (n.children?.length) walk(n.children);
      });
    };
    walk(transformedData);
    return map;
  }, [transformedData]);

  /** Type guard mapping for dynamic extension types (fallback ignored). */
  const ensureKnownType = (t: string): keyof typeof selectedByType | undefined => {
    if (typeKeys.includes(t as (typeof typeKeys)[number])) return t as keyof typeof selectedByType;
    return undefined; // Unknown types are skipped in typed buckets but still tracked in aggregated
  };

  // Populate initial selection if provided
  React.useEffect(() => {
    if (initialSelectedNodes && initialSelectedNodes.length > 0) {
      // Flatten the hierarchical tree to get all selected nodes
      const allSelectedNodes = flattenTree(initialSelectedNodes);

      const newSelection = {
        boards: new Map<string, TreeNodeData>(),
        mediums: new Map<string, TreeNodeData>(),
        organizations: new Map<string, TreeNodeData>(),
        standards: new Map<string, TreeNodeData>(),
        divisions: new Map<string, TreeNodeData>(),
      };

      allSelectedNodes.forEach((node) => {
        const key = ensureKnownType(node.type);
        if (key) {
          // We prefer the node from transformedData if available to ensure we have complete children
          // structure for future toggles, but fallback to initialized node
          newSelection[key].set(node.id, node);
        }
      });

      setSelectedByType(newSelection);
    } else if (academicRules && transformedData.length > 0) {
      // Map academicRules to selectedByType by finding nodes in transformedData
      const newSelection = {
        boards: new Map<string, TreeNodeData>(),
        mediums: new Map<string, TreeNodeData>(),
        organizations: new Map<string, TreeNodeData>(),
        standards: new Map<string, TreeNodeData>(),
        divisions: new Map<string, TreeNodeData>(),
      };

      academicRules.boards?.forEach((id) => {
        const node = idToNode.get(id);
        if (node) newSelection.boards.set(id, node);
      });
      academicRules.mediums?.forEach((id) => {
        const node = idToNode.get(id);
        if (node) newSelection.mediums.set(id, node);
      });
      academicRules.stages?.forEach((id) => {
        const node = idToNode.get(id);
        if (node) newSelection.organizations.set(id, node);
      });
      academicRules.classes?.forEach((id) => {
        const node = idToNode.get(id);
        if (node) newSelection.standards.set(id, node);
      });
      academicRules.divisions?.forEach((id) => {
        const node = idToNode.get(id);
        if (node) newSelection.divisions.set(id, node);
      });

      setSelectedByType(newSelection);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSelectedNodes, academicRules, transformedData.length, idToNode]); // Added dependencies to handle async data

  const getAllChildIds = (node: TreeNodeData): string[] => {
    let ids: string[] = [node.id];
    if (node.children) {
      node.children.forEach((child) => {
        ids = ids.concat(getAllChildIds(child));
      });
    }
    return ids;
  };

  /** Gather full subtree nodes (including the root node). */
  const collectSubtreeNodes = (node: TreeNodeData): TreeNodeData[] => {
    const acc: TreeNodeData[] = [node];
    if (node.children?.length) {
      node.children.forEach((child) => {
        acc.push(...collectSubtreeNodes(child));
      });
    }
    return acc;
  };

  const getSelectionState = (node: TreeNodeData) => {
    const ids = getAllChildIds(node);
    const checked = ids.every((id) => aggregatedSelectedIds.has(id));
    return { checked, mixed: !checked && ids.some((id) => aggregatedSelectedIds.has(id)) };
  };

  /** Toggle entire subtree selection (add or remove node + descendants) */
  const toggleSubtree = (node: TreeNodeData) => {
    const subtree = collectSubtreeNodes(node);
    const fullySelected = subtree.every((n) => aggregatedSelectedIds.has(n.id));
    // Build a lookup map for parent traversal (using the memoized idToNode)

    // Helper to collect ancestors (excluding root null parent) upward chain
    const collectAncestors = (n: TreeNodeData): TreeNodeData[] => {
      const ancestors: TreeNodeData[] = [];
      let current: TreeNodeData | undefined = n;
      while (current?.parentId) {
        const parent = idToNode.get(current.parentId);
        if (!parent) break;
        ancestors.push(parent);
        current = parent;
      }
      return ancestors;
    };

    setSelectedByType((prev) => {
      const next = {
        boards: new Map(prev.boards),
        mediums: new Map(prev.mediums),
        organizations: new Map(prev.organizations),
        standards: new Map(prev.standards),
        divisions: new Map(prev.divisions),
      };

      if (fullySelected) {
        // Deselect subtree
        subtree.forEach((n) => {
          const key = ensureKnownType(n.type);
          if (key) next[key].delete(n.id);
        });
        // After removal, ensure ancestors without any selected descendants are also removed
        subtree.forEach((n) => {
          collectAncestors(n).forEach((ancestor) => {
            const ancestorDescIds = getAllChildIds(ancestor);
            const anySelectedDesc = ancestorDescIds.some(
              (id) => id !== ancestor.id && aggregatedSelectedIds.has(id)
            );
            const ancestorKey = ensureKnownType(ancestor.type);
            if (ancestorKey && !anySelectedDesc) {
              next[ancestorKey].delete(ancestor.id);
            }
          });
        });
      } else {
        // Select subtree
        subtree.forEach((n) => {
          const key = ensureKnownType(n.type);
          if (key) next[key].set(n.id, n);
        });
        // Select ancestors as well
        collectAncestors(node).forEach((ancestor) => {
          const key = ensureKnownType(ancestor.type);
          if (key) next[key].set(ancestor.id, ancestor);
        });
      }

      return next;
    });
  };

  /**
   * Build a hierarchical tree of ONLY selected nodes, preserving ancestor chain.
   * A node is included if it itself is selected OR it has at least one selected descendant.
   * Children array is pruned recursively.
   */
  const buildSelectedHierarchy = (nodes: TreeNodeData[]): TreeNodeData[] =>
    pruneTreeBySelectedIds(nodes, aggregatedSelectedIds);

  const handleClearAll = () => {
    setSelectedByType({
      boards: new Map(),
      mediums: new Map(),
      organizations: new Map(),
      standards: new Map(),
      divisions: new Map(),
    });
  };

  const handleSelectAll = () => {
    const buckets = {
      boards: new Map<string, TreeNodeData>(),
      mediums: new Map<string, TreeNodeData>(),
      organizations: new Map<string, TreeNodeData>(),
      standards: new Map<string, TreeNodeData>(),
      divisions: new Map<string, TreeNodeData>(),
    };
    const traverse = (nodes: TreeNodeData[]) => {
      nodes.forEach((n) => {
        const key = ensureKnownType(n.type);
        if (key) buckets[key].set(n.id, n);
        if (n.children?.length) traverse(n.children);
      });
    };
    traverse(transformedData);
    setSelectedByType(buckets);
  };

  const handleApply = () => {
    if (onApply) {
      const breakdownIds = {
        boards: Array.from(selectedByType.boards.keys()),
        mediums: Array.from(selectedByType.mediums.keys()),
        organizations: Array.from(selectedByType.organizations.keys()),
        standards: Array.from(selectedByType.standards.keys()),
        divisions: Array.from(selectedByType.divisions.keys()),
      };
      const breakdownNodes = {
        boards: Array.from(selectedByType.boards.values()),
        mediums: Array.from(selectedByType.mediums.values()),
        organizations: Array.from(selectedByType.organizations.values()),
        standards: Array.from(selectedByType.standards.values()),
        divisions: Array.from(selectedByType.divisions.values()),
      };
      const hierarchicalSelectedTree = buildSelectedHierarchy(transformedData);

      onApply(
        Array.from(aggregatedSelectedIds),
        breakdownIds,
        aggregatedSelectedNodes,
        breakdownNodes,
        hierarchicalSelectedTree
      );
    }
    onClose();
  };

  const selectedCount = aggregatedSelectedIds.size;
  const divisionCount = selectedByType.divisions.size;
  const unavailable = isLoading || isError;
  const allSelected =
    selectedCount === idToNode.size &&
    Array.from(idToNode.keys()).every((id) => aggregatedSelectedIds.has(id));

  return (
    <>
      <Scrollbar
        sx={{
          flex: 1,
          minHeight: 0,
          bgcolor: 'background.neutral',
          p: { xs: 2, sm: 3 },
        }}
      >
        <Card
          component="section"
          aria-label="Academic hierarchy"
          variant="outlined"
          sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2 }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            useFlexGap
            flexWrap="wrap"
            spacing={1}
            sx={{ pb: 1.5, mb: 1, borderBottom: 1, borderColor: 'divider' }}
          >
            <Label color="primary" variant="soft" role="status">
              {divisionCount} {divisionCount === 1 ? 'division' : 'divisions'} selected
            </Label>
            <Stack direction="row" spacing={1}>
              <Button
                type="button"
                variant="outlined"
                size="small"
                color="inherit"
                startIcon={<Iconify icon={GlobalIcons.approvedIcon} width={18} />}
                disabled={applying || unavailable || allSelected || !idToNode.size}
                onClick={handleSelectAll}
              >
                Select All
              </Button>
              <Button
                type="button"
                variant="text"
                color="inherit"
                size="small"
                startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
                disabled={applying || unavailable || !selectedCount}
                onClick={handleClearAll}
              >
                Clear All
              </Button>
            </Stack>
          </Stack>

          {isLoading ? (
            <Stack spacing={1} aria-label="Loading academic filters" aria-busy="true" role="status">
              {[0, 1, 2].map((row) => (
                <Skeleton key={row} variant="rounded" height={44} />
              ))}
            </Stack>
          ) : isError ? (
            <Alert
              severity="error"
              action={
                onRetry && (
                  <Button
                    size="small"
                    color="inherit"
                    startIcon={<Iconify icon={GlobalIcons.refresh} width={18} />}
                    onClick={onRetry}
                  >
                    Retry
                  </Button>
                )
              }
            >
              Unable to load academic filters.
            </Alert>
          ) : transformedData.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ px: 1, py: 2 }}>
              No academic filters are available.
            </Typography>
          ) : (
            <>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', px: 1, pb: 1 }}
              >
                Selecting a branch includes all items below it.
              </Typography>
              <Box component="ul" role="list" sx={treeListSx}>
                {transformedData.map((node) => (
                  <TreeNode
                    key={node.id}
                    node={node}
                    getSelectionState={getSelectionState}
                    toggleSubtree={toggleSubtree}
                  />
                ))}
              </Box>
            </>
          )}
        </Card>
      </Scrollbar>

      <Stack
        direction="row"
        gap={1.5}
        alignItems="center"
        justifyContent="flex-end"
        flexWrap="wrap"
        sx={{
          px: { xs: 2, sm: 3 },
          py: 1.75,
          flexShrink: 0,
          bgcolor: 'background.paper',
          borderTop: 1,
          borderColor: 'divider',
        }}
      >
        <Button
          type="button"
          startIcon={<Iconify icon={GlobalIcons.cancel} width={18} />}
          variant="outlined"
          size="small"
          disabled={applying}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="contained"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.applyFilter} width={18} />}
          size="small"
          loading={applying}
          disabled={unavailable}
          onClick={handleApply}
        >
          {applyLabel}
        </Button>
      </Stack>
    </>
  );
};

export default React.memo(AcademicTreeView);
