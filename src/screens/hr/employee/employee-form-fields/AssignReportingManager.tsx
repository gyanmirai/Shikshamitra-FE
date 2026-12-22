import type { LabelColor } from 'src/components/label';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useRef, useState, useEffect } from 'react';
import { alpha, useTheme } from '@mui/material/styles';
import { motion, AnimatePresence } from 'framer-motion';
import CustomTooltip from 'src/components/custom-tooltip';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';
import { EmployeeStatusType, EmployeeStatusTypeColor } from 'src/enums/employee-status-type';
import {
  useLazyGetEmployeeByIdQuery,
  useGetReportingManagerOptionsQuery,
} from 'src/redux/hr/employeeApi';
import {
  Box,
  Grid,
  Paper,
  Avatar,
  Skeleton,
  TextField,
  Typography,
  Autocomplete,
  CircularProgress,
} from '@mui/material';

import { CardActions } from './InformationFields';

import type { FieldsType } from './types';


const getInitials = (name?: string) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};


const RightEmptyState = () => (
  <motion.div
    key="empty"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.2 }}
    style={{ height: '100%' }}
  >
    <Box
      sx={{
        height: '100%',
        minHeight: 200,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1,
        px: 3,
        textAlign: 'center',
      }}
    >
      <Box sx={{ mb: 0.5, color: '#00897B' }}>
        <Iconify icon="solar:user-id-bold" width={48} />
      </Box>

      <Typography variant="subtitle2" fontWeight={700} color="text.primary">
        No manager selected yet
      </Typography>

      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 280, lineHeight: 1.6 }}>
        Pick a reporting manager from the dropdown on the left to see their full profile,{' '}
        <Box component="span" sx={{ color: '#1565C0', cursor: 'pointer' }}>
          contact details
        </Box>
        , and{' '}
        <Box component="span" sx={{ color: '#1565C0', cursor: 'pointer' }}>
          team here
        </Box>
        .
      </Typography>
    </Box>
  </motion.div>
);


const RightLoadingState = () => (
  <motion.div
    key="loading"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.15 }}
  >
    <Box display="flex" alignItems="center" gap={1} mb={2.5}>
      <Skeleton variant="circular" width={52} height={52} />
      <Box flex={1}>
        <Skeleton width="60%" height={20} sx={{ mb: 0.5 }} />
        <Skeleton width="40%" height={16} />
      </Box>
      <Skeleton width={60} height={24} sx={{ borderRadius: 1 }} />
    </Box>
    {[1, 2, 3, 4].map((i) => (
      <Box key={i} display="flex" alignItems="center" gap={1} mb={1.5}>
        <Skeleton variant="rounded" width={30} height={30} />
        <Box flex={1}>
          <Skeleton width="30%" height={14} sx={{ mb: 0.25 }} />
          <Skeleton width="60%" height={16} />
        </Box>
      </Box>
    ))}
  </motion.div>
);


const getStatusColor = (status?: number): LabelColor => {
  if (status === undefined || status === null) return 'default';
  return (EmployeeStatusTypeColor[status as EmployeeStatusType] ?? 'default') as LabelColor;
};

const getStatusLabel = (status?: number): string => {
  if (status === undefined || status === null) return 'Unknown';
  return EmployeeStatusType[status as EmployeeStatusType] ?? 'Unknown';
};


