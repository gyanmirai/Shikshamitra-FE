import type { ReactNode } from 'react';

import { useId, useState } from 'react';
import { createFilterOptions } from '@mui/material/Autocomplete';
import { Stack, TextField, Typography, CircularProgress } from '@mui/material';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';

import { useFormInheritance } from '../hooks/use-form-inheritance';
import { getAdmissionDefinitionLabel } from '../../admission-definition-select';

import type { AdmissionDefinitionOption } from '../../use-admission-definition-options';

type SourceOption = AdmissionDefinitionOption & { savedLabel?: string };
const labelFor = (option: SourceOption) => option.savedLabel ?? getAdmissionDefinitionLabel(option);
const filterSources = createFilterOptions<SourceOption>({ stringify: labelFor });

/** Saved previews can select approved sources, without offering approval or draft mutations. */
export function SavedInquirySourcePicker({
  sources,
  sourceId,
  onChange,
  loading = false,
}: {
  sources: SourceOption[];
  sourceId: string | null;
  onChange: (id: string | null) => void;
  loading?: boolean;
}) {
  return (
    <PaginatedSearchSelect<SourceOption>
      label="Preview Using Inquiry Form"
      name="inquiryPreviewSource"
      fullWidth
      size="small"
      minChars={0}
      value={sources.find((source) => source.id === sourceId) ?? null}
      isLoading={loading}
      fetchOptions={async (search) => ({
        data: sources.filter((source) =>
          labelFor(source).toLowerCase().includes(search.toLowerCase())
        ),
        hasMore: false,
      })}
      getOptionLabel={labelFor}
      getOptionKey={(option) => option.id}
      isOptionEqualToValue={(option, selected) => option.id === selected.id}
      filterOptions={(_, state) => filterSources(sources, state)}
      onChange={(_, option) => onChange(option?.id ?? null)}
      noOptionsText="No approved Inquiry forms"
    />
  );
}

/** One identity-based picker for saved versions, retained connections and published choices. */
export function InquirySourcePicker({ action }: { action?: ReactNode } = {}) {
  const inheritance = useFormInheritance()!;
  const inputId = useId();
  const [selected, setSelected] = useState<SourceOption | null>(null);
  const saved = (inheritance.formik.values.inheritance?.sources ?? []).map((source, index) => ({
    id: source.inquiryFormDefinitionId,
    name: '',
    version: 0,
    savedLabel: `Saved Inquiry ${index + 1}`,
  }));
  const retained: SourceOption[] = inheritance.canViewSources
    ? inheritance.connected.map((source) => ({
        id: source.inquiryFormDefinitionId,
        name: source.name,
        version: source.version,
      }))
    : [];
  const current = inheritance.canViewSources ? inheritance.source : undefined;
  const available = new Map<string, SourceOption>([
    ...saved.map((source) => [source.id, source] as const),
    ...retained.map((source) => [source.id, source] as const),
    ...(selected && inheritance.canViewSources ? [[selected.id, selected] as const] : []),
    ...(current ? [[current.id, current] as const] : []),
  ]);
  const value = inheritance.sourceId ? (available.get(inheritance.sourceId) ?? null) : null;

  // Mount the remote picker only when its controller supplies the real source loader.
  // Its initial empty-query request must not consume the provider's placeholder callback.
  const picker = inheritance.initializingSources ? (
    <TextField
      id={inputId}
      fullWidth
      size="small"
      disabled
      slotProps={{
        input: {
          endAdornment: <CircularProgress size={20} aria-label="Loading Inquiry Forms" />,
        },
      }}
    />
  ) : (
    <PaginatedSearchSelect<SourceOption>
      id={inputId}
      label=""
      name="inquiryPreviewSource"
      fullWidth
      size="small"
      minChars={0}
      debounceMs={300}
      clearSearchOnOpen
      searchOnValueReset={false}
      value={value}
      disabled={inheritance.formik.isSubmitting}
      isLoading={Boolean(
        inheritance.sourceLoading ||
          inheritance.loading ||
          (inheritance.connectionsLoading && !inheritance.hasMoreConnections)
      )}
      loadingLabel="Loading Inquiry Forms"
      fetchOptions={
        inheritance.canViewSources
          ? inheritance.fetchSources
          : async () => ({ data: [], hasMore: false })
      }
      getOptionLabel={labelFor}
      getOptionKey={(option) => option.id}
      isOptionEqualToValue={(option, selectedOption) => option.id === selectedOption.id}
      filterOptions={(options, state) =>
        filterSources(
          [
            ...new Map([
              ...available,
              ...(inheritance.canViewSources
                ? options.map((option) => [option.id, option] as const)
                : []),
            ]).values(),
          ],
          state
        )
      }
      onChange={(_, option) => {
        setSelected(option);
        inheritance.selectSource(option?.id ?? null);
      }}
      error={inheritance.sourceFailed}
      helperText={
        inheritance.sourceFailed
          ? 'Inquiry information is unavailable. Your question adjustments are preserved.'
          : undefined
      }
      noOptionsText={
        inheritance.canViewSources ? 'No matching Inquiry forms found' : 'No saved Inquiry forms'
      }
    />
  );

  return (
    <Stack spacing={0.5} sx={{ minWidth: 0 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={0.5}>
        <Typography component="label" htmlFor={inputId} variant="body2">
          Preview inquiry form
        </Typography>
        {action}
      </Stack>
      {picker}
    </Stack>
  );
}
