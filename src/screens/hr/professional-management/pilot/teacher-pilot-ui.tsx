'use client';

import type { ReactNode } from 'react';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';
import type { PilotPage, PilotContext } from 'src/redux/hr/teacher-performance-pilot-api';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { hrPaths } from 'src/constants/hr-menus';
import { useRef, Fragment, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import CustomDialog from 'src/components/customDialog';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useGetTeacherPilotContextQuery } from 'src/redux/hr/teacher-performance-pilot-api';
import {
  Box, Alert, Stack, Button, MenuItem, Skeleton, TextField, Typography, DialogActions, DialogContent,
} from '@mui/material';

import { useStaffSessionOwner } from '../../staff-self-service/use-staff-session-owner';

export const freshPilotQuery = { refetchOnMountOrArgChange: true, refetchOnFocus: true };
export const firstPilotPage = { skipCount: 0, maxResultCount: 10 };

export function PilotPageFrame({ title, description, pending, children }: {
  title: string;
  description: string;
  pending?: ReactNode;
  children: (context: PilotContext, owner: string) => ReactNode;
}) {
  const owner = useStaffSessionOwner();
  const query = useGetTeacherPilotContextQuery(owner ?? skipToken, freshPilotQuery);
  return (
    <Stack spacing={2.5} sx={{ px: { xs: 1, sm: 0 } }}>
      <CustomBreadcrumbs
        heading={title}
        description={description}
        links={[{ name: 'Performance Management', href: hrPaths.professionalManagement.root }, { name: title }]}
      />
      {query.isError ? (
        <PilotQueryError error={query.error} retry={query.refetch} />
      ) : owner && query.currentData ? (
        <Fragment key={owner}>
          {query.currentData.paused && <Alert severity="warning">Development updates are paused. You can view records you have access to.</Alert>}
          {children(query.currentData, owner)}
        </Fragment>
      ) : pending ?? (
        <Stack spacing={1} role="status" aria-busy="true" aria-label="Loading Performance Management">
          <Typography variant="body2" color="text.secondary">{description}</Typography>
          <Skeleton width="40%" height={36} />
          {[1, 2, 3].map((row) => <Skeleton key={row} variant="rounded" height={40} />)}
        </Stack>
      )}
    </Stack>
  );
}

function statusCode(error: unknown) {
  return error && typeof error === 'object' && 'status' in error ? error.status : undefined;
}

export function pilotErrorMessage(error: unknown) {
  if (statusCode(error) === 403 || statusCode(error) === 404) return 'This item is unavailable or your assigned access has changed.';
  if (statusCode(error) === 409) return 'The record changed or the action is unavailable. Refresh the workspace before trying again.';
  if (statusCode(error) === 400) return 'Check the entered values and the school reporting dates, then try again.';
  return 'The request could not be confirmed. Check your connection and try again.';
}

export function PilotQueryError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Alert severity="error" action={<Button color="inherit" onClick={retry}>Retry</Button>}>
      {pilotErrorMessage(error)}
    </Alert>
  );
}

export type PilotTableData<T extends IData> = {
  rows: T[];
  total: number;
  page: PilotPage;
  setPage?: (next: PilotPage) => void;
  loading: boolean;
  onRow?: (row: T) => void;
};

export function PilotTable<T extends IData>({ id, title, columns, rows, total, page, setPage, loading, empty, onRow }: PilotTableData<T> & {
  id: string;
  title: string;
  columns: IColumn[];
  empty: string;
}) {
  return (
    <CustomizableTable
      tableId={id}
      tableTitle={title}
      columns={columns}
      data={rows}
      variant="embedded"
      isLoading={loading}
      noDataText={empty}
      isPagination
      serverSidePagination
      page={page.skipCount / page.maxResultCount}
      rowsPerPage={page.maxResultCount}
      rowsPerPageOptions={[10, 25, 50]}
      totalCount={total}
      paginationDisabled={!setPage || loading}
      onServerPagination={(number, size) => setPage?.({ skipCount: (number - 1) * size, maxResultCount: size })}
      isSearch={false}
      isFilter={false}
      showExport={false}
      getRowAction={onRow ? (row) => ({ label: 'Open record', onClick: () => onRow(row as T) }) : undefined}
    />
  );
}

export interface PilotField {
  name: string;
  label: string;
  type?: 'date' | 'number' | 'text';
  multiline?: boolean;
  required?: boolean;
  maxLength?: number;
  options?: { value: string; label: string }[];
  visible?: (values: Record<string, string>) => boolean;
}

interface FormOptions {
  title: string;
  fields: PilotField[];
  initial: Record<string, string>;
  submitLabel?: string;
  children?: ReactNode;
  submit: (values: Record<string, string>, requestId: string) => Promise<unknown>;
  close: () => void;
}