const RightManagerProfile = ({ employee }: { employee: any }) => {
  const theme = useTheme();

  const detailRows = [
    {
      icon: 'solar:letter-bold',
      label: 'Email',
      value: employee?.email,
    },
    {
      icon: 'solar:phone-bold',
      label: 'Contact',
      value: employee?.mobileNo,
    },
    {
      icon: 'solar:buildings-2-bold',
      label: 'Department',
      value: employee?.department,
    },
    {
      icon: 'solar:user-id-bold',
      label: 'Staff ID',
      value: employee?.employeeIdentifier,
    },
  ];

  return (
    <motion.div
      key={employee?.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.25 }}
    >
      <Box display="flex" alignItems="center" gap={1} mb={2.5}>
        <Avatar
          sx={{
            width: 52,
            height: 52,
            fontSize: 18,
            fontWeight: 700,
            bgcolor: '#00897B',
            color: '#fff',
          }}
        >
          {getInitials(employee?.fullName)}
        </Avatar>
        <Box flex={1}>
          <Typography variant="subtitle1" fontWeight={700} color="text.primary">
            {employee?.fullName}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {[employee?.roleName, employee?.employeeIdentifier].filter(Boolean).join(' · ')}
          </Typography>
        </Box>
        <Label color={getStatusColor(employee?.status)} variant="soft">
          {getStatusLabel(employee?.status)}
        </Label>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {detailRows.map((row) =>
          row.value ? (
            <Box key={row.label} display="flex" alignItems="center" gap={1}>
              <Box
                sx={{
                  width: 30,
                  height: 30,
                  borderRadius: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: alpha(theme.palette.primary.main, 0.08),
                  flexShrink: 0,
                }}
              >
                <Iconify icon={row.icon} width={15} color="primary.main" />
              </Box>
              <Box>
                <Typography
                  variant="caption"
                  color="text.disabled"
                  fontWeight={600}
                  display="block"
                  lineHeight={1}
                >
                  {row.label}
                </Typography>
                <Typography variant="body2" color="text.primary" fontWeight={500}>
                  {row.value}
                </Typography>
              </Box>
            </Box>
          ) : null
        )}
      </Box>
    </motion.div>
  );
};


