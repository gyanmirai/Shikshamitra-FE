import type { TreeNodeData } from './type';

import CloseIcon from '@mui/icons-material/Close';
import { Box, Chip, Stack, Tooltip, IconButton } from '@mui/material';

import { flattenTree } from './academicTreeUtils';

export function AcademicScopeSummary({
  tree,
  divisionIds,
  onRemove,
}: {
  tree: TreeNodeData[];
  divisionIds: string[];
  onRemove?: (divisionIds: string[]) => void;
}) {
  const selected = new Set(divisionIds);
  const covered = new Set<string>();

  function summarize(
    node: TreeNodeData,
    ancestors: string[]
  ): { id: string; label: string; ids: string[] }[] {
    const ids = flattenTree([node])
      .filter(({ type }) => type === 'divisions')
      .map(({ id }) => id);
    const path = [...ancestors, node.name];

    if (ids.length > 0 && ids.every((id) => selected.has(id))) {
      ids.forEach((id) => covered.add(id));
      const scope = node.type === 'divisions' ? 'Division' : 'All divisions';
      return [{ id: node.id, label: `${path.join(' › ')} · ${scope}`, ids }];
    }
    return (node.children ?? []).flatMap((child) => summarize(child, path));
  }

  const summaries = tree.flatMap((node) => summarize(node, []));
  const unknown = divisionIds
    .filter((id) => !covered.has(id))
    .map((id) => ({ id, label: `Division ${id}`, ids: [id] }));

  return (
    <Stack
      component="ul"
      direction="row"
      flexWrap="wrap"
      gap={1}
      sx={{ listStyle: 'none', m: 0, p: 0 }}
    >
      {[...summaries, ...unknown].map(({ id, label, ids }) => (
        <Chip
          component="li"
          key={id}
          size="small"
          variant="outlined"
          label={
            <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
              <span>{label}</span>
              {onRemove && (
                <Tooltip title="Remove academic selection">
                  <IconButton
                    aria-label={`Remove academic selection ${label}`}
                    onClick={() => onRemove(ids)}
                    size="small"
                    sx={{ mr: -0.5, p: 0.25 }}
                  >
                    <CloseIcon fontSize="inherit" />
                  </IconButton>
                </Tooltip>
              )}
            </Box>
          }
          sx={{
            maxWidth: '100%',
            height: 'auto',
            py: 0.5,
            '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
          }}
        />
      ))}
    </Stack>
  );
}
