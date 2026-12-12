import type { ReactNode } from 'react';
import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';
import type {
  AdmissionForm,
  AdmissionFormField,
  CreateUpdateAdmissionForm,
  AdmissionFormConnectedSource,
  AdmissionFormInheritancePreview,
} from 'src/redux/student/admissions/admission-forms-api';

import { useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  memo,
  useRef,
  useMemo,
  useState,
  useEffect,
  useContext,
  useCallback,
  createContext,
  useLayoutEffect,
} from 'react';
import {
  useGetAdmissionFormQuery,
  useLazyGetAdmissionFormsQuery,
  useGetAdmissionFormInheritanceSourcesQuery,
  usePreviewAdmissionFormInheritanceMutation,
} from 'src/redux/student/admissions/admission-forms-api';

import { getAdmissionFormAccess } from '../../form-access';
import { changeNewFormInheritance } from '../inquiry-default-fields';
import { getRegistrationStudentNameIssue } from '../../admission-inquiry-field-bindings';
import {
  getInheritedFields,
  approveInquirySource,
  getInheritancePreviewValues,
} from '../form-inheritance-model';

type ContextValue = {
  formik: FormikProps<CreateUpdateAdmissionForm>;
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  editingId?: string;
  sourceId: string | null;
  selectSource: (id: string | null) => void;
  source?: AdmissionForm;
  preview?: AdmissionFormInheritancePreview;
  previewBaseSectionIds?: readonly string[];
  loading: boolean;
  failed: boolean;
  blockReason?: string;
  sourceLoading: boolean;
  sourceFailed: boolean;
  initializingSources: boolean;
  canViewSources: boolean;
  connectionsLoading: boolean;
  connectionsFailed: boolean;
  hasMoreConnections: boolean;
  loadMoreConnections: () => void;
  connected: {
    inquiryFormDefinitionId: string;
    name: string;
    version: number;
    connections: { offeringId: string; offeringName: string }[];
    isApproved: boolean;
  }[];
  fetchSources: (
    search: string,
    page: number
  ) => Promise<{ data: { id: string; name: string; version: number }[]; hasMore: boolean }>;
  approve: () => void;
  approved: boolean;
  refresh: () => void;
  selectedField: AdmissionFormField | null;
  selectField: (field: AdmissionFormField | null) => void;
};

const InheritanceContext = createContext<ContextValue | null>(null);
export const useFormInheritance = () => useContext(InheritanceContext);

type Props = {
  formik: FormikProps<CreateUpdateAdmissionForm>;
  editingId?: string;
  active: boolean;
  children: ReactNode;
  onReadinessChange?: (ready: boolean, reason?: string) => void;
};

export function FormInheritanceProvider({
  formik,
  editingId,
  active,
  children,
  onReadinessChange,
}: Props) {
  const enabled = formik.values.purpose === 1 && Boolean(formik.values.inheritance?.enabled);
  const [activeValue, setActiveValue] = useState<ContextValue | null>(null);
  useEffect(() => {
    if (!enabled || !active) setActiveValue(null);
    if (!enabled) onReadinessChange?.(true);
  }, [enabled, active, onReadinessChange]);
  const value = useMemo<ContextValue>(
    () => ({
      formik,
      editingId,
      enabled,
      setEnabled: (next) =>
        formik.setValues(changeNewFormInheritance(formik.values, next, Boolean(editingId))),
      sourceId: null,
      selectSource: () => undefined,
      loading: false,
      failed: false,
      blockReason: enabled && active ? 'Checking the saved Inquiry questions…' : undefined,
      sourceLoading: false,
      sourceFailed: false,
      initializingSources: enabled && active,
      canViewSources: false,
      connectionsLoading: false,
      connectionsFailed: false,
      hasMoreConnections: false,
      loadMoreConnections: () => undefined,
      connected: [],
      fetchSources: async () => ({ data: [], hasMore: false }),
      approve: () => undefined,
      approved: false,
      refresh: () => undefined,
      selectedField: null,
      selectField: () => undefined,
    }),
    [formik, editingId, enabled, active]
  );
  return (
    <InheritanceContext.Provider value={enabled && active ? (activeValue ?? value) : value}>
      {/* Keep the builder mounted while optional inheritance reads start or stop. */}
      {enabled && active && (
        <EnabledInheritanceController
          formik={formik}
          editingId={editingId}
          onReadinessChange={onReadinessChange}
          onChange={setActiveValue}
        />
      )}
      {children}
    </InheritanceContext.Provider>
  );
}

