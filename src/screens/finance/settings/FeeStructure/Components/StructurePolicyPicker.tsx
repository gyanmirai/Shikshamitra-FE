import type {
  StructureSettings,
  StructureCandidate,
} from 'src/redux/finance/feeStructureWorkspace';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { shikshaMitraToast } from 'src/components/toast';
import { EmptyContent } from 'src/components/empty-content';
import { useRef, useState, useEffect, useCallback } from 'react';
import { SearchNotFound } from 'src/components/search-not-found';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { DefaultIndicator } from 'src/screens/finance/components/DefaultIndicator';
import FinanceFormSkeleton from 'src/screens/finance/components/FinanceFormSkeleton';
import {
  Box,
  List,
  Paper,
  Alert,
  Stack,
  Button,
  Skeleton,
  ListItem,
  TextField,
  Typography,
  DialogActions,
  ListItemButton,
  CircularProgress,
} from '@mui/material';

import StructurePolicyPreview from './StructurePolicyPreview';
import { policyImpactRows, refundPolicyMatchesHeads } from '../policyImpactModel';

import type { ImpactPolicyData } from '../policyImpactModel';
import type { StructurePolicyFamily } from '../feeStructureModel';
import type { StructurePolicyImpact } from './FeeStructurePoliciesStep';

export interface StructurePolicyCatalog {
  items: ImpactPolicyData[];
  ready?: boolean;
  loading: boolean;
  error: boolean;
  retry: () => void;
}

interface Props {
  family: Pick<StructurePolicyImpact, 'key' | 'label' | 'description'>;
  candidate: StructureCandidate;
  settings: StructureSettings;
  catalog: StructurePolicyCatalog;
  canSelect: boolean;
  busy: boolean;
  onChange: (family: StructurePolicyFamily, version: string) => void;
  onClose: () => void;
}

