import type { CertificateType } from 'src/redux/student/records/student-record-documents-api';
import type {
  CertificateDesign,
  CertificateDesignDetail,
  CertificateDesignElement,
} from 'src/redux/student/records/student-certificate-design-api';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useRouter } from 'next/navigation';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { useRef, useState, useEffect, useCallback } from 'react';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useStudioHistory } from 'src/components/identity-card-designer/studio/use-studio-history';
import {
  Box,
  Tab,
  Stack,
  Alert,
  Paper,
  Button,
  Divider,
  Skeleton,
  IconButton,
  Typography,
  DialogActions,
} from '@mui/material';
import {
  useGetCertificateDesignStarterQuery,
  useGetCertificateDesignVersionQuery,
  useSaveCertificateDesignDraftMutation,
  useChangeCertificateDesignStateMutation,
  useGetCertificateDesignPlaceholdersQuery,
} from 'src/redux/student/records/student-certificate-design-api';

import DesignCanvas from './design-canvas';
import DesignControls from './design-controls';
import DesignPreviewDialog from './design-preview-dialog';
import { certificateChoices } from '../components/certificate-flow';
import { isVisibleBlock, resetPageLayout, validCertificateBounds } from './design-model';

import type { EditorPanel, DesignFormValues } from './design-controls';

const panels: { key: EditorPanel; label: string; icon: string }[] = [
  { key: 'content', label: 'Content', icon: GlobalIcons.documentIcon },
  { key: 'branding', label: 'Branding', icon: GlobalIcons.admissionDetails },
  { key: 'layout', label: 'Layout', icon: GlobalIcons.fullPreview },
];
const formSchema = Yup.object({
  name: Yup.string()
    .trim()
    .required('Enter a template name.')
    .max(100, 'Use 100 characters or fewer.'),
});
const emptyForm: DesignFormValues = {
  name: '',
  design: { orientation: 'portrait', brandingMode: 'none', elements: [] },
};
const editorTitles = {
  new: 'New Certificate Template',
  edit: 'Edit Certificate Template',
  view: 'View Certificate Template',
};

type Props = {
  certificateType: CertificateType;
  initial?: DesignFormValues;
  saved?: CertificateDesignDetail;
  mode: keyof typeof editorTitles;
  loading: boolean;
  onRetry?: () => void;
  canManage: boolean;
  onClose: () => void;
};