export function PilotFormDialog({ title, fields, initial, submitLabel = 'Save', submit, close, children }: FormOptions) {
  const [failure, setFailure] = useState<unknown>();
  const [confirmClose, setConfirmClose] = useState(false);
  const submissionPending = useRef(false);
  const attempt = useRef<{ snapshot: string; requestId: string } | undefined>(undefined);
  const [submitSnapshot] = useState(() => submit);
  const form = useFormik({
    initialValues: initial,
    validate(values) {
      const schema = Yup.object(Object.fromEntries(fields.filter((field) => !field.visible || field.visible(values))
        .map((field) => {
          let rule = Yup.string().trim().max(field.maxLength ?? 2000);
          if (field.required) rule = rule.required(`${field.label} is required.`);
          if (field.type === 'number') rule = rule.matches(/^\d*$/, 'Enter a whole number.');
          return [field.name, rule];
        })));
      try {
        schema.validateSync(values, { abortEarly: false });
        return {};
      } catch (error) {
        if (!(error instanceof Yup.ValidationError)) throw error;
        return Object.fromEntries(error.inner.filter((item) => item.path).map((item) => [item.path!, item.message]));
      }
    },
    async onSubmit(values) {
      const snapshot = JSON.stringify(values);
      const requestId = attempt.current?.snapshot === snapshot ? attempt.current.requestId : crypto.randomUUID();
      attempt.current = { snapshot, requestId };
      setFailure(undefined);
      try {
        await submitSnapshot(values, requestId);
        // RTK Query refreshes active lists. A failed read must never repeat a confirmed write.
        close();
      } catch (error) {
        setFailure(error);
      }
    },
  });
  const requestClose = () => {
    if (submissionPending.current || form.isSubmitting) return;
    if (form.dirty) setConfirmClose(true);
    else close();
  };
  const denied = statusCode(failure) === 403 || statusCode(failure) === 404;

  return (
    <>
      <CustomDialog
        open fullWidth maxWidth="sm" title={title} handleClose={requestClose}
        closeOnBackdropClick disableClose={form.isSubmitting}
        paperProps={{ 'aria-label': title }}
        guardUnsavedChanges={false}
        formProps={{
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            if (submissionPending.current || denied) return;
            submissionPending.current = true;
            form.submitForm().catch(setFailure).finally(() => {
              submissionPending.current = false;
            });
          },
        }}
      >
        <DialogContent>
          {denied ? <Alert severity="error">{pilotErrorMessage(failure)}</Alert> : (
            <Stack spacing={2} sx={{ pt: 1 }}>
              {children}
              {failure !== undefined && <Alert severity="error">{pilotErrorMessage(failure)}</Alert>}
              {fields.filter((field) => !field.visible || field.visible(form.values)).map((field) => (
                <TextField
                  key={field.name} name={field.name} label={field.label}
                  value={form.values[field.name] ?? ''} onChange={form.handleChange} onBlur={form.handleBlur}
                  required={field.required} type={field.type} select={Boolean(field.options)}
                  multiline={field.multiline} minRows={field.multiline ? 2 : undefined}
                  disabled={form.isSubmitting}
                  error={Boolean(form.touched[field.name] && form.errors[field.name])}
                  helperText={form.touched[field.name] && form.errors[field.name]}
                  slotProps={{ inputLabel: { shrink: field.type === 'date' ? true : undefined }, htmlInput: { maxLength: field.maxLength } }}
                >
                  {field.options?.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
                </TextField>
              ))}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={denied ? close : requestClose} disabled={form.isSubmitting}>{denied ? 'Close' : 'Cancel'}</Button>
          {!denied && <Button type="submit" variant="contained" loading={form.isSubmitting}>{submitLabel}</Button>}
        </DialogActions>
      </CustomDialog>
      <ConfirmDialog
        open={confirmClose} onClose={() => setConfirmClose(false)}
        title="Discard changes?" content="Your edits to this record will be lost." cancelText="Keep editing"
        action={<Button variant="contained" color="error" onClick={close}>Discard changes</Button>}
      />
    </>
  );
}

export function PilotFacts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(140px, 1fr) 3fr' }, gap: 1 }}>
      {items.filter(({ value }) => value !== null && value !== undefined && value !== '').map(({ label, value }) => (
        <Box key={label} sx={{ display: 'contents' }}>
          <Box component="dt" sx={{ m: 0, color: 'text.secondary', fontWeight: 600 }}>{label}</Box>
          <Box component="dd" sx={{ m: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{value}</Box>
        </Box>
      ))}
    </Box>
  );
}
