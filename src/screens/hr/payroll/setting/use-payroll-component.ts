import type { RootState } from 'src/redux/store';
import type { PayrollImpactPreview } from 'src/redux/hr/employee-payroll-api';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import React, { useRef, useState, useEffect } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useHrSetupEditorState } from 'src/screens/hr/setup/hr-setup-editor-context';
import { parseApiProblemDetail, payrollComponentNameCodes } from 'src/utils/api-problem-details';
import {
  useAddEarningComponentMutation,
  useAddDeductionComponentMutation,
  useUpdateEarningComponentMutation,
  useGetEarningComponentOptionsQuery,
  useUpdateDeductionComponentMutation,
  useGetDeductionComponentOptionsQuery,
  usePreviewEarningComponentUpdateImpactMutation,
  usePreviewDeductionComponentUpdateImpactMutation,
} from 'src/redux/hr/employee-payroll-api';

import { componentFields } from './payroll-component-fields';
import { grossSalaryOption, getCalculationBase } from './payroll-calculation-base';
import {
  isEarningComponentDependencyError,
  getEligibleEarningDependencyOptions,
} from './earning-component-dependency-options';

import type { ComponentKind, PayrollComponentRecord } from './payroll-component-fields';

export const calculationTypes = [
  { value: 'Amount', label: 'Amount Based' },
  { value: 'Percentage', label: 'Percentage Based' },
];

const componentSchema = (label: string) =>
  Yup.object({
    componentName: Yup.string().required(`${label} Name is required`),
    description: Yup.string(),
    componentType: Yup.string().required(`${label} Type is required`),
    calculationType: Yup.string().required('Calculation Type is required'),
    selectedComponent: Yup.string()
      .nullable()
      .when('calculationType', {
        is: 'Percentage',
        then: (schema) => schema.required('Calculation base is required'),
        otherwise: (schema) => schema.notRequired(),
      }),
    amount: Yup.string()
      .test('required-if-fixed', 'Amount is required', function amountRequired(value) {
        const { componentType, calculationType } = this.parent;
        if (componentType === 'Variable') return true;

        if (value === undefined || value === null || value === '') {
          if (calculationType === 'Percentage') {
            return this.createError({ message: 'Percentage is required' });
          }
          return this.createError({ message: 'Amount is required' });
        }
        return true;
      })
      .test(
        'percentage-range',
        'Percentage must be between 0 and 100',
        function percentageRange(value) {
          const { componentType, calculationType } = this.parent;
          if (componentType === 'Variable') return true;
          if (calculationType !== 'Percentage') return true;

          if (value === undefined || value === null || value === '') {
            return this.createError({ message: 'Percentage is required' });
          }

          const num = parseFloat(value);
          if (Number.isNaN(num)) return this.createError({ message: 'Invalid percentage' });
          if (num < 0) return this.createError({ message: 'Percentage must be at least 0' });
          if (num > 100) return this.createError({ message: 'Percentage must be at most 100' });
          return true;
        }
      ),
  });

