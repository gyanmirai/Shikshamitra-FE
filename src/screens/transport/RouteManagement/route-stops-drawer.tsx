import { CSS } from '@dnd-kit/utilities';
import { DndContext } from '@dnd-kit/core';
import { useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { useDebounceEffect } from 'src/hooks/use-debounce';
import { FormSectionCard } from 'src/components/form-section-card';
import { useGetRouteStopOptionsQuery } from 'src/redux/transport/vehicle-management/route-planning-api';
import {
  arrayMove,
  useSortable,
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  Box,
  Stack,
  Button,
  Tooltip,
  TextField,
  IconButton,
  Typography,
  Autocomplete,
} from '@mui/material';

import { useRouteStopSorting } from './route-stop-sorting';
import { RouteStopFareFields } from './route-stop-fare-fields';
import { getPlanningError, mergeSharedStopFares } from './route-planning-model';

import type { PlanningStop } from './route-planning-model';
import type { RouteStopPricing } from './route-setup-model';

function AssignedStopRow({
  stop,
  position,
  canReorder,
  onRemove,
  fareFields,
}: {
  stop: PlanningStop;
  position: number;
  canReorder: boolean;
  onRemove: () => void;
  fareFields?: React.ReactNode;
}) {
  const sortable = useSortable({ id: stop.stopId, disabled: !canReorder });
  return (
    <Stack
      ref={sortable.setNodeRef}
      component="li"
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
      }}
      sx={{
        minHeight: 44,
        px: 0.5,
        border: 1,
        borderColor: sortable.isDragging ? 'primary.main' : 'divider',
        borderRadius: 1,
        bgcolor: sortable.isDragging ? 'action.selected' : 'background.paper',
        position: 'relative',
        zIndex: sortable.isDragging ? 1 : 'auto',
      }}
    >
      <Stack direction="row" alignItems="center" spacing={0.5}>
        <Tooltip title="Drag to reorder. With a keyboard, press Space and use the arrow keys.">
          <span>
            <IconButton
              ref={sortable.setActivatorNodeRef}
              {...sortable.attributes}
              {...sortable.listeners}
              aria-label={`Reorder ${stop.stopName}`}
              disabled={!canReorder}
              sx={{ width: 44, height: 44, cursor: 'grab', touchAction: 'none' }}
            >
              <Iconify icon={GlobalIcons.dragHandle} width={20} />
            </IconButton>
          </span>
        </Tooltip>
        <Typography variant="body2" color="text.secondary" aria-hidden="true">
          {position}
        </Typography>
        <Typography variant="body2" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', pl: 1 }}>
          {stop.stopName}
        </Typography>
        <Tooltip title="Remove stop">
          <IconButton
            size="small"
            aria-label={`Remove ${stop.stopName}`}
            onClick={onRemove}
            sx={{ width: 44, height: 44 }}
          >
            <Iconify icon={GlobalIcons.cancel} />
          </IconButton>
        </Tooltip>
      </Stack>
      {fareFields}
    </Stack>
  );
}