export const RenderAssignReportingManager = ({ formik, isMainForm }: any) => {
  const theme = useTheme();
  const { setFieldValue } = formik;

  const [employeeParams, setEmployeeParams] = useState({
    page: 1,
    pageSize: 500,
    search: '',
    status: 'Active',
  });

  const [selectedManager, setSelectedManager] = useState<any>(
    formik.values.reportingManager
      ? {
          id: formik.values.reportingManager,
          kind: formik.values.reportingManagerKind ?? 'Employee',
          fullName: formik.values.reportingManagerName,
          status: formik.values.reportingManagerStatus,
          email: formik.values.reportingManagerEmail,
          roleName:
            formik.values.reportingManagerKind === 'TenantAdministrator'
              ? 'Tenant administrator'
              : undefined,
        }
      : null
  );

  const [selectedManagerDetails, setSelectedManagerDetails] = useState<any>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(false);

  // Track the last fetched ID to avoid duplicate calls
  const lastFetchedIdRef = useRef<string | null>(null);

  const [getEmployeeById] = useLazyGetEmployeeByIdQuery();

  const fetchManagerDetails = async (managerId: string, kind = 'Employee') => {
    if (kind === 'TenantAdministrator') {
      lastFetchedIdRef.current = managerId;
      setIsDetailLoading(false);
      setSelectedManagerDetails(null);
      return;
    }
    if (!managerId) return;
    if (lastFetchedIdRef.current === managerId && selectedManagerDetails?.id === managerId) return;

    lastFetchedIdRef.current = managerId;
    setIsDetailLoading(true);
    setDetailError(false);
    try {
      const data = await getEmployeeById(managerId).unwrap();
      if (lastFetchedIdRef.current === managerId) setSelectedManagerDetails(data);
    } catch {
      if (lastFetchedIdRef.current === managerId) {
        setDetailError(true);
        setSelectedManagerDetails(null);
      }
    } finally {
      if (lastFetchedIdRef.current === managerId) setIsDetailLoading(false);
    }
  };

  useEffect(() => {
    if (formik.values.reportingManager) {
      setSelectedManager((prev: any) => {
        if (prev?.id === formik.values.reportingManager) return prev;
        return {
          id: formik.values.reportingManager,
          kind: formik.values.reportingManagerKind ?? 'Employee',
          fullName: formik.values.reportingManagerName,
          status: formik.values.reportingManagerStatus,
          email: formik.values.reportingManagerEmail,
          roleName:
            formik.values.reportingManagerKind === 'TenantAdministrator'
              ? 'Tenant administrator'
              : undefined,
        };
      });
    } else {
      setSelectedManager(null);
      setSelectedManagerDetails(null);
      setIsDetailLoading(false);
      setDetailError(false);
      lastFetchedIdRef.current = null;
    }
  }, [
    formik.values.reportingManager,
    formik.values.reportingManagerName,
    formik.values.reportingManagerStatus,
    formik.values.reportingManagerKind,
    formik.values.reportingManagerEmail,
  ]);

  useEffect(() => {
    const managerId = formik.values.reportingManager;
    if (managerId && lastFetchedIdRef.current !== managerId) {
      fetchManagerDetails(managerId, formik.values.reportingManagerKind);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formik.values.reportingManager, formik.values.reportingManagerKind]);

  const {
    data: employees,
    isLoading,
    isFetching,
    isError,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetReportingManagerOptionsQuery,
    params: employeeParams,
  });

  const isEditable = useBoolean(isMainForm);

  const handleSave = async (): Promise<void | false | undefined> => {
    const validation = await formik.validateForm();
    if (Object.keys(validation).length > 0) {
      focusFirstFormikError(validation);
      formik.setFieldTouched('reportingManager', true, false);
      return false;
    }

    if ((await formik.submitForm()) === false) return false;
    formik.resetForm({ values: formik.values });
    return undefined;
  };

  const handleCancel = () => formik.resetForm();

  const currentEmployeeId = formik.values.employeeId;
  const filteredOptions = (employees?.items || []).filter(
    (emp: any) => emp?.id !== currentEmployeeId
  );

  const previewEmployee = selectedManagerDetails ?? (selectedManager?.id ? selectedManager : null);
  const reportingManagerError =
    (formik.touched.reportingManager || formik.submitCount > 0) && formik.errors.reportingManager
      ? String(formik.errors.reportingManager)
      : '';

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2.5}>
        <Box>
          <Typography variant="h5" color="text.primary" mb={0.5}>
            Assign Reporting Manager
          </Typography>
        </Box>

        {!isMainForm && (
          <CardActions
            isEdit={isEditable}
            onSave={handleSave}
            isLoading={formik.isSubmitting}
            onCancel={handleCancel}
          />
        )}
      </Box>

      <Grid container spacing={2.5} alignItems="stretch">
        <Grid size={{ xs: 12, md: 6 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, height: '100%' }}>
            <Paper
              elevation={0}
              sx={{
                p: 2.5,
                borderRadius: 2,
                border: `1px solid ${alpha(theme.palette.grey[400], 0.3)}`,
              }}
            >
              <Typography variant="subtitle1" color="text.primary">
                Select a manager
              </Typography>
              <Typography variant="body2" color="text.secondary" mb={2}>
                Choose from active managers across your organization.
              </Typography>

              {isLoading ? (
                <Skeleton height={40} width="100%" sx={{ borderRadius: 1 }} />
              ) : (
                <CustomTooltip placement="top" title={selectedManager?.fullName || ''}>
                  <Autocomplete
                    options={filteredOptions}
                    getOptionKey={(option: any) => `${option.kind ?? 'Employee'}:${option.id}`}
                    noOptionsText={
                      isError
                        ? 'Could not load reporting managers'
                        : 'No eligible reporting managers'
                    }
                    getOptionLabel={(option: any) =>
                      option?.kind === 'TenantAdministrator'
                        ? `${option.fullName} (Tenant administrator)`
                        : option?.fullName || ''
                    }
                    isOptionEqualToValue={(option: any, value: any) =>
                      option?.id === value?.id &&
                      (option?.kind ?? 'Employee') === (value?.kind ?? 'Employee')
                    }
                    filterOptions={(x) => x}
                    disabled={formik.isSubmitting || !isEditable.value}
                    loading={isFetching}
                    onInputChange={(_e, newInputValue, reason) => {
                      if (reason === 'input') {
                        setEmployeeParams((prev) => ({ ...prev, search: newInputValue }));
                      }
                    }}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        name="reportingManager"
                        label="Reporting manager"
                        required
                        placeholder="Search and select a manager"
                        size="small"
                        fullWidth
                        disabled={formik.isSubmitting || !isEditable.value}
                        error={Boolean(reportingManagerError)}
                        helperText={reportingManagerError || undefined}
                        onBlur={() => formik.setFieldTouched('reportingManager', true, true)}
                        InputProps={{
                          ...params.InputProps,
                          endAdornment: (
                            <>
                              {isFetching ? <CircularProgress color="inherit" size={16} /> : null}
                              {params.InputProps.endAdornment}
                            </>
                          ),
                        }}
                      />
                    )}
                    value={selectedManager}
                    onChange={(_e, value) => {
                      const newManagerId = value?.id || '';
                      setSelectedManager(value || null);
                      formik.setFieldTouched('reportingManager', !newManagerId, false);
                      setFieldValue('reportingManager', newManagerId, true);
                      setFieldValue('reportingManagerKind', value?.kind ?? 'Employee');
                      if (newManagerId) {
                        formik.setFieldError?.('reportingManager', undefined);
                      }
                      setFieldValue('reportingManagerName', value?.fullName || '');
                      setFieldValue('reportingManagerStatus', value?.status ?? null);
                      setFieldValue('reportingManagerEmail', value?.email ?? '');

                      setSelectedManagerDetails(null);
                      lastFetchedIdRef.current = null;

                      if (newManagerId) {
                        fetchManagerDetails(newManagerId, value?.kind);
                      }
                    }}
                  />
                </CustomTooltip>
              )}
            </Paper>

            <AnimatePresence>
              {selectedManager?.id && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.25 }}
                >
                  <Paper
                    elevation={0}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      border: `1px solid ${alpha(theme.palette.grey[400], 0.3)}`,
                    }}
                  >
                    <Box display="flex" alignItems="center" gap={1} mb={1.5}>
                      <Iconify icon="solar:check-circle-bold" width={16} color="success.main" />
                      <Typography variant="caption" fontWeight={600} color="success.dark">
                        Currently assigned
                      </Typography>
                    </Box>

                    <Box display="flex" alignItems="center" gap={1}>
                      <Avatar
                        sx={{
                          width: 40,
                          height: 40,
                          fontSize: 14,
                          fontWeight: 700,
                          bgcolor: '#00897B',
                          color: '#fff',
                          borderRadius: 1.5,
                        }}
                      >
                        {getInitials(selectedManager?.fullName)}
                      </Avatar>

                      <Box flex={1} minWidth={0}>
                        <Typography
                          variant="subtitle2"
                          fontWeight={700}
                          color="text.primary"
                          noWrap
                        >
                          {selectedManager?.fullName}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {[selectedManager?.roleName, selectedManager?.employeeIdentifier]
                            .filter(Boolean)
                            .join(' · ')}
                        </Typography>
                      </Box>
                    </Box>
                  </Paper>
                </motion.div>
              )}
            </AnimatePresence>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Paper
            elevation={0}
            sx={{
              p: 2.5,
              height: '100%',
              borderRadius: 2,
              border: `1px solid ${alpha(theme.palette.grey[400], 0.3)}`,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Box mb={2}>
              <Typography variant="subtitle1" fontWeight={700} color="text.primary">
                Manager details
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Preview the selected manager&apos;s profile before saving.
              </Typography>
            </Box>

            <Box flex={1} display="flex" flexDirection="column" justifyContent="center">
              <AnimatePresence mode="wait">
                {isDetailLoading ? (
                  <RightLoadingState key="loading" />
                ) : detailError && selectedManager?.id ? (
                  <RightManagerProfile key={selectedManager.id} employee={selectedManager} />
                ) : previewEmployee ? (
                  <RightManagerProfile key={previewEmployee.id} employee={previewEmployee} />
                ) : (
                  <RightEmptyState key="empty" />
                )}
              </AnimatePresence>
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export const AssignReportingManager: FieldsType[] = [
  {
    type: 'text',
    label: ' ',
    name: ' ',
    gridProps: { size: { xs: 12, md: 12 } },
    renderComp: (props) => <RenderAssignReportingManager {...props} />,
  },
];
