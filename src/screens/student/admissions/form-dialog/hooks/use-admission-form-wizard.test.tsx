import type { FormikProps } from 'formik';
import type {
  AdmissionForm,
  CreateUpdateAdmissionForm,
} from 'src/redux/student/admissions/admission-forms-api';

import { it, vi, expect, describe } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { shikshaMitraToast } from 'src/components/toast';

import { useAdmissionFormWizard } from './use-admission-form-wizard';
import { getBlankAdmissionFormInitialValues } from '../form-dialog-model';

vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: vi.fn(), warning: vi.fn() },
}));

describe('admission form wizard identity', () => {
  it.each([{ purpose: 0 as const, lastStep: 2 }, { purpose: 1 as const, lastStep: 3 }])('advances through all purpose $purpose stages before publishing', async ({ purpose, lastStep }) => {
    const onPublishNow = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useAdmissionFormWizard({ initialPurpose: purpose, onSave: vi.fn(), onPublishNow, onClose: vi.fn() }));
    const values = { ...getBlankAdmissionFormInitialValues(purpose), name: 'Application' };
    const formik = { resetForm: vi.fn() } as unknown as FormikProps<CreateUpdateAdmissionForm>;
    await act(async () => result.current.next(false, values, formik, vi.fn()));
    expect(result.current.activeStep).toBe(1);
    await act(async () => result.current.next(false, values, formik, vi.fn()));
    expect(result.current.activeStep).toBe(2);
    if (lastStep === 3) {
      await act(async () => result.current.next(false, values, formik, vi.fn()));
      expect(result.current.activeStep).toBe(3);
    }
    expect(onPublishNow).not.toHaveBeenCalled();
    await act(async () => result.current.next(true, values, formik, vi.fn()));
    expect(onPublishNow).toHaveBeenCalledWith(expect.objectContaining({ printSettings: values.printSettings }));
  });
  it('omits dormant Registration inheritance when saving a new form switched to Inquiry', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const values = {
      ...getBlankAdmissionFormInitialValues(0),
      name: 'Inquiry',
      inheritance: {
        enabled: true,
        sources: [
          {
            inquiryFormDefinitionId: 'source',
            requiredFieldIdentities: [],
            fieldMappings: [],
            layouts: [],
          },
        ],
      },
    };
    const { result } = renderHook(() =>
      useAdmissionFormWizard({ onSave, onPublishNow: vi.fn(), onClose: vi.fn() })
    );
    const formik = { resetForm: vi.fn() } as unknown as FormikProps<CreateUpdateAdmissionForm>;
    await act(async () => result.current.saveDraft(false, values, formik, vi.fn()));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ purpose: 0, inheritance: undefined })
    );
    expect(values.inheritance.enabled).toBe(true);
  });
  it.each(['Save draft', 'Publish'] as const)('carries configured Inquiry validation text through %s', async (action) => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onPublishNow = vi.fn().mockResolvedValue(undefined);
    const values = { ...getBlankAdmissionFormInitialValues(0), name: 'Inquiry' };
    const field = values.sections[0].fields[0];
    const message = "Enter the student's first name";
    field.translations = { en: { validationMessage: message } };
    field.validationJson = JSON.stringify({ maxLength: 80, messages: { maxLength: 'Use fewer characters.' } });
    const { result } = renderHook(() => useAdmissionFormWizard({ onSave, onPublishNow, onClose: vi.fn() }));
    const formik = { resetForm: vi.fn() } as unknown as FormikProps<CreateUpdateAdmissionForm>;
    await act(async () => {
      if (action === 'Publish') await result.current.next(true, values, formik, vi.fn());
      else await result.current.saveDraft(false, values, formik, vi.fn());
    });

    const save = action === 'Publish' ? onPublishNow : onSave;
    expect(save).toHaveBeenCalledOnce();
    const payload: CreateUpdateAdmissionForm = save.mock.calls[0][0];
    expect(JSON.parse(payload.sections[0].fields[0].validationJson!)).toEqual({
      maxLength: 80,
      messages: { maxLength: 'Use fewer characters.' },
      validationMessage: message,
    });
  });

  it('removes a cleared message on a saved Inquiry draft and handles fields without validation rules', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const values = { ...getBlankAdmissionFormInitialValues(0), name: 'Inquiry' };
    const section = values.sections[0];
    const [first, second, third] = section.fields;
    first.translations = { en: { validationMessage: '   ' } };
    first.validationJson = JSON.stringify({ validationMessage: 'Old message' });
    second.translations = { en: { validationMessage: 'Use the primary parent name.' } };
    second.validationJson = null;
    third.translations = undefined;
    third.validationJson = null;
    const editing: AdmissionForm = {
      ...values,
      id: 'draft',
      code: 'INQUIRY',
      version: 2,
      status: 0,
      sectionCount: values.sections.length,
      concurrencyStamp: 'reviewed-version',
    };
    const { result } = renderHook(() => useAdmissionFormWizard({ editing, onSave, onPublishNow: vi.fn(), onClose: vi.fn() }));
    const formik = { resetForm: vi.fn() } as unknown as FormikProps<CreateUpdateAdmissionForm>;
    await act(async () => result.current.saveDraft(false, values, formik, vi.fn()));

    const payload: CreateUpdateAdmissionForm = onSave.mock.calls[0][0];
    expect(payload.code).toBe('INQUIRY');
    expect(payload.sections[0].fields.slice(0, 3).map((field) => field.validationJson)).toEqual([
      null,
      JSON.stringify({ validationMessage: 'Use the primary parent name.' }),
      null,
    ]);
  });
  it.each([
    { purpose: 1 as const, template: 'simple' },
    { purpose: 0 as const, template: 'simple' },
  ])('saves legacy print settings for form purpose $purpose', async ({ purpose, template }) => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const values = { ...getBlankAdmissionFormInitialValues(purpose), name: 'School form' };
    const legacySettings = { ...values.printSettings!, template: 'simple' as const };
    values.printSettings = legacySettings;
    const { result } = renderHook(() =>
      useAdmissionFormWizard({ onSave, onPublishNow: vi.fn(), onClose: vi.fn() })
    );
    const formik = { resetForm: vi.fn() } as unknown as FormikProps<CreateUpdateAdmissionForm>;
    expect(onSave).not.toHaveBeenCalled();
    await act(async () => result.current.saveDraft(true, values, formik, vi.fn()));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ printSettings: { ...legacySettings, template } })
    );
    expect(legacySettings.template).toBe('simple');
  });
  it('allows entering the builder but blocks Continue and Publish until inherited compatibility is current', async () => {
    const canContinue = vi.fn(() => false);
    const onPublishNow = vi.fn();
    const values = {
      ...getBlankAdmissionFormInitialValues(1),
      inheritance: {
        enabled: true,
        sources: [
          {
            inquiryFormDefinitionId: 'source',
            requiredFieldIdentities: [],
            fieldMappings: [],
            layouts: [],
          },
        ],
      },
    };
    const { result } = renderHook(() =>
      useAdmissionFormWizard({
        onSave: vi.fn(),
        onPublishNow,
        onClose: vi.fn(),
        canContinue,
        getInheritanceBlockReason: () => 'Inquiry questions could not be checked. Retry the compatibility check.',
      })
    );
    const formik = { resetForm: vi.fn() } as unknown as FormikProps<CreateUpdateAdmissionForm>;
    await act(async () => result.current.next(false, values, formik, vi.fn()));
    expect(result.current.activeStep).toBe(1);
    const setLoading = vi.fn();
    await act(async () => result.current.next(false, values, formik, setLoading));
    expect(result.current.activeStep).toBe(1);
    expect(setLoading).toHaveBeenCalledWith(false);
    expect(shikshaMitraToast.warning).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        compact: true,
        message: 'Inquiry questions could not be checked. Retry the compatibility check.',
      })
    );
    act(() => result.current.goTo(2));
    expect(result.current.activeStep).toBe(1);
    expect(shikshaMitraToast.warning).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ compact: true })
    );
    canContinue.mockReturnValue(true);
    await act(async () => result.current.next(false, values, formik, vi.fn()));
    expect(result.current.activeStep).toBe(2);
    canContinue.mockReturnValue(false);
    await act(async () => result.current.next(true, values, formik, vi.fn()));
    expect(onPublishNow).not.toHaveBeenCalled();
  });
  it('keeps an incomplete Inquiry editable as a draft but prevents publishing unconfigured identity', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onPublishNow = vi.fn();
    const values = { ...getBlankAdmissionFormInitialValues(0), name: 'Inquiry form' };
    // A historical incomplete draft is still saveable; new Inquiry defaults are valid.
    values.sections[0].fields = [];
    const { result } = renderHook(() =>
      useAdmissionFormWizard({ onSave, onPublishNow, onClose: vi.fn() })
    );
    const formik = { resetForm: vi.fn() } as unknown as FormikProps<CreateUpdateAdmissionForm>;
    await act(async () => result.current.saveDraft(true, values, formik, vi.fn()));
    expect(onSave).toHaveBeenCalledOnce();
    await act(async () => result.current.next(true, values, formik, vi.fn()));
    expect(onPublishNow).not.toHaveBeenCalled();
    expect(shikshaMitraToast.error).toHaveBeenCalledWith({
      message: expect.stringContaining(
        'Add a required Parent / Guardian mobile field before publishing.'
      ),
    });
    expect(result.current.submitting).toBe(false);
  });

  it('requests a generated code when saving a new form from a template', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const { result } = renderHook(() =>
      useAdmissionFormWizard({ onSave, onPublishNow: vi.fn(), onClose })
    );
    const values = {
      ...getBlankAdmissionFormInitialValues(),
      name: ' New form ',
      code: 'TEMPLATE',
    };
    const formik = { resetForm: vi.fn() } as unknown as FormikProps<CreateUpdateAdmissionForm>;

    await act(async () => result.current.saveDraft(true, values, formik, vi.fn()));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: 'New form', code: '' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('preserves the original version-family code when renaming an existing draft', async () => {
    const values = getBlankAdmissionFormInitialValues();
    const editing = {
      ...values,
      id: 'form-1',
      code: 'ORIGINAL',
      version: 2,
      status: 0,
    } as AdmissionForm;
    const onSave = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useAdmissionFormWizard({ editing, onSave, onPublishNow: vi.fn(), onClose: vi.fn() })
    );
    const formik = { resetForm: vi.fn() } as unknown as FormikProps<CreateUpdateAdmissionForm>;

    await act(async () =>
      result.current.saveDraft(true, { ...values, name: 'Renamed form', code: '' }, formik, vi.fn())
    );

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Renamed form', code: 'ORIGINAL' })
    );
  });

  it('publishes from the final step without invoking the draft-only action', async () => {
    const onSave = vi.fn();
    const onPublishNow = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const { result } = renderHook(() => useAdmissionFormWizard({ onSave, onPublishNow, onClose }));
    const values = { ...getBlankAdmissionFormInitialValues(), name: ' Inquiry form ' };
    const formik = { resetForm: vi.fn() } as unknown as FormikProps<CreateUpdateAdmissionForm>;

    await act(async () => result.current.next(true, values, formik, vi.fn()));

    expect(onSave).not.toHaveBeenCalled();
    expect(onPublishNow).toHaveBeenCalledWith(expect.objectContaining({ name: 'Inquiry form' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