export function RouteStopOrderFields({
  academicMediumId,
  selected,
  onChange,
  onSharedFaresLoaded,
  actions,
  error,
  pricing,
}: {
  academicMediumId: string;
  selected: PlanningStop[];
  onChange: (stops: PlanningStop[]) => void;
  onSharedFaresLoaded: (stops: PlanningStop[]) => void;
  actions?: React.ReactNode;
  error?: string;
  pricing?: RouteStopPricing;
}) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  useDebounceEffect(() => setSearch(input.trim()), 300);
  const optionsQuery = useGetRouteStopOptionsQuery({ academicMediumId, search });
  useEffect(() => {
    if (!pricing || !optionsQuery.currentData) return;
    const refreshed = mergeSharedStopFares(selected, optionsQuery.currentData);
    if (refreshed !== selected) onSharedFaresLoaded(refreshed);
  }, [onSharedFaresLoaded, optionsQuery.currentData, pricing, selected]);
  useEffect(() => {
    if (optionsQuery.error) {
      shikshaMitraToast.error({
        message: getPlanningError(
          optionsQuery.error,
          'Unable to load stop options. Retry the stop search.'
        ),
        dedupeKey: 'transport-route-stop-options',
      });
    }
  }, [optionsQuery.error]);
  const options =
    optionsQuery.currentData?.filter(
      (option) => !selected.some((stop) => stop.stopId === option.id)
    ) ?? [];
  const stopIds = selected.map(({ stopId }) => stopId);
  const sorting = useRouteStopSorting(stopIds, (from, to) =>
    onChange(arrayMove(selected, from, to))
  );

  return (
    <FormSectionCard
      title="Assigned Stops"
      icon={GlobalIcons.transportStops}
      descriptionTooltip="Set the pickup order here. Review the drop order on the timings step."
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'flex-start' }}>
        <Autocomplete
          sx={{ flex: 1, minWidth: 0 }}
          options={options}
          value={null}
          getOptionLabel={(stop) => stop.stopName}
          inputValue={input}
          onInputChange={(_, value) => setInput(value)}
          filterOptions={(items) => items}
          loading={optionsQuery.isFetching}
          onChange={(_, option) => {
            if (!option) return;
            onChange([
              ...selected,
              {
                stopId: option.id,
                stopName: option.stopName,
                order: selected.length + 1,
                latitude: option.latitude,
                longitude: option.longitude,
                googlePlaceId: option.googlePlaceId,
                stopFare: option.stopFare,
                stopFareEffectiveFrom: option.stopFareEffectiveFrom,
                sharedStopFare: option.sharedStopFare,
              },
            ]);
            setInput('');
          }}
          noOptionsText={optionsQuery.isError ? 'Unable to load stops' : 'No matching stops'}
          renderInput={(params) => (
            <TextField
              {...params}
              name="stops"
              label="Find an active stop"
              size="small"
              error={Boolean(error)}
              helperText={error}
            />
          )}
        />
        {actions && <Box sx={{ flexShrink: 0 }}>{actions}</Box>}
      </Stack>
      {optionsQuery.isError && (
        <Button
          size="small"
          onClick={() => optionsQuery.refetch()}
          sx={{ alignSelf: 'flex-start' }}
        >
          Retry stop search
        </Button>
      )}
      {selected.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          Add a stop to start setting the order.
        </Typography>
      )}
      {selected.length > 0 && (
        <>
          {selected.length > 1 && (
            <Typography variant="body2" color="text.secondary">
              Drag stops to set pickup order.
            </Typography>
          )}
          <DndContext {...sorting}>
            <SortableContext items={stopIds} strategy={verticalListSortingStrategy}>
              <Stack
                component="ol"
                role="list"
                aria-label="Pickup stop order"
                spacing={0.75}
                sx={{ m: 0, p: 0, listStyle: 'none' }}
              >
                {selected.map((stop, index) => (
                  <AssignedStopRow
                    key={stop.stopId}
                    stop={stop}
                    position={index + 1}
                    canReorder={selected.length > 1}
                    onRemove={() =>
                      onChange(selected.filter((item) => item.stopId !== stop.stopId))
                    }
                    fareFields={
                      pricing && (
                        <RouteStopFareFields
                          stop={stop}
                          pricing={pricing}
                          onChange={(draft) =>
                            onChange(
                              selected.map(({ stopFareDraft, ...item }) => {
                                const next = item.stopId === stop.stopId ? draft : stopFareDraft;
                                return next ? { ...item, stopFareDraft: next } : item;
                              })
                            )
                          }
                        />
                      )
                    }
                  />
                ))}
              </Stack>
            </SortableContext>
          </DndContext>
        </>
      )}
    </FormSectionCard>
  );
}