export default function StructurePolicyPicker({
  family,
  candidate,
  settings,
  catalog,
  canSelect,
  busy,
  onChange,
  onClose,
}: Props) {
  const { key, label, description } = family;
  const [search, setSearch] = useState('');
  const [previewVersionId, setPreviewVersionId] = useState<string>();
  const searchInput = useRef<HTMLInputElement>(null);
  const refreshOnClose = useRef(false);
  const previewPane = useRef<HTMLDivElement>(null);
  const markCatalogForRefresh = useCallback(() => {
    refreshOnClose.current = true;
  }, []);
  const query = search.trim().toLowerCase();
  const attachedVersionId = candidate[`${key}PolicyVersionId`]?.trim().toLowerCase();
  const attachedPolicyId = candidate[`${key}PolicyId`]?.trim().toLowerCase();
  const familyPolicies = settings.policies.filter((policy) => policy.family === key);
  const options = familyPolicies
    .filter((policy) => policy.name.toLowerCase().includes(query))
    .map((policy) => {
      const selected = attachedVersionId
        ? policy.versionId.trim().toLowerCase() === attachedVersionId
        : policy.id.trim().toLowerCase() === attachedPolicyId;
      const detail = catalog.items.find(
        (item) => item.id === policy.id && item.currentVersionId === policy.versionId
      );
      const refund = key === 'refund' ? (policy.feeHeadScope ? policy : detail) : undefined;
      const eligible = refundPolicyMatchesHeads(refund, candidate.feeHeads);
      const refundHeads =
        refund?.feeHeadScope === 'AllFeeHeads'
          ? ['All fee heads']
          : (refund?.applicableFeeHeadIds?.map(
              (id) =>
                policy.feeHeadNames?.[id] ??
                settings.heads.find((head) => head.id === id)?.name ??
                'Fee head name unavailable'
            ) ?? []);
      const coverage =
        key === 'collection'
          ? policyImpactRows(
              key,
              {
                ...candidate,
                collectionPolicyId: policy.id,
                collectionPolicyVersionId: policy.versionId,
              },
              settings,
              detail
            )
          : undefined;
      return { policy, selected, eligible, refundHeads, coverage };
    });
  const filteredEmpty = Boolean(query && familyPolicies.length && !options.length);
  const preview =
    options.find(({ policy }) => policy.versionId === previewVersionId) ??
    options.find(({ selected }) => selected) ??
    options[0];
  const shownVersionId = preview?.policy.versionId;

  useEffect(() => {
    if (previewPane.current) previewPane.current.scrollTop = 0;
  }, [shownVersionId]);

  const close = () => {
    if (busy) return;
    if (refreshOnClose.current) catalog.retry();
    onClose();
  };

  const select = (versionId: string) => {
    if (busy || !canSelect) return;
    onChange(key, versionId);
    if (versionId) shikshaMitraToast.success({ message: `${label} added to this draft.` });
    close();
  };

  return (
    <CustomDialog
      open
      title={`Choose ${label}`}
      titleInfo={description}
      titleInfoPlacement="right"
      maxWidth="lg"
      hasForm={false}
      guardUnsavedChanges={false}
      disableClose={busy}
      handleClose={close}
      paperProps={{ sx: { mx: 2, width: (theme) => `calc(100% - ${theme.spacing(4)})` } }}
    >
      <DialogScrollContent sx={{ overflow: 'visible' }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(280px, 2fr) minmax(0, 3fr)' },
            height: { md: 'clamp(240px, calc(100dvh - 224px), 620px)' },
            gap: 2,
          }}
        >
          <Paper
            variant="outlined"
            sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}
          >
            <Stack
              spacing={1}
              sx={{ flexShrink: 0, p: 1.5, borderBottom: 1, borderColor: 'divider' }}
            >
              <TextField
                inputRef={searchInput}
                size="small"
                label="Search policies"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                slotProps={{ htmlInput: { 'aria-label': `Search ${label.toLowerCase()} choices` } }}
              />
              {catalog.error && (
                <Alert
                  severity="error"
                  action={
                    <Button
                      size="small"
                      onClick={catalog.retry}
                      disabled={busy}
                      startIcon={<Iconify icon={GlobalIcons.refresh} />}
                    >
                      Retry
                    </Button>
                  }
                >
                  Policies could not be loaded.
                </Alert>
              )}
            </Stack>
            <Scrollbar
              ariaLabel={`${label} choices scroll area`}
              autoHide={false}
              sx={{ flex: 1, maxHeight: { xs: '32dvh', md: 'none' } }}
            >
              {options.length > 0 ? (
                <List disablePadding aria-label={`${label} choices`} sx={{ maxHeight: 'none' }}>
                  {options.map(({ policy, selected, eligible, refundHeads, coverage }) => {
                    const identity = `${policy.name} version ${policy.versionNumber}`;
                    const isPreviewed = shownVersionId === policy.versionId;
                    const refundRestriction =
                      key === 'refund' && eligible !== true
                        ? eligible === false
                          ? 'No matching fee heads'
                          : catalog.loading
                            ? 'Checking fee head coverage…'
                            : 'Fee head coverage unavailable'
                        : undefined;
                    return (
                      <ListItem
                        key={policy.versionId}
                        disablePadding
                        divider
                        sx={{
                          gap: 1,
                          pr: 1.5,
                          borderInlineStart: '3px solid',
                          borderInlineStartColor: (theme) =>
                            isPreviewed ? (theme.vars ?? theme).palette.primary.main : 'transparent',
                          bgcolor: isPreviewed ? 'action.selected' : undefined,
                          '&:hover, &:focus-within': {
                            bgcolor: isPreviewed ? 'action.selected' : 'action.hover',
                          },
                        }}
                      >
                        <ListItemButton
                          component="button"
                          type="button"
                          aria-label={`Preview ${identity}`}
                          aria-description={
                            key !== 'collection' && policy.isDefault ? 'Default policy' : undefined
                          }
                          aria-pressed={isPreviewed}
                          onClick={() => setPreviewVersionId(policy.versionId)}
                          sx={{
                            alignSelf: 'stretch',
                            textAlign: 'left',
                            minWidth: 0,
                            '&:hover, &.Mui-focusVisible': { bgcolor: 'transparent' },
                            '&.Mui-focusVisible': {
                              outline: '2px solid',
                              outlineColor: 'primary.main',
                              outlineOffset: -2,
                            },
                          }}
                        >
                          <Stack
                            component="span"
                            spacing={0.25}
                            sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
                          >
                            <Stack
                              component="span"
                              direction="row"
                              spacing={0.5}
                              alignItems="center"
                            >
                              <Typography component="span" variant="subtitle2">
                                {policy.name}
                              </Typography>
                              {key !== 'collection' && policy.isDefault && (
                                <DefaultIndicator label="Default policy" decorative />
                              )}
                            </Stack>
                            {key === 'collection' && (
                              <Typography component="span" variant="caption" color="text.secondary">
                                {coverage
                                  ? `Late fees on ${coverage.filter((row) => row.treatment === 'Late fee applies').length} of ${coverage.length} fee heads`
                                  : catalog.loading
                                    ? 'Checking fee head coverage…'
                                    : 'Fee head coverage unavailable'}
                              </Typography>
                            )}
                            {refundHeads.length > 0 && (
                              <Typography component="span" variant="caption" color="text.secondary">
                                {refundHeads.join(', ')}
                              </Typography>
                            )}
                            {refundRestriction && (
                              <Typography component="span" variant="caption" color="text.secondary">
                                {refundRestriction}
                              </Typography>
                            )}
                          </Stack>
                        </ListItemButton>
                        {selected ? (
                          <Label color="success" sx={{ flexShrink: 0 }}>
                            Selected
                          </Label>
                        ) : (
                          <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            color="inherit"
                            sx={{ flexShrink: 0 }}
                            aria-label={`Select ${identity}`}
                            disabled={busy || !canSelect || !!refundRestriction}
                            onClick={() => select(policy.versionId)}
                          >
                            Select
                          </Button>
                        )}
                      </ListItem>
                    );
                  })}
                </List>
              ) : catalog.loading && !filteredEmpty ? (
                <FinanceFormSkeleton label={`Loading ${label.toLowerCase()} choices`}>
                  <Stack aria-hidden="true">
                    {[0, 1, 2, 3].map((row) => (
                      <Stack
                        key={row}
                        direction="row"
                        alignItems="center"
                        spacing={1.5}
                        sx={{
                          px: 2,
                          py: 1.5,
                          minHeight: key === 'proration' ? 56 : 64,
                          '&:not(:last-child)': { borderBottom: 1, borderColor: 'divider' },
                        }}
                      >
                        <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
                          <Skeleton variant="text" width="72%" height={20} />
                          {key !== 'proration' && (
                            <Skeleton variant="text" width="48%" height={16} />
                          )}
                        </Stack>
                        <Skeleton
                          variant="rounded"
                          width={64}
                          height={30}
                          sx={{ flexShrink: 0, borderRadius: 1 }}
                        />
                      </Stack>
                    ))}
                  </Stack>
                </FinanceFormSkeleton>
              ) : filteredEmpty ? (
                <Stack alignItems="center" spacing={1.5} sx={{ p: 2 }}>
                  <SearchNotFound
                    query={search.trim()}
                    role="status"
                    sx={{ overflowWrap: 'anywhere' }}
                  />
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    startIcon={<Iconify icon={GlobalIcons.resetFilter} />}
                    onClick={() => {
                      setSearch('');
                      searchInput.current?.focus();
                    }}
                  >
                    Clear search
                  </Button>
                </Stack>
              ) : (
                !catalog.error && (
                  <EmptyContent
                    role="status"
                    title={`No published ${label.toLowerCase()} is available for this academic year.`}
                    slotProps={{ img: { maxWidth: 72 } }}
                    sx={{ py: 2 }}
                  />
                )
              )}
            </Scrollbar>
            {catalog.loading && familyPolicies.length > 0 && (
              <Box sx={{ flexShrink: 0, display: 'grid', placeItems: 'center', p: 1.5 }}>
                <CircularProgress size={20} aria-label="Loading more policies" />
              </Box>
            )}
          </Paper>
          {preview && (
            <Paper
              component="section"
              aria-label="Policy configuration"
              variant="outlined"
              sx={{ display: 'flex', minWidth: 0, minHeight: 0 }}
            >
              <Scrollbar ref={previewPane} sx={{ width: 1, height: { md: 1 } }}>
                <StructurePolicyPreview
                  option={preview.policy}
                  settings={settings}
                  onVersionChanged={markCatalogForRefresh}
                />
              </Scrollbar>
            </Paper>
          )}
        </Box>
      </DialogScrollContent>
      <DialogActions>
        <Button
          type="button"
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          disabled={busy}
          onClick={close}
        >
          Close
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
