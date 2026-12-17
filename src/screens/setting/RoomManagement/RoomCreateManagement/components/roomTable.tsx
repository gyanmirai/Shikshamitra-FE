'use client';

import type { Theme } from '@mui/material/styles';

import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import { useRef, useState } from 'react';
import Button from '@mui/material/Button';
import useMediaQuery from '@mui/material/useMediaQuery';
import LinearProgress from '@mui/material/LinearProgress';
import CustomizableTable from 'src/components/customizabaleTable';

import RoomOrderEditor from './RoomOrderEditor';
import RoomTableFilters from './RoomTableFilters';
import RoomTableFeedback from './RoomTableFeedback';
import { useRoomTable } from '../hooks/useRoomTable';
import RoomFloorAccordion from './RoomFloorAccordion';
import { ALL_ROOMS_FILTER } from '../types/room-table';
import { getRoomTableColumns } from './roomTableColumns';
import { useRoomTableControls } from '../hooks/use-room-table-controls';

import type { RoomTableActions } from '../types/room-table';

export default function RoomTable({
  onArrangingChange,
  ...actions
}: RoomTableActions & {
  onArrangingChange?: (arranging: boolean) => void;
}) {
  const { onDelete, onEdit } = actions;
  const workspace = useRoomTable();
  const {
    roomsQuery,
    buildingsQuery,
    rooms,
    building,
    buildings,
    floors,
    showRoomList,
    buildingId,
    floorId,
    changeBuilding,
    setFloorId,
    params,
    search,
    filters,
  } = workspace;
  const controls = useRoomTableControls(workspace);
  const [arranging, setArranging] = useState(false);
  const isPhone = useMediaQuery<Theme>((theme) => theme.breakpoints.down('sm'));
  const actionRef = useRef<HTMLButtonElement>(null);
  const floorRoomCount = floors.find((floor) => floor.id === floorId)?.roomCount;
  const roomCount = roomsQuery.currentData?.totalCount ?? floorRoomCount ?? 0;
  const hasFilters = Boolean(search) || filters.length > 0;
  const clearCriteria = controls.onClearCriteria;
  const refreshing = roomsQuery.isFetching && Boolean(roomsQuery.currentData);
  const setEditor = (open: boolean) => {
    setArranging(open);
    onArrangingChange?.(open);
    if (!open) requestAnimationFrame(() => actionRef.current?.focus());
  };

  const table = (
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
      aria-busy={roomsQuery.isFetching}
    >
      <Box sx={{ height: 2, flexShrink: 0 }}>
        {refreshing && <LinearProgress aria-label="Refreshing rooms" sx={{ height: 1 }} />}
      </Box>
      <CustomizableTable
        {...controls}
        tableId="room-data-table"
        tableTitle="Rooms"
        variant={building ? 'compact' : 'workspace'}
        isShowedDense={!building}
        isPagination={!building || roomCount > Math.min(...controls.rowsPerPageOptions)}
        isLoading={roomsQuery.isFetching && !roomsQuery.currentData}
        columns={getRoomTableColumns({
          ...actions,
          floorScoped: Boolean(building),
          compact: Boolean(building),
          prioritizeFeatures: Boolean(building) && isPhone,
          onDelete: onDelete ? (room) => onDelete(room, params) : undefined,
        })}
        data={rooms}
        exportScope="loaded"
        toolbarFilters={
          building &&
          onEdit && (
            <Button
              ref={actionRef}
              size="small"
              color="inherit"
              variant="outlined"
              disabled={
                roomsQuery.isError ||
                roomsQuery.isLoading ||
                (floorRoomCount ?? workspace.totalCount) < 2
              }
              onClick={() => setEditor(true)}
            >
              Arrange rooms
            </Button>
          )
        }
        wrapperProps={{
          sx: {
            height: building ? 'auto' : 1,
            '& .MuiPaper-root:has(> .MuiTablePagination-root)': {
              flexWrap: { xs: 'wrap', sm: 'nowrap' },
              p: building ? 1 : { xs: 1, sm: 2 },
            },
            '& .MuiTablePagination-root': {
              flex: { xs: '1 1 100%', sm: '1 1 auto' },
              width: { xs: 1, sm: 'auto' },
            },
            '& .MuiTablePagination-toolbar': { px: { xs: 0, sm: 2 } },
          },
        }}
        tableContainerProps={building ? undefined : { sx: { height: 1 } }}
        searchFieldProps={{
          placeholder: 'Search rooms...',
          inputProps: { 'aria-label': 'Search rooms' },
          sx: building
            ? { width: { xs: 1, sm: 'auto' }, flex: { sm: '1 1 150px' }, maxWidth: { sm: 300 } }
            : undefined,
        }}
        noDataText={<RoomTableFeedback filtered={hasFilters} onAction={clearCriteria} />}
        errorContent={
          roomsQuery.isError && (
            <RoomTableFeedback
              error
              busy={roomsQuery.isFetching}
              onAction={() => roomsQuery.refetch()}
            />
          )
        }
      />
    </Box>
  );

  return (
    <Box
      sx={{ display: 'flex', flexDirection: 'column', gap: 1, minHeight: 0, minWidth: 0, flex: 1 }}
    >
      <RoomTableFilters
        buildings={buildings}
        buildingId={buildingId}
        disabled={arranging || buildingsQuery.isLoading || buildingsQuery.isError}
        onBuildingChange={(id) => {
          clearCriteria();
          changeBuilding(id);
        }}
      />
      {buildingsQuery.isLoading && <LinearProgress aria-label="Loading buildings" />}
      {buildingsQuery.isError && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={() => buildingsQuery.refetch()}>
              Retry
            </Button>
          }
        >
          Buildings could not be loaded. Retry to browse by floor.
        </Alert>
      )}
      {building && !floors.length && (
        <Alert severity="info">No floors have been added to this building.</Alert>
      )}
      {building && floors.length > 0 && (
        <Box
          component="section"
          aria-label="Building floors"
          tabIndex={0}
          sx={{
            flex: arranging ? 1 : '0 1 auto',
            minHeight: 0,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            overflowX: 'hidden',
            overflowY: 'auto',
            mx: 1,
            mb: 1,
            border: 1,
            borderColor: 'divider',
            borderRadius: 2,
            bgcolor: 'background.paper',
            '&:focus-visible': {
              outline: '2px solid',
              outlineColor: 'primary.main',
              outlineOffset: -2,
            },
            '& > .MuiAccordion-root': {
              flexShrink: 0,
              m: 0,
              borderRadius: 0,
              boxShadow: 'none',
              bgcolor: 'background.paper',
            },
            '& > .MuiAccordion-root + .MuiAccordion-root': {
              borderTop: 1,
              borderColor: 'divider',
            },
            '& > .MuiAccordion-root.Mui-expanded': arranging
              ? {
                  flex: '1 0 auto',
                  minHeight: { xs: 340, sm: 250 },
                  display: 'flex',
                  flexDirection: 'column',
                  '& > .MuiCollapse-root': { flex: '1 1 0', minHeight: 0, overflow: 'hidden' },
                  '& .MuiCollapse-wrapper, & .MuiCollapse-wrapperInner, & .MuiAccordion-region, & .MuiAccordionDetails-root':
                    {
                      height: 1,
                      minWidth: 0,
                      minHeight: 0,
                      display: 'flex',
                      flexDirection: 'column',
                    },
                }
              : undefined,
            '& .MuiAccordionDetails-root': { p: 0 },
            '& .MuiAccordionDetails-root .MuiCard-root': {
              border: 0,
              borderRadius: 0,
              boxShadow: 'none',
            },
          }}
        >
          {floors.map((floor) => {
            const expanded = floor.id === floorId;
            return (
              <RoomFloorAccordion
                key={floor.id}
                floor={floor}
                expanded={expanded}
                arranging={arranging}
                onToggle={() => {
                  if (!arranging) {
                    clearCriteria();
                    setFloorId(expanded ? null : floor.id);
                  }
                }}
              >
                {expanded &&
                  (arranging ? (
                    <RoomOrderEditor
                      buildingId={buildingId}
                      floorId={floor.id}
                      onClose={() => setEditor(false)}
                      onSaved={() => {
                        workspace.changeSort([]);
                        setEditor(false);
                      }}
                    />
                  ) : (
                    table
                  ))}
              </RoomFloorAccordion>
            );
          })}
        </Box>
      )}
      {showRoomList && buildingId === ALL_ROOMS_FILTER && table}
    </Box>
  );
}
