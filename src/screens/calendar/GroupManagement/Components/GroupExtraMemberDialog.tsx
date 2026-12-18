import type { GroupAudienceRosterMember } from 'src/redux/calendar/GroupManagement/groupManagementApi';

import { useEffect, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useDebounceEffect } from 'src/hooks/use-debounce';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import { useSearchExtraGroupMembersQuery } from 'src/redux/calendar/GroupManagement/groupManagementApi';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  DialogActions,
  FormControlLabel,
  InputAdornment,
  List,
  ListItem,
  Stack,
  TablePagination,
  TextField,
  Typography,
} from '@mui/material';

const PAGE_SIZE = 15;

type Props = {
  academicYearId: string;
  onSave: (members: GroupAudienceRosterMember[]) => void;
  onClose: () => void;
};

export default function GroupExtraMemberDialog({ academicYearId, onSave, onClose }: Props) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(new Map<string, GroupAudienceRosterMember>());
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const hasSelection = selected.size > 0;
  const term = input.trim();
  useDebounceEffect(
    () => {
      setSearch(term);
      setPage(0);
    },
    250,
    [term]
  );

  const canSearch = Boolean(term) && term === search;
  const { currentData, isFetching, error, refetch } = useSearchExtraGroupMembersQuery(
    { academicYearId, search, skipCount: page * PAGE_SIZE, maxResultCount: PAGE_SIZE },
    { skip: !canSearch }
  );
  const waiting = Boolean(term) && (!canSearch || isFetching);
  const results = canSearch && !waiting && !error ? currentData : undefined;
  useEffect(() => {
    if (!hasSelection) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasSelection]);

  const requestClose = () => {
    if (hasSelection) setConfirmDiscard(true);
    else onClose();
  };

  return (
    <CustomDialog
      open
      title="Add Extra Member"
      titleInfo="Search across accessible boards in the selected academic year, or look up an employee."
      maxWidth="sm"
      fullWidth
      paperProps={{
        sx: {
          height: 480,
          // The paper already has a viewport cap. Let the body use the entire paper height.
          '& > [data-dialog-body]': { maxHeight: '100% !important' },
        },
      }}
      hasForm={false}
      guardUnsavedChanges={false}
      handleClose={requestClose}
      closeButtonLabel="Close extra member search"
    >
      <Box sx={{ px: 2, pt: 2, pb: 1, flexShrink: 0 }}>
        <TextField
          fullWidth
          size="small"
          type="search"
          label="Search students or employees"
          placeholder="Name, GR number, roll number or employee code"
          value={input}
          onChange={(event) => {
            setPage(0);
            setInput(event.target.value);
          }}
          slotProps={{
            htmlInput: { autoComplete: 'off', maxLength: 150 },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Iconify icon={GlobalIcons.search} width={18} />
                </InputAdornment>
              ),
            },
          }}
        />
      </Box>
      <DialogScrollContent sx={{ px: 2, py: 0.5 }} scrollBarProps={{ sx: { flex: 1, minHeight: 0 } }}>
        <Stack spacing={1}>
          {waiting && (
            <Stack
              role="status"
              aria-label="Searching for members"
              alignItems="center"
              sx={{ py: 2 }}
            >
              <CircularProgress size={20} />
            </Stack>
          )}
          {canSearch && !waiting && error && (
            <Alert
              severity="error"
              action={
                <Button size="small" color="inherit" onClick={refetch}
                  startIcon={<Iconify icon={GlobalIcons.refresh} />}>
                  Retry
                </Button>
              }
            >
              Could not search for members.
            </Alert>
          )}
          {results?.items.length === 0 && (
            <Typography role="status" variant="body2" color="text.secondary">
              No members match your search.
            </Typography>
          )}
          {!!results?.items.length && (
            <List dense disablePadding aria-label="Matching people">
              {results.items.map((member, index) => {
                const key = `${member.memberType}:${member.id}`;
                const grNumber = member.grNumber || member.identifier;
                const detail =
                  member.memberType === 0
                    ? [
                        'Student',
                        grNumber && `GR ${grNumber}`,
                        member.rollNumber && `Roll ${member.rollNumber}`,
                        [member.standardName, member.divisionName].filter(Boolean).join(' / '),
                      ]
                    : ['Employee', member.identifier, member.designation];

                return (
                  <ListItem key={key} disablePadding divider={index < results.items.length - 1}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          size="small"
                          checked={selected.has(key)}
                          onChange={(_, checked) => setSelected((current) => {
                            const next = new Map(current);
                            if (checked) next.set(key, member);
                            else next.delete(key);
                            return next;
                          })}
                        />
                      }
                      label={
                        <Box component="span" sx={{ display: 'block', minWidth: 0, overflowWrap: 'anywhere' }}>
                          <Typography component="span" variant="subtitle2" display="block">
                            {member.displayName}
                          </Typography>
                          <Typography component="span" variant="caption" color="text.secondary">
                            {detail.filter(Boolean).join(' · ')}
                          </Typography>
                        </Box>
                      }
                      sx={{ m: 0, py: 0.5, pr: 1, width: '100%', borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}
                    />
                  </ListItem>
                );
              })}
            </List>
          )}
        </Stack>
      </DialogScrollContent>
      {results && results.totalCount > PAGE_SIZE && (
        <TablePagination
          component="div"
          count={results.totalCount}
          page={page}
          rowsPerPage={PAGE_SIZE}
          rowsPerPageOptions={[]}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          sx={{ flexShrink: 0 }}
        />
      )}
      <DialogActions
        disableSpacing
        sx={{ px: 2, py: 1.5, mt: 'auto', flexWrap: 'wrap', gap: 1 }}
      >
        <Typography role="status" variant="caption" color="text.secondary" sx={{ mr: 'auto' }}>
          {selected.size} selected
        </Typography>
        <Stack direction="row" gap={1.5} flexWrap="wrap" justifyContent="flex-end">
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            onClick={requestClose}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="small"
            variant="contained"
            color="inherit"
            disabled={!hasSelection}
            startIcon={<Iconify icon={GlobalIcons.submit} />}
            onClick={() => onSave([...selected.values()])}
          >
            Save
          </Button>
        </Stack>
      </DialogActions>
      {confirmDiscard && renderUnsavedConfirmation(() => setConfirmDiscard(false), onClose, {
        description: 'The selected members will be cleared if you discard these changes.',
      })}
    </CustomDialog>
  );
}