const EnabledInheritanceController = memo(
  ({
    formik,
    editingId,
    onReadinessChange,
    onChange,
  }: Omit<Props, 'active' | 'children'> & { onChange: (value: ContextValue) => void }) => {
    const [sourceId, selectSource] = useState<string | null>(
      formik.values.inheritance?.sources[0]?.inquiryFormDefinitionId ?? null
    );
    const [preview, setPreview] = useState<AdmissionFormInheritancePreview>();
    const [previewBaseSectionIds, setPreviewBaseSectionIds] = useState<readonly string[]>();
    const [previewKey, setPreviewKey] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const [revision, setRevision] = useState(0);
    const [selectedIdentity, setSelectedIdentity] = useState<string | null>(null);
    const [connectionsPage, setConnectionsPage] = useState(0);
    const [connectionResult, setConnectionResult] = useState<{
      totalCount: number;
      items: AdmissionFormConnectedSource[];
    }>({ totalCount: 0, items: [] });
    const loadingConnections = useRef(false);
    const [loadForms] = useLazyGetAdmissionFormsQuery();
    const [loadPreview] = usePreviewAdmissionFormInheritanceMutation();
    const { permissions } = useSelector((state: RootState) => state.auth);
    const canViewSources = getAdmissionFormAccess(permissions).canView;
    const connected = useGetAdmissionFormInheritanceSourcesQuery(
      { id: editingId ?? '', skipCount: connectionsPage * 25, maxResultCount: 25 },
      {
        skip: !editingId || !canViewSources,
      }
    );
    const source = useGetAdmissionFormQuery(sourceId ?? '', { skip: !sourceId || !canViewSources });
    const connectedBatchKey = JSON.stringify(connected.currentData ?? null);
    useEffect(() => {
      if (!canViewSources || !connectedBatchKey || connectedBatchKey === 'null') return;
      const batch = JSON.parse(connectedBatchKey) as {
        totalCount: number;
        items: AdmissionFormConnectedSource[];
      };
      setConnectionResult((previous) => ({
        totalCount: batch.totalCount,
        items:
          connectionsPage === 0
            ? batch.items
            : [
                ...new Map(
                  [...previous.items, ...batch.items].map((item) => [
                    item.inquiryFormDefinitionId,
                    item,
                  ])
                ).values(),
              ],
      }));
      loadingConnections.current = false;
    }, [connectedBatchKey, connectionsPage, canViewSources]);
    useEffect(() => {
      if (connected.isError) loadingConnections.current = false;
    }, [connected.isError]);
    const connectedItems = connectionResult.items;
    const hasMoreConnections =
      canViewSources && connectedItems.length < connectionResult.totalCount;
    const refetchConnected = connected.refetch;
    const refetchSource = source.refetch;
    const sequence = useRef(0);
    const compatibilityWarning = useRef<{ key: string; id: string | number } | null>(null);
    const dismissCompatibilityWarning = useCallback(() => {
      if (!compatibilityWarning.current) return;
      shikshaMitraToast.dismiss(compatibilityWarning.current.id);
      compatibilityWarning.current = null;
    }, []);
    useEffect(() => dismissCompatibilityWarning, [dismissCompatibilityWarning, sourceId, revision]);
    const valuesKey = JSON.stringify(formik.values);
    const approved = Boolean(
      formik.values.inheritance?.sources.some((item) => item.inquiryFormDefinitionId === sourceId)
    );
    const currentPreview = preview?.inquiryFormDefinitionId === sourceId ? preview : undefined;
    const checking = Boolean(sourceId && !failed && (loading || previewKey !== valuesKey || !currentPreview));
    let blockReason: string | undefined;
    if (!sourceId) blockReason = 'Choose and approve an Inquiry form to reuse its questions.';
    else if (failed) blockReason = 'Inquiry questions could not be checked. Retry the compatibility check.';
    else if (checking) blockReason = 'Checking the Inquiry questions. Continue when the check finishes.';
    else if (!currentPreview?.isValid) blockReason = 'Resolve the Inquiry compatibility issues before continuing.';
    else if (!approved) blockReason = 'Review and approve the inquiry questions to continue.';
    else blockReason = getRegistrationStudentNameIssue(
      getInheritancePreviewValues(formik.values, currentPreview.definition)
    );
    useEffect(() => {
      if (blockReason) onReadinessChange?.(false, blockReason);
      else onReadinessChange?.(true);
    }, [onReadinessChange, blockReason]);
    useEffect(() => {
      const ticket = sequence.current + 1;
      sequence.current = ticket;
      setFailed(false);
      if (!sourceId) {
        setLoading(false);
        return undefined;
      }
      setLoading(true);
      let request: ReturnType<typeof loadPreview> | undefined;
      const timer = setTimeout(() => {
        const draft = approveInquirySource(
          JSON.parse(valuesKey) as CreateUpdateAdmissionForm,
          sourceId
        );
        request = loadPreview({
          inquiryFormDefinitionId: sourceId,
          registrationFormDefinitionId: editingId,
          draft,
        });
        request.unwrap()
          .then((result) => {
            if (ticket === sequence.current) {
              setPreview(result);
              setPreviewKey(valuesKey);
              setPreviewBaseSectionIds(draft.sections.map((section) => section.id));
              const messages = [
                ...new Set(result.issues.map(({ message }) => message).filter(Boolean)),
              ];
              const key =
                !result.isValid || messages.length
                  ? JSON.stringify([result.isValid, messages])
                  : null;
              if (key !== (compatibilityWarning.current?.key ?? null)) {
                dismissCompatibilityWarning();
                if (key) {
                  const id = shikshaMitraToast.warning({
                    message: (
                      <>
                        <strong>
                          {result.isValid
                            ? 'Review the Inquiry compatibility notes.'
                            : 'Review these issues before allowing the questions.'}
                        </strong>
                        {messages.map((message) => (
                          <div key={message}>{message}</div>
                        ))}
                      </>
                    ),
                  });
                  compatibilityWarning.current = { key, id };
                }
              }
            }
          })
          .catch((error) => {
            if (ticket !== sequence.current) return;
            dismissCompatibilityWarning();
            setFailed(true);
            shikshaMitraToast.error({
              message:
                parseApiProblemDetail(error).detail ||
                'Could not check Inquiry field compatibility.',
            });
          })
          .finally(() => {
            if (ticket === sequence.current) setLoading(false);
          });
      }, 400);
      return () => {
        clearTimeout(timer);
        if (sequence.current === ticket) sequence.current += 1;
        request?.abort?.();
      };
    }, [dismissCompatibilityWarning, editingId, loadPreview, sourceId, valuesKey, revision]);
    const fetchSources = useCallback(
      async (search: string, page: number) => {
        if (!canViewSources) return { data: [], hasMore: false };
        const skipCount = (page - 1) * 25;
        const result = await loadForms({
          purpose: 0,
          status: 1,
          search: search || undefined,
          skipCount,
          maxResultCount: 25,
        }).unwrap();
        return { data: result.items, hasMore: skipCount + result.items.length < result.totalCount };
      },
      [loadForms, canViewSources]
    );
    const inherited = getInheritedFields(
      getInheritancePreviewValues(
        formik.values,
        preview?.definition,
        preview?.inquiryContextSections
      )
    );
    const selectedField =
      inherited.find((field) => field.inheritedFrom?.fieldIdentity === selectedIdentity) ?? null;
    const value = useMemo<ContextValue>(
      () => ({
        formik,
        editingId,
        enabled: true,
        setEnabled: (enabled) =>
          formik.setValues(changeNewFormInheritance(formik.values, enabled, Boolean(editingId))),
        sourceId,
        selectSource: (id) => {
          selectSource(id);
          setSelectedIdentity(null);
        },
        source: canViewSources ? source.currentData : undefined,
        preview: currentPreview,
        previewBaseSectionIds:
          currentPreview ? previewBaseSectionIds : undefined,
        loading: checking,
        failed,
        blockReason,
        sourceLoading: canViewSources && source.isLoading,
        sourceFailed: canViewSources && source.isError,
        initializingSources: false,
        canViewSources,
        connectionsLoading: Boolean(canViewSources && connected.isFetching),
        connectionsFailed: Boolean(canViewSources && connected.isError),
        hasMoreConnections,
        loadMoreConnections: () => {
          if (!hasMoreConnections || loadingConnections.current || connected.isFetching) return;
          loadingConnections.current = true;
          if (connected.isError) refetchConnected();
          else setConnectionsPage((page) => page + 1);
        },
        connected: canViewSources ? (connectedItems ?? []) : [],
        fetchSources,
        approved,
        approve: () => {
          if (
            sourceId &&
            preview?.isValid &&
            !failed &&
            !loading &&
            previewKey === valuesKey &&
            preview.inquiryFormDefinitionId === sourceId
          )
            formik.setFieldValue(
              'inheritance',
              approveInquirySource(formik.values, sourceId).inheritance
            );
        },
        refresh: () => {
          setRevision((counter) => counter + 1);
          if (sourceId && canViewSources) refetchSource();
          if (editingId && canViewSources) {
            if (connectionsPage === 0) refetchConnected();
            else setConnectionsPage(0);
          }
        },
        selectedField,
        selectField: (field) => setSelectedIdentity(field?.inheritedFrom?.fieldIdentity ?? null),
      }),
      [
        formik,
        editingId,
        sourceId,
        source.currentData,
        source.isLoading,
        source.isError,
        preview,
        currentPreview,
        previewBaseSectionIds,
        loading,
        checking,
        failed,
        blockReason,
        previewKey,
        valuesKey,
        canViewSources,
        connectedItems,
        connected.isFetching,
        connected.isError,
        hasMoreConnections,
        connectionsPage,
        refetchConnected,
        refetchSource,
        fetchSources,
        approved,
        selectedField,
      ]
    );
    useLayoutEffect(() => onChange(value), [onChange, value]);
    return null;
  }
);
EnabledInheritanceController.displayName = 'EnabledInheritanceController';