export type ComponentFormProps = {
  editData: PayrollComponentRecord | null;
  handleClose: (e: React.MouseEvent<HTMLButtonElement> | null, isSubmit: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
};

export const usePayrollComponent = ({
  kind,
  editData,
  handleClose,
  onBusyChange,
}: ComponentFormProps & { kind: ComponentKind }) => {
  const earning = kind === 'earning';
  const fields = componentFields[kind];
  const { label } = fields;
  const validationSchema = React.useMemo(() => componentSchema(label), [label]);
  const requestPending = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const [duplicateNameError, setDuplicateNameError] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);
  const [addComponent, { isLoading: addComponentLoading }] = useQueryAndMutation({
    type: 'mutation',
    popupConfig: { error: false },
    currentQueryAndMutation: earning
      ? useAddEarningComponentMutation
      : useAddDeductionComponentMutation,
  });
  const [updateComponent, { isLoading: updateComponentLoading }] = useQueryAndMutation({
    type: 'mutation',
    popupConfig: { error: false },
    currentQueryAndMutation: earning
      ? useUpdateEarningComponentMutation
      : useUpdateDeductionComponentMutation,
  });
  const [previewUpdateImpact, { isLoading: previewUpdateImpactLoading }] = useQueryAndMutation({
    type: 'mutation',
    popupConfig: { error: false },
    currentQueryAndMutation: earning
      ? usePreviewEarningComponentUpdateImpactMutation
      : usePreviewDeductionComponentUpdateImpactMutation,
  });
  const [impactPreview, setImpactPreview] = useState<PayrollImpactPreview | null>(null);
  const [pendingPayload, setPendingPayload] = useState<Record<string, unknown> | null>(null);
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const selectedId = editData?.[fields.dependency];
  const formik = useFormik({
    initialValues: {
      componentName: editData?.[fields.name] || '',
      description: editData?.description || '',
      componentType: editData?.[fields.type]?.toUpperCase() === 'VARIABLE' ? 'Variable' : 'Fixed',
      calculationType:
        calculationTypes.find(
          ({ value }) => value.toUpperCase() === editData?.calculationType?.toUpperCase()
        )?.value || '',
      selectedComponent:
        editData?.calculationBase === 'GROSS'
          ? grossSalaryOption.id
          : earning && selectedId === editData?.id
            ? null
            : selectedId || null,
      amount:
        editData?.calculationType?.toLowerCase() === 'percentage'
          ? (editData?.percentage ?? '')
          : (editData?.amount ?? ''),
      showOnPayslip: editData?.visibleInPayslip ?? true,
    },
    enableReinitialize: true,
    validationSchema,
    onSubmit: async (values) => {
      if (requestPending.current) return;
      requestPending.current = true;
      setRequestBusy(true);
      try {
        const base = getCalculationBase(values.calculationType, values.selectedComponent);
        const payload = {
          [fields.name]: values.componentName,
          description: values.description,
          [fields.type]: values.componentType,
          calculationType: values.calculationType,
          amount:
            values.componentType === 'Fixed' && values.calculationType === 'Amount'
              ? Number(values.amount) || 0
              : 0,
          percentage:
            values.componentType === 'Fixed' && values.calculationType === 'Percentage'
              ? Number(values.amount) || 0
              : 0,
          calculationBase: base.calculationBase,
          [fields.dependency]: base.componentId,
          visibleInPayslip: values.showOnPayslip,
        };

        if (editData) {
          const preview = await previewUpdateImpact({
            id: editData.id,
            body: payload,
          }).unwrap();
          setPendingPayload(payload);
          setImpactPreview(preview);
        } else {
          await addComponent({ body: payload }).unwrap();
          shikshaMitraToast.success({ message: `${label} Component added successfully` });
          handleClose(null, true);
        }
      } catch (error) {
        await handleSaveError(error);
      } finally {
        requestPending.current = false;
        setRequestBusy(false);
      }
    },
  });

  async function handleSaveError(error: unknown) {
    if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError')
      return;
    const parsed = parseApiProblemDetail(error);
    if (
      error &&
      typeof error === 'object' &&
      'status' in error &&
      Number(error.status) === 400 &&
      parsed.errorCode === payrollComponentNameCodes[kind]
    ) {
      setDuplicateNameError(parsed.detail);
    } else {
      shikshaMitraToast.error({ message: parsed.detail });
      if (!earning || !isEarningComponentDependencyError(parsed.errorCode)) return;
      await formik.setFieldTouched('selectedComponent', true, false);
      formik.setFieldError('selectedComponent', parsed.detail);
    }
    setImpactPreview(null);
    setPendingPayload(null);
  }

  const confirmUpdate = async (applyMode: 'SyncedOnly' | 'ForceApply') => {
    if (!editData || !pendingPayload || !impactPreview || requestPending.current) return;
    requestPending.current = true;
    setRequestBusy(true);

    try {
      await updateComponent({
        id: editData.id,
        body: {
          ...pendingPayload,
          applyMode,
          effectiveMonth: impactPreview.effectiveMonth,
          previewHash: impactPreview.previewHash,
        },
      }).unwrap();
      setImpactPreview(null);
      setPendingPayload(null);
      shikshaMitraToast.success({ message: `${label} Component updated successfully` });
      handleClose(null, true);
    } catch (error) {
      await handleSaveError(error);
    } finally {
      requestPending.current = false;
      setRequestBusy(false);
    }
  };

  const percentage = formik.values.calculationType === 'Percentage';
  const scope = { academicYearId: currentYear?.id };
  const earnings = useGetEarningComponentOptionsQuery(scope, { skip: !percentage });
  const deductions = useGetDeductionComponentOptionsQuery(scope, { skip: earning || !percentage });
  const componentOptionsError = earnings.isError || deductions.isError;
  const componentOptionsFetching = earnings.isFetching || deductions.isFetching;
  const refetchComponentOptions = () => {
    if (earnings.isError) earnings.refetch();
    if (deductions.isError) deductions.refetch();
  };
  const componentOptions = React.useMemo(() => {
    const bases = (earnings.currentData?.items ?? []).map((item) => ({
      ...item,
      componentName: item.earningComponentName || item.componentName || 'Unnamed Earning',
      group: 'Earning Components',
    }));
    const options = earning
      ? getEligibleEarningDependencyOptions(bases, editData?.id)
      : [
          ...bases,
          ...(deductions.currentData?.items ?? []).map((item) => ({
            ...item,
            componentName: item.deductionComponentName || item.componentName || 'Unnamed Deduction',
            group: 'Deduction Components',
          })),
        ];
    const saved = editData?.customComponent;
    if (
      selectedId &&
      saved?.componentName &&
      (!earning || (!earnings.currentData && selectedId !== editData?.id)) &&
      !options.some((item) => item.id === selectedId)
    ) {
      options.push({
        id: selectedId,
        componentName: saved.componentName,
        group:
          earning || saved.componentOf === 'EARNING_COMPONENT'
            ? 'Earning Components'
            : 'Deduction Components',
      });
    }
    return options;
  }, [earning, editData, selectedId, earnings.currentData, deductions.currentData]);

  const busy =
    requestBusy ||
    addComponentLoading ||
    updateComponentLoading ||
    previewUpdateImpactLoading ||
    formik.isSubmitting;
  const nameError =
    duplicateNameError || (formik.touched.componentName && formik.errors.componentName);
  useEffect(() => {
    if (!busy && duplicateNameError) nameInput.current?.focus();
  }, [busy, duplicateNameError]);
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);
  useHrSetupEditorState({
    dirty: formik.dirty,
    busy,
    save: formik.submitForm,
  });

  const calculationBases = [grossSalaryOption, ...componentOptions];
  const selectedBase =
    calculationBases.find((option) => option.id === formik.values.selectedComponent) ?? null;
  return {
    earning,
    label,
    formik,
    nameError,
    nameInput,
    setDuplicateNameError,
    busy,
    impactPreview,
    setImpactPreview,
    confirmUpdate,
    calculation: {
      kind,
      earning,
      formik,
      busy,
      percentage,
      componentOptionsError,
      refetchComponentOptions,
      componentOptionsFetching,
      calculationBases,
      selectedBase,
    },
  };
};
export type CalculationFields = ReturnType<typeof usePayrollComponent>['calculation'];
