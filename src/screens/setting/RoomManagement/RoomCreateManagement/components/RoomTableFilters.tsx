import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';

import { ALL_ROOMS_FILTER } from '../types/room-table';

import type { RoomBuildingOption } from '../types/room-table';

interface Props {
  buildings: RoomBuildingOption[];
  buildingId: string;
  disabled: boolean;
  onBuildingChange: (id: string) => void;
}

export default function RoomTableFilters({
  buildings,
  buildingId,
  disabled,
  onBuildingChange,
}: Props) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 1,
        px: 1,
        py: 0.5,
        flexShrink: 0,
      }}
    >
      <Box sx={{ width: { xs: 1, sm: 260 }, maxWidth: 1 }}>
        <TextField
          select
          fullWidth
          size="small"
          label="Building"
          value={buildingId}
          disabled={disabled}
          onChange={(event) => onBuildingChange(event.target.value)}
        >
          <MenuItem value={ALL_ROOMS_FILTER}>All Buildings</MenuItem>
          {buildings.map((building) => (
            <MenuItem key={building.id} value={building.id}>
              {building.buildingName}
            </MenuItem>
          ))}
        </TextField>
      </Box>
    </Box>
  );
}