export default function DesignEditor({
  certificateType,
  initial,
  saved,
  mode,
  loading,
  onRetry,
  canManage,
  onClose,
}: Props) {
  const router = useRouter();
  const type = certificateChoices.find((choice) => choice.type === certificateType);
  const [record, setRecord] = useState(saved);
  const [panel, setPanel] = useState<EditorPanel>('content');
  const [selectedId, setSelectedId] = useState('');
  const [pendingPublish, setPendingPublish] = useState(false);
  const [pendingReset, setPendingReset] = useState(false);
  const [sample, setSample] = useState<CertificateDesign | null>(null);
  const [revisionId, setRevisionId] = useState('');
  const [zoom, setZoom] = useState(100);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const [saveDraft] = useSaveCertificateDesignDraftMutation();
  const [changeState] = useChangeCertificateDesignStateMutation();
  const editable = canManage && !record?.isArchived;
  const starter = useGetCertificateDesignStarterQuery(certificateType, {
    skip: !editable || !pendingReset,
  });
  const placeholders = useGetCertificateDesignPlaceholdersQuery(certificateType, {
    skip: !initial || !editable,
  });
  const version = useGetCertificateDesignVersionQuery(
    { id: record?.id ?? '', revisionId },
    { skip: !record || !revisionId }
  );
  const submit = async (publish: boolean, values: DesignFormValues) => {
    if (!editable || lock.current) return;
    if (!validCertificateBounds(values.design)) {
      setError('Keep every block inside the A4 page and set font sizes from 8 to 40 pt.');
      setPanel('layout');
      return;
    }
    setError('');
    setSaving(true);
    lock.current = true;
    let current = record;
    try {
      if (!current || form.dirty) {
        current = await saveDraft({
          ...(current ? { id: current.id, concurrencyStamp: current.concurrencyStamp } : {}),
          certificateType,
          name: values.name.trim(),
          design: values.design,
        }).unwrap();
        setRecord(current);
        form.resetForm({
          values: { name: current.name, design: current.draft?.design ?? values.design },
        });
      }
      if (publish) {
        await changeState({
          id: current.id,
          concurrencyStamp: current.concurrencyStamp,
          action: 'publish',
        }).unwrap();
      }
      shikshaMitraToast.success({
        message: publish ? 'Certificate template published.' : 'Certificate draft saved.',
      });
      onClose();
    } catch (failure) {
      const { errorCode } = parseApiProblemDetail(failure);
      if (errorCode === 'Students:Records:CertificateTemplateNameExists') {
        form.setFieldTouched('name', true, false);
        form.setFieldError('name', 'This name is already in use for this certificate type.');
        setPanel('content');
      } else {
        setError(
          publish
            ? 'The template could not be published. Check the design and try again.'
            : 'The draft could not be saved. Check the design and try again.'
        );
      }
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };
  const form = useFormik<DesignFormValues>({
    initialValues: initial ?? emptyForm,
    validationSchema: formSchema,
    onSubmit: (values) => submit(false, values),
  });
  const ready = form.initialValues !== emptyForm;
  const { resetForm } = form;
  useEffect(() => {
    if (!ready && initial) {
      resetForm({ values: initial });
      setRecord(saved);
    }
  }, [initial, ready, resetForm, saved]);
  const guard = useUnsavedNavigation(form.dirty, {
    blockNavigation: saving || form.isSubmitting,
    guardContextChanges: true,
    push: router.push,
  });
  const disabled = saving || form.isSubmitting || !editable;
  const selected = form.values.design.elements.find(
    (block) => block.id === selectedId && isVisibleBlock(block, form.values.design.brandingMode)
  );

  const { design } = form.values;
  const { setFieldValue, setFieldTouched, validateForm, submitForm } = form;
  const { commit, undo, redo, canUndo, canRedo } = useStudioHistory({
    layout: design,
    disabled,
    onLayoutChange: (next) => setFieldValue('design', next),
  });
  const updateBlock = useCallback(
    (block: CertificateDesignElement) => {
      if (disabled) return;
      commit({
        ...design,
        elements: design.elements.map((item) => (item.id === block.id ? block : item)),
      });
    },
    [commit, design, disabled]
  );

  const validateName = useCallback(async () => {
    if (disabled) return false;
    const validation = await validateForm();
    if (validation.name) {
      setFieldTouched('name', true, false);
      setPanel('content');
      return false;
    }
    return true;
  }, [disabled, setFieldTouched, validateForm]);

  const startPublish = useCallback(async () => {
    if (!(await validateName())) return;
    setPendingPublish(true);
  }, [validateName]);

  return (
    <>
      <CustomDialog
        open
        fullScreen
        hasForm={false}
        title={editorTitles[mode]}
        titleStatus={
          record && (
            <Label
              color={
                record.isArchived
                  ? 'default'
                  : record.draft && (editable || !record.published)
                    ? 'warning'
                    : 'success'
              }
            >
              {record.isArchived
                ? 'Archived'
                : record.draft && (editable || !record.published)
                  ? `Draft · v${record.draft.version}`
                  : `Published · v${record.published?.version ?? record.publishedVersion}`}
            </Label>
          )
        }
        headerSx={{ px: { xs: 2, sm: 3 }, py: 1.5, boxShadow: 'none' }}
        titleInfo="Arrange the blocks on a single A4 page and review the sample PDF before publishing."
        handleClose={() => guard.requestNavigation(onClose)}
        disableClose={saving || form.isSubmitting}
        guardUnsavedChanges={false}
        paperProps={{ sx: { borderRadius: 0, backgroundImage: 'none' } }}
      >
        {ready ? (
          <Scrollbar
            sx={{
              flex: 1,
              minHeight: 0,
              bgcolor: 'background.neutral',
              '& > .simplebar-wrapper > .simplebar-mask > .simplebar-offset > .simplebar-content-wrapper > .simplebar-content':
                { height: { md: 1 } },
            }}
          >
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'minmax(0, 1fr)',
                  md: 'minmax(0, 2fr) minmax(0, 3fr)',
                },
                gap: 1,
                p: { xs: 1, sm: 1.5 },
                height: { md: 1 },
              }}
            >
              <Stack spacing={1} sx={{ minWidth: 0, minHeight: 0 }}>
                <Paper variant="outlined" sx={{ flexShrink: 0, overflow: 'hidden' }}>
                  <CustomTabs
                    value={panel}
                    onChange={(_, next) => setPanel(next)}
                    aria-label="Certificate template sections"
                    variant="scrollable"
                    scrollButtons="auto"
                    allowScrollButtonsMobile
                    guardUnsavedChanges={false}
                    slotProps={{ flexContainer: { gap: 1 } }}
                  >
                    {panels.map((item) => (
                      <Tab
                        key={item.key}
                        value={item.key}
                        label={item.label}
                        icon={<Iconify icon={item.icon} width={20} />}
                        iconPosition="start"
                        id={`certificate-design-tab-${item.key}`}
                        aria-controls="certificate-design-panel"
                      />
                    ))}
                  </CustomTabs>
                </Paper>
                <Scrollbar sx={{ flex: { md: 1 }, minHeight: 0 }}>
                  <Stack
                    role="tabpanel"
                    id="certificate-design-panel"
                    aria-labelledby={`certificate-design-tab-${panel}`}
                    spacing={1}
                  >
                    {error && <Alert severity="error">{error}</Alert>}
                    {editable && placeholders.isError && (
                      <Alert
                        severity="warning"
                        action={
                          <Button
                            size="small"
                            color="inherit"
                            onClick={() => placeholders.refetch()}
                          >
                            Retry
                          </Button>
                        }
                      >
                        Certificate fields could not be loaded.
                      </Alert>
                    )}
                    <DesignControls
                      form={form}
                      panel={panel}
                      selected={selected}
                      onSelect={setSelectedId}
                      onBlockChange={updateBlock}
                      onDesignChange={commit}
                      onResetLayout={editable ? () => setPendingReset(true) : undefined}
                      placeholders={placeholders.currentData ?? []}
                      disabled={disabled}
                    />
                  </Stack>
                </Scrollbar>
              </Stack>
              <FormSectionCard
                title="Certificate Preview"
                icon={GlobalIcons.eye}
                descriptionTooltip="The canvas uses sample data. Open the sample PDF to check the rendered certificate."
                contentSpacing={1}
                sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}
                contentSx={{ flex: 1, minHeight: 0 }}
                action={
                  <Button
                    type="button"
                    size="small"
                    color="inherit"
                    variant="outlined"
                    startIcon={<Iconify icon={GlobalIcons.eye} />}
                    disabled={saving || !validCertificateBounds(design)}
                    onClick={() => setSample(design)}
                  >
                    Preview Sample PDF
                  </Button>
                }
              >
                <Divider />
                <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                  <Typography variant="body2" color="text.secondary" sx={{ mr: 'auto' }}>
                    {`A4 · ${design.orientation === 'portrait' ? 'Portrait' : 'Landscape'}`}
                  </Typography>
                  {!!record?.versions?.length && (
                    <CustomSelect
                      size="small"
                      label="Published versions"
                      value=""
                      disabled={saving}
                      formControlProps={{ sx: { width: 160, maxWidth: 1 } }}
                      options={record.versions.map((item) => ({
                        value: item.id,
                        label: `Version ${item.version}`,
                      }))}
                      onChange={(id) => setRevisionId(String(id))}
                    />
                  )}
                  <Stack direction="row" gap={1} alignItems="center" sx={{ ml: 'auto' }}>
                    {editable && (
                      <>
                        <CustomTooltip title="Undo layout change">
                          <span>
                            <IconButton
                              size="small"
                              aria-label="Undo layout change"
                              disabled={!canUndo}
                              onClick={() => undo()}
                            >
                              <Iconify icon="mdi:undo" />
                            </IconButton>
                          </span>
                        </CustomTooltip>
                        <CustomTooltip title="Redo layout change">
                          <span>
                            <IconButton
                              size="small"
                              aria-label="Redo layout change"
                              disabled={!canRedo}
                              onClick={() => redo()}
                            >
                              <Iconify icon="mdi:redo" />
                            </IconButton>
                          </span>
                        </CustomTooltip>
                      </>
                    )}
                    <CustomSelect
                      size="small"
                      label="Canvas zoom"
                      value={zoom}
                      formControlProps={{ sx: { width: 120, flexShrink: 0 } }}
                      options={[50, 75, 100, 125].map((value) => ({ label: `${value}%`, value }))}
                      onChange={(value) => setZoom(Number(value))}
                    />
                    <Button
                      type="button"
                      size="small"
                      variant="outlined"
                      color="inherit"
                      onClick={() => setZoom(100)}
                    >
                      Fit
                    </Button>
                  </Stack>
                </Stack>
                <Box
                  sx={{
                    flex: { md: 1 },
                    minHeight: 0,
                    minWidth: 0,
                    p: 1,
                    bgcolor: 'background.neutral',
                    borderRadius: 1,
                  }}
                >
                  <Box
                    sx={{
                      height: { md: 1 },
                      containerType: { xs: 'inline-size', md: 'size' },
                    }}
                  >
                    <Scrollbar
                      ariaLabel="Certificate canvas viewport"
                      autoHide={false}
                      sx={{ height: { md: 1 } }}
                    >
                      <Box
                        sx={{
                          display: 'grid',
                          placeItems: 'center',
                          width: 'max-content',
                          minWidth: 1,
                          minHeight: { md: '100cqh' },
                        }}
                      >
                        <DesignCanvas
                          design={design}
                          certificateLabel={type?.label ?? 'Certificate'}
                          zoom={zoom}
                          selectedId={selectedId}
                          onSelect={setSelectedId}
                          onChange={updateBlock}
                          disabled={disabled}
                        />
                      </Box>
                    </Scrollbar>
                  </Box>
                </Box>
              </FormSectionCard>
            </Box>
          </Scrollbar>
        ) : (
          <DialogScrollContent
            scrollBarProps={{ sx: { flex: 1, minHeight: 0, bgcolor: 'background.neutral' } }}
            sx={{ p: { xs: 2, sm: 3 } }}
          >
            {loading ? (
              <Skeleton
                role="status"
                aria-label="Loading certificate template"
                variant="rounded"
                height={220}
              />
            ) : onRetry ? (
              <Alert
                severity="error"
                action={
                  <Button size="small" color="inherit" onClick={onRetry}>
                    Retry
                  </Button>
                }
              >
                The template could not be loaded.
              </Alert>
            ) : (
              <Typography role="status" variant="body2">
                This template has no available design.
              </Typography>
            )}
          </DialogScrollContent>
        )}
        <DialogActions
          role="group"
          aria-label="Certificate template actions"
          sx={{
            rowGap: 1,
            flexWrap: 'wrap',
            borderTop: 1,
            borderColor: 'divider',
            px: { xs: 2, sm: 3 },
            py: 1.5,
          }}
        >
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            disabled={saving || form.isSubmitting}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={() => guard.requestNavigation(onClose)}
          >
            {editable ? 'Cancel' : 'Close'}
          </Button>
          {ready && editable && (
            <>
              <Button
                type="button"
                size="small"
                variant="outlined"
                color="inherit"
                disabled={disabled || (!!record && !form.dirty)}
                startIcon={<Iconify icon={GlobalIcons.submit} />}
                onClick={async () => {
                  if (await validateName()) submitForm();
                }}
              >
                Save Draft
              </Button>
              <Button
                type="button"
                size="small"
                variant="contained"
                color="inherit"
                startIcon={<Iconify icon={GlobalIcons.tick} />}
                loading={saving}
                disabled={disabled || (!!record && !record.draft && !form.dirty)}
                onClick={startPublish}
              >
                Publish
              </Button>
            </>
          )}
        </DialogActions>
      </CustomDialog>
      {guard.confirmation}
      <ConfirmDialog
        open={pendingReset}
        onClose={() => setPendingReset(false)}
        title="Reset Page Layout?"
        content={
          starter.isError
            ? 'The default layout could not be loaded.'
            : 'Restore the built-in page layout and remove added text blocks. Your certificate message, student details and branding choice are kept. You can undo this change.'
        }
        action={
          <Button
            size="small"
            color="inherit"
            variant="contained"
            loading={starter.isFetching}
            disabled={!starter.currentData && !starter.isError}
            onClick={() => {
              if (starter.isError) {
                starter.refetch();
                return;
              }
              if (!starter.currentData) return;
              commit(resetPageLayout(design, starter.currentData));
              setSelectedId('');
              setPendingReset(false);
            }}
          >
            {starter.isError ? 'Retry' : 'Reset Layout'}
          </Button>
        }
      />
      <ConfirmDialog
        open={pendingPublish}
        onClose={() => setPendingPublish(false)}
        title="Publish Certificate Template"
        icon="success"
        content="Publish this version so staff can select it when issuing certificates?"
        action={
          <Button
            size="small"
            variant="contained"
            color="inherit"
            onClick={() => {
              setPendingPublish(false);
              submit(true, form.values);
            }}
          >
            Publish
          </Button>
        }
      />
      {sample && (
        <DesignPreviewDialog
          title="Certificate Sample PDF"
          certificateType={certificateType}
          design={sample}
          asDrawer
          onClose={() => setSample(null)}
        />
      )}
      {revisionId && (
        <DesignPreviewDialog
          title={`Published Certificate${version.currentData ? ` · Version ${version.currentData.version}` : ''}`}
          certificateType={certificateType}
          design={version.currentData?.design}
          loadingVersion={version.isFetching}
          versionError={version.isError}
          retryVersion={version.refetch}
          onClose={() => setRevisionId('')}
        />
      )}
    </>
  );
}
