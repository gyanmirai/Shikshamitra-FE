import type { ReactNode } from 'react';
import type { AdmissionOfferingListItem } from 'src/redux/student/admissions/admission-offerings-api';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { shikshaMitraToast } from 'src/components/toast';
import { studentAdmissionsCrmType } from 'src/redux/tagTypes';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { act, cleanup, waitFor, renderHook } from '@testing-library/react';

import { admissionInquirySchema } from './admission-inquiry-model';
import { useAdmissionInquiryDialog } from './use-admission-inquiry-dialog';
import { getInquiryOfferingUnavailableReason } from './use-admission-inquiry-class-offerings';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('./use-admission-unsaved-changes', () => ({ useAdmissionUnsavedChanges: vi.fn() }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: vi.fn(), warning: vi.fn(), success: vi.fn() },
}));

const root = '*/api/student/enrollment/admissions/inquiries';
const baseScope = { admissionCycleId: 'cycle', boardId: 'board', mediumId: 'medium' };
const offering = (standardId: string, availabilityStatus = 2) =>
  ({
    ...baseScope,
    id: `offering-${standardId}`,
    name: standardId,
    standardId,
    standardName: standardId,
    boardName: 'CBSE',
    mediumName: 'English',
    isActive: availabilityStatus !== 4,
    availabilityStatus,
    configurationStatus: 1,
    entryMode: 0,
  }) as AdmissionOfferingListItem;
const catalogue = (offerings: AdmissionOfferingListItem[] = []) => ({
  periods: [{ id: 'cycle', name: 'General' }],
  academicOptions: ['class-a', 'class-b'].map((standardId) => ({
    boardId: 'board',
    boardName: 'CBSE',
    mediumId: 'medium',
    mediumName: 'English',
    standardId,
    standardName: standardId,
  })),
  offerings,
});
const createStore = (permissions: Array<{ name: string; isGranted: boolean }> = []) =>
  configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      globalState: () => ({ currentYear: { id: 'year' } }),
      auth: () => ({ permissions }),
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
let store: ReturnType<typeof createStore>;
beforeEach(() => {
  vi.clearAllMocks();
  clearCachedAuthSession();
  store = createStore();
  mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null)));
});
afterEach(() => {
  cleanup();
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
});
const wrapper = ({ children }: { children: ReactNode }) => (
  <Provider store={store}>{children}</Provider>
);
const selectClass = async (
  result: { current: ReturnType<typeof useAdmissionInquiryDialog> },
  standardId: string
) => {
  await act(async () => {
    await result.current.formik.setValues(
      (current) => ({
        ...current,
        ...baseScope,
        standardId,
        offeringId: '',
        fields: {},
      }),
      false
    );
  });
};

it.each([
  { lookup: 'empty', email: null, matches: [] },
  {
    lookup: 'name-only',
    email: 'qa@example.invalid',
    matches: [
      {
        applicantId: 'saved-child',
        familyId: 'saved-family',
        applicantName: 'QA child',
        existingInquiryId: 'saved-inquiry',
        existingInquiryAdmissionCycleId: 'cycle',
        existingInquiryMatchesMobile: false,
        guardianPhone: '9876543211',
        canLinkFamily: false,
      },
    ],
  },
])(
  'creates an inquiry without automatic communication for a $lookup duplicate lookup',
  async ({ email, matches }) => {
    store = createStore([
      { name: 'Communication.Campaigns.Add', isGranted: true },
      { name: 'Communication.Campaigns.Send', isGranted: true },
    ]);
    const available = offering('class-a');
    const onClose = vi.fn();
    let created = 0;
    let communicationRequests = 0;
    mswServer.use(
      http.get(`${root}/capture-catalogue`, () =>
        HttpResponse.json({ data: catalogue([available]) })
      ),
      http.get(`${root}/capture-context/${available.id}`, () =>
        HttpResponse.json({
          data: {
            offering: available,
            availability: { canCreateInquiry: true },
            form: {
              sections: [
                {
                  fields: [
                    {
                      code: 'CHILD',
                      label: 'Student name',
                      bindingKey: 'Applicant.FirstName',
                      fieldType: 0,
                    },
                    {
                      code: 'ADULT',
                      label: 'Parent name',
                      bindingKey: 'Guardian.FirstName',
                      fieldType: 0,
                    },
                    {
                      code: 'PHONE',
                      label: 'Parent mobile',
                      bindingKey: 'Guardian.Mobile',
                      fieldType: 4,
                    },
                  ],
                },
              ],
            },
          },
        })
      ),
      http.post(`${root}/duplicate-check`, () => HttpResponse.json({ data: matches })),
      http.post(root, () => {
        created += 1;
        return HttpResponse.json({ data: { id: 'new-inquiry', applicantName: 'QA child', email } });
      }),
      http.post(`${root}/new-inquiry/communications`, () => {
        communicationRequests += 1;
        return HttpResponse.json({
          data: {
            campaignId: 'unexpected-campaign',
            deliveryStarted: false,
            message: 'Communication draft created, but delivery could not start.',
          },
        });
      })
    );
    const { result } = renderHook(() => useAdmissionInquiryDialog(onClose), { wrapper });
    await waitFor(() => expect(result.current.periods).toHaveLength(1));
    await selectClass(result, 'class-a');
    await waitFor(() => expect(result.current.canCreateInquiry).toBe(true));
    await act(async () => {
      await result.current.formik.setFieldValue(
        'fields',
        {
          CHILD: 'QA child',
          ADULT: 'QA parent',
          PHONE: '9876543210',
        },
        false
      );
    });
    await act(async () => {
      await result.current.formik.submitForm();
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(result.current.formik.dirty).toBe(false);
    expect(onClose).toHaveBeenCalledWith({
      boardId: 'board',
      mediumId: 'medium',
      standardId: 'class-a',
    });
    await act(async () => {
      await result.current.formik.submitForm();
    });
    expect(created).toBe(1);
    expect(onClose).toHaveBeenCalledOnce();
    expect(result.current.matches).toEqual([]);
    expect(communicationRequests).toBe(0);
    expect(shikshaMitraToast.success).toHaveBeenCalledWith({ message: 'Inquiry created' });
    expect(shikshaMitraToast.warning).not.toHaveBeenCalled();
    expect(result.current.formik.values).not.toHaveProperty('sendAcknowledgement');
  }
);

it.each(['guardian', 'father', 'mother'] as const)(
  'blocks blank %s mobile before either API and creates after it is corrected',
  async (role) => {
    let duplicateChecks = 0;
    const submitted: Record<string, unknown>[] = [];
    const onClose = vi.fn();
    const available = offering('class-a');
    mswServer.use(
      http.get(`${root}/capture-catalogue`, () =>
        HttpResponse.json({ data: catalogue([available]) })
      ),
      http.get(`${root}/capture-context/${available.id}`, () =>
        HttpResponse.json({
          data: {
            offering: available,
            availability: { canCreateInquiry: true },
            policy: null,
            form: {
              id: 'loaded-inquiry-v1',
              sections: [
                {
                  fields: [
                    {
                      id: 'first',
                      code: 'FIRST',
                      label: 'First name',
                      bindingKey: 'Applicant.FirstName',
                      fieldType: 0,
                      required: true,
                    },
                    {
                      id: 'parent',
                      code: 'PARENT',
                      label: 'Parent name',
                      bindingKey:
                        role === 'guardian'
                          ? 'Guardian.FirstName'
                          : role === 'father'
                            ? 'Father.Name'
                            : 'Mother.Name',
                      fieldType: 0,
                      required: true,
                    },
                    {
                      id: 'phone',
                      code: 'PHONE',
                      label: 'Parent mobile',
                      bindingKey:
                        role === 'father'
                          ? 'Father.Mobile'
                          : role === 'mother'
                            ? 'Mother.Mobile'
                            : 'Guardian.Mobile',
                      fieldType: 4,
                      required: true,
                    },
                  ],
                },
              ],
            },
          },
        })
      ),
      http.post(`${root}/duplicate-check`, () => {
        duplicateChecks += 1;
        return HttpResponse.json({ data: [] });
      }),
      http.post(root, async ({ request }) => {
        submitted.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ data: { id: 'new-inquiry' } });
      })
    );
    const { result } = renderHook(() => useAdmissionInquiryDialog(onClose), { wrapper });
    await waitFor(() => expect(result.current.periods).toHaveLength(1));
    await selectClass(result, 'class-a');
    await waitFor(() => expect(result.current.canCreateInquiry).toBe(true));
    await act(async () => {
      await result.current.formik.setValues(
        (current) => ({
          ...current,
          parentRelationship: role === 'mother' ? 'mother' : 'father',
          fields: { FIRST: 'QA child', PARENT: 'QA parent', PHONE: '' },
        }),
        false
      );
    });
    await act(async () => {
      await result.current.formik.submitForm();
    });
    expect(result.current.formik.errors.fields).toMatchObject({
      PHONE: 'Parent mobile is required.',
    });
    expect(duplicateChecks).toBe(0);
    expect(submitted).toHaveLength(0);
    expect(result.current.formik.values.fields.FIRST).toBe('QA child');
    if (role !== 'guardian')
      expect(
        result.current.sections
          .flatMap((section) => section.fields)
          .some((field) => field.bindingKey === 'Guardian.Mobile')
      ).toBe(false);

    await act(async () => {
      await result.current.formik.setFieldValue('fields.PHONE', '9876543210', false);
    });
    await act(async () => {
      await Promise.all([result.current.formik.submitForm(), result.current.formik.submitForm()]);
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(duplicateChecks).toBe(1);
    expect(submitted).toHaveLength(1);
    expect(submitted[0]).toMatchObject({
      expectedInquiryFormId: 'loaded-inquiry-v1',
      guardianPhone: '9876543210',
      phone: '9876543210',
    });
  }
);

it.each(['Guardian', 'Father', 'Mother'] as const)(
  'creates using the optional identity fields of an existing published %s form',
  async (parent) => {
    const available = offering('class-a');
    const submitted: Record<string, unknown>[] = [];
    const onClose = vi.fn();
    mswServer.use(
      http.get(`${root}/capture-catalogue`, () =>
        HttpResponse.json({ data: catalogue([available]) })
      ),
      http.get(`${root}/capture-context/${available.id}`, () =>
        HttpResponse.json({
          data: {
            offering: available,
            availability: { canCreateInquiry: true },
            form: {
              purpose: 0,
              sections: [
                {
                  fields: [
                    {
                      code: 'CHILD',
                      label: 'Child',
                      bindingKey: 'Applicant.FirstName',
                      fieldType: 0,
                      required: false,
                    },
                    {
                      code: 'ADULT',
                      label: 'Parent',
                      bindingKey: `${parent}.${parent === 'Guardian' ? 'FirstName' : 'Name'}`,
                      fieldType: 0,
                      required: false,
                    },
                    {
                      code: 'PHONE',
                      label: 'Mobile',
                      bindingKey: `${parent}.Mobile`,
                      fieldType: 4,
                      required: false,
                    },
                  ],
                },
              ],
            },
          },
        })
      ),
      http.post(`${root}/duplicate-check`, () => HttpResponse.json({ data: [] })),
      http.post(root, async ({ request }) => {
        submitted.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ data: { id: 'legacy-inquiry' } });
      })
    );
    const { result } = renderHook(() => useAdmissionInquiryDialog(onClose), { wrapper });
    await waitFor(() => expect(result.current.periods).toHaveLength(1));
    await selectClass(result, 'class-a');
    await waitFor(() => expect(result.current.canCreateInquiry).toBe(true));
    expect(result.current.fields).toHaveLength(3);
    expect(result.current.fields.every((field) => !field.required)).toBe(true);
    expect(shikshaMitraToast.error).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.formik.setFieldValue(
        'fields',
        {
          CHILD: 'Riya',
          ADULT: 'Meera',
          PHONE: '9876543210',
        },
        false
      );
    });
    await act(async () => {
      await result.current.formik.submitForm();
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(submitted).toHaveLength(1);
    expect(submitted[0]).toMatchObject({
      applicantFirstName: 'Riya',
      guardianFirstName: 'Meera',
      guardianPhone: '9876543210',
    });
    expect(shikshaMitraToast.error).not.toHaveBeenCalled();
  }
);

it('explains missing legacy identity mappings on submit without sending an empty identity request', async () => {
  const available = offering('class-a');
  const duplicate = vi.fn();
  const create = vi.fn();
  mswServer.use(
    http.get(`${root}/capture-catalogue`, () =>
      HttpResponse.json({ data: catalogue([available]) })
    ),
    http.get(`${root}/capture-context/${available.id}`, () =>
      HttpResponse.json({
        data: {
          offering: available,
          availability: { canCreateInquiry: true },
          form: {
            purpose: 0,
            sections: [
              {
                id: 'school',
                name: 'School questions',
                fields: [
                  {
                    id: 'note',
                    code: 'NOTE',
                    label: 'Note',
                    fieldType: 0,
                    required: false,
                    bindingType: 1,
                    bindingKey: 'Custom.Note',
                  },
                ],
              },
            ],
          },
        },
      })
    ),
    http.post(`${root}/duplicate-check`, () => {
      duplicate();
      return HttpResponse.json({ data: [] });
    }),
    http.post(root, () => {
      create();
      return HttpResponse.json(
        {
          status: 400,
          detail: 'A parent mobile number is needed to create an inquiry.',
          errorCode: 'Admissions.InquiryIdentityIncomplete',
        },
        { status: 400 }
      );
    })
  );
  const { result } = renderHook(() => useAdmissionInquiryDialog(vi.fn()), { wrapper });
  await waitFor(() => expect(result.current.periods).toHaveLength(1));
  await selectClass(result, 'class-a');
  await waitFor(() => expect(result.current.canCreateInquiry).toBe(true));
  expect(shikshaMitraToast.error).not.toHaveBeenCalled();
  expect(result.current.fields.map((field) => field.code)).toEqual(['NOTE']);
  await act(async () => {
    await result.current.formik.setFieldValue('fields.NOTE', 'Keep this draft', false);
  });
  await act(async () => {
    await result.current.formik.submitForm();
  });
  expect(duplicate).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
  expect(shikshaMitraToast.error).toHaveBeenCalledWith({
    message:
      'This inquiry form is missing linked fields: Student Name, Parent / Guardian Name, Parent / Guardian Mobile. Update its field mappings in Admissions Settings.',
  });
  expect(result.current.formik.values.fields.NOTE).toBe('Keep this draft');
});

it.each([false, true])(
  'does not replace a missing parent name from a matching family: %s',
  async (useSavedParent) => {
    const available = offering('class-a');
    const duplicate = vi.fn();
    const create = vi.fn();
    const parent = {
      sourceApplicantId: 'saved-applicant',
      relationship: 'father' as const,
      firstName: 'Amit',
      name: 'Amit',
      mobile: '9876543210',
    };
    mswServer.use(
      http.get(`${root}/capture-catalogue`, () =>
        HttpResponse.json({ data: catalogue([available]) })
      ),
      http.get(`${root}/capture-context/${available.id}`, () =>
        HttpResponse.json({
          data: {
            offering: available,
            availability: { canCreateInquiry: true },
            form: {
              sections: [
                {
                  fields: [
                    {
                      code: 'FIELD_1',
                      bindingKey: 'Applicant.Name',
                      fieldType: 0,
                      required: true,
                      label: 'Full Name',
                    },
                    {
                      code: 'PHONE',
                      bindingKey: 'Father.Mobile',
                      fieldType: 4,
                      required: false,
                      label: "Father's mobile",
                    },
                  ],
                },
              ],
            },
          },
        })
      ),
      http.post(`${root}/duplicate-check`, async ({ request }) => {
        duplicate(await request.json());
        return HttpResponse.json({
          data: useSavedParent
            ? [
                {
                  familyId: 'saved-family',
                  applicantId: 'saved-applicant',
                  guardianPhone: parent.mobile,
                  parents: [parent],
                },
              ]
            : [],
        });
      }),
      http.post(root, async ({ request }) => {
        create(await request.json());
        return HttpResponse.json({ data: { id: 'created-sibling' } });
      })
    );
    const { result } = renderHook(() => useAdmissionInquiryDialog(vi.fn()), { wrapper });
    await waitFor(() => expect(result.current.periods).toHaveLength(1));
    await selectClass(result, 'class-a');
    await waitFor(() => expect(result.current.canCreateInquiry).toBe(true));
    expect(shikshaMitraToast.error).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.formik.setFieldValue(
        'fields',
        { FIELD_1: 'Riya', PHONE: '9876543210' },
        false
      );
    });
    await act(async () => {
      await result.current.formik.submitForm();
    });
    expect(duplicate).toHaveBeenCalledWith(
      expect.objectContaining({ guardianPhone: '9876543210', applicantName: 'Riya' })
    );
    expect(create).not.toHaveBeenCalled();
    if (useSavedParent) {
      expect(shikshaMitraToast.error).not.toHaveBeenCalled();
      await act(async () => {
        await result.current.useExistingFamily('saved-family', parent.sourceApplicantId);
      });
      expect(create).not.toHaveBeenCalled();
    }
    expect(shikshaMitraToast.error).toHaveBeenCalledWith({
      message:
        'This inquiry form is missing linked fields: Parent / Guardian Name. Update its field mappings in Admissions Settings.',
    });
    expect(result.current.formik.values.fields.PHONE).toBe('9876543210');
  }
);

it('keeps capture blocked when an available offering has no loaded published form', async () => {
  const available = offering('class-a');
  mswServer.use(
    http.get(`${root}/capture-catalogue`, () =>
      HttpResponse.json({ data: catalogue([available]) })
    ),
    http.get(`${root}/capture-context/${available.id}`, () =>
      HttpResponse.json({
        data: {
          offering: available,
          availability: { canCreateInquiry: true },
          form: null,
        },
      })
    )
  );
  const { result } = renderHook(() => useAdmissionInquiryDialog(vi.fn()), { wrapper });
  await waitFor(() => expect(result.current.periods).toHaveLength(1));
  await selectClass(result, 'class-a');
  await waitFor(() => expect(result.current.runtimeError).toBe(true));
  expect(result.current.canCreateInquiry).toBe(false);
  expect(result.current.runtimeLoading).toBe(false);
});

it.each([
  [0, /setup is incomplete/i],
  [1, /not opened yet/i],
  [3, /is closed/i],
  [4, /inactive/i],
] as const)(
  'explains unavailable offering status %i without claiming the offering is missing',
  (status, reason) => {
    expect(getInquiryOfferingUnavailableReason([offering('class-a', status)])).toMatch(reason);
  }
);

it.each(['Inquiry', 'Registration'])(
  'shows the archived %s form and recovery from the fresh catalogue without enabling capture',
  async (purpose) => {
    const unavailableReason = `${purpose} Form 'QA ${purpose}' is archived. Restore it in Admission forms, or select another published form.`;
    const blocked = {
      ...offering('class-a', 0),
      configurationStatus: 0 as const,
      unavailableReason,
    };
    mswServer.use(
      http.get(`${root}/capture-catalogue`, () => HttpResponse.json({ data: catalogue([blocked]) }))
    );
    const { result } = renderHook(() => useAdmissionInquiryDialog(vi.fn()), { wrapper });
    await waitFor(() => expect(result.current.periods).toHaveLength(1));
    await selectClass(result, 'class-a');
    await waitFor(() => expect(result.current.noOfferingReason).toBe(unavailableReason));
    expect(result.current.canCreateInquiry).toBe(false);
    expect(result.current.offerings).toEqual([]);
    expect(result.current.formik.values.offeringId).toBe('');
    expect(result.current.formik.values.standardId).toBe('class-a');
  }
);

it('keeps an inactive offering reason ahead of archived configuration and labels multiple choices', () => {
  const inactive = {
    ...offering('class-a', 4),
    configurationStatus: 0 as const,
    unavailableReason: 'This admission offering is inactive.',
  };
  const archived = {
    ...offering('class-a', 0),
    name: 'Second offering',
    unavailableReason: "Inquiry Form 'QA Inquiry' is archived. Restore it in Admission forms.",
  };
  expect(getInquiryOfferingUnavailableReason([inactive, archived])).toBe(
    `class-a: ${inactive.unavailableReason} Second offering: ${archived.unavailableReason}`
  );
  expect(getInquiryOfferingUnavailableReason([offering('class-a'), archived])).toBeUndefined();
});

it('keeps manual offering selection when more than one fresh offering is open', async () => {
  const alternatives = [offering('class-a'), { ...offering('class-a'), id: 'second-offering' }];
  mswServer.use(
    http.get(`${root}/capture-catalogue`, () =>
      HttpResponse.json({ data: catalogue(alternatives) })
    ),
    http.get(`${root}/capture-context/second-offering`, () =>
      HttpResponse.json({
        data: {
          offering: alternatives[1],
          form: { sections: [] },
          policy: null,
          availability: { canCreateInquiry: true },
        },
      })
    )
  );
  const { result } = renderHook(() => useAdmissionInquiryDialog(vi.fn()), { wrapper });
  await waitFor(() => expect(result.current.periods).toHaveLength(1));
  await selectClass(result, 'class-a');
  await waitFor(() => expect(result.current.offeringsLoading).toBe(false));
  expect(result.current.offerings).toHaveLength(2);
  expect(result.current.formik.values.offeringId).toBe('');
  await act(async () => {
    await result.current.formik.setFieldValue('offeringId', 'second-offering', false);
  });
  await waitFor(() => expect(result.current.canCreateInquiry).toBe(true));
  expect(result.current.formik.values.offeringId).toBe('second-offering');
});

it('checks fresh offerings on A → B → A instead of reusing the academic-year snapshot', async () => {
  let reads = 0;
  mswServer.use(
    http.get(`${root}/capture-catalogue`, () => {
      reads += 1;
      return HttpResponse.json({ data: catalogue() });
    })
  );
  const { result } = renderHook(() => useAdmissionInquiryDialog(vi.fn()), { wrapper });
  await waitFor(() => expect(result.current.periods).toHaveLength(1));
  expect(reads).toBe(1);
  await selectClass(result, 'class-a');
  await waitFor(() => expect(reads).toBe(2));
  await waitFor(() => expect(result.current.offeringsLoading).toBe(false));
  await selectClass(result, 'class-b');
  await waitFor(() => expect(reads).toBe(3));
  await waitFor(() => expect(result.current.offeringsLoading).toBe(false));
  await selectClass(result, 'class-a');
  await waitFor(() => expect(reads).toBe(4));
});

it('ignores an earlier class response and exposes the latest class reason', async () => {
  let reads = 0;
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  mswServer.use(
    http.get(`${root}/capture-catalogue`, async () => {
      reads += 1;
      if (reads === 2) {
        await pending;
        return HttpResponse.json({ data: catalogue([offering('class-a')]) });
      }
      return HttpResponse.json({ data: catalogue(reads === 1 ? [] : [offering('class-b', 3)]) });
    })
  );
  const { result } = renderHook(() => useAdmissionInquiryDialog(vi.fn()), { wrapper });
  await waitFor(() => expect(result.current.periods).toHaveLength(1));
  await selectClass(result, 'class-a');
  await waitFor(() => expect(reads).toBe(2));
  await selectClass(result, 'class-b');
  await waitFor(() => expect(reads).toBe(3));
  await waitFor(() => expect(result.current.noOfferingReason).toMatch(/closed/i));
  await act(async () => {
    release();
    await pending;
  });
  expect(result.current.formik.values.standardId).toBe('class-b');
  expect(result.current.formik.values.offeringId).toBe('');
  expect(result.current.noOfferingReason).toMatch(/closed/i);
  expect(result.current.canCreateInquiry).toBe(false);
});

it('starts a new check when returning to A while its earlier request is still pending', async () => {
  let reads = 0;
  let release!: () => void;
  const firstA = new Promise<void>((resolve) => {
    release = resolve;
  });
  mswServer.use(
    http.get(`${root}/capture-catalogue`, async () => {
      reads += 1;
      if (reads === 2) {
        await firstA;
        return HttpResponse.json({ data: catalogue([offering('class-a')]) });
      }
      return HttpResponse.json({
        data: catalogue(reads === 1 ? [] : [offering('class-a', 3), offering('class-b', 3)]),
      });
    })
  );
  const { result } = renderHook(() => useAdmissionInquiryDialog(vi.fn()), { wrapper });
  try {
    await waitFor(() => expect(result.current.periods).toHaveLength(1));
    await selectClass(result, 'class-a');
    await waitFor(() => expect(reads).toBe(2));
    await selectClass(result, 'class-b');
    await waitFor(() => expect(result.current.noOfferingReason).toMatch(/closed/i));
    await selectClass(result, 'class-a');
    await waitFor(() => expect(reads).toBe(4));
    await waitFor(() => expect(result.current.noOfferingReason).toMatch(/closed/i));
  } finally {
    await act(async () => {
      release();
      await firstA;
    });
  }
  expect(result.current.formik.values.offeringId).toBe('');
  expect(result.current.canCreateInquiry).toBe(false);
  expect(result.current.noOfferingReason).toMatch(/closed/i);
});

it('treats a failed availability check as an error, then retries without clearing academic choices', async () => {
  let reads = 0;
  mswServer.use(
    http.get(`${root}/capture-catalogue`, () => {
      reads += 1;
      return reads === 2
        ? HttpResponse.json({ message: 'Unavailable' }, { status: 503 })
        : HttpResponse.json({ data: catalogue() });
    })
  );
  const { result } = renderHook(() => useAdmissionInquiryDialog(vi.fn()), { wrapper });
  await waitFor(() => expect(result.current.periods).toHaveLength(1));
  await selectClass(result, 'class-a');
  await waitFor(() => expect(result.current.offeringsError).toBe(true));
  expect(result.current.noOfferingReason).toBeUndefined();
  expect(result.current.canCreateInquiry).toBe(false);
  act(() => result.current.retryOfferings());
  await waitFor(() => expect(reads).toBe(3));
  await waitFor(() => expect(result.current.offeringsError).toBe(false));
  expect(result.current.formik.values.standardId).toBe('class-a');
  expect(result.current.offerings).toHaveLength(0);
  expect(result.current.noOfferingReason).toMatch(/no inquiry offering is configured/i);
});

it('recovers from a failed class check when offering cache invalidation refreshes the data', async () => {
  let reads = 0;
  mswServer.use(
    http.get(`${root}/capture-catalogue`, () => {
      reads += 1;
      return reads === 2
        ? HttpResponse.json({}, { status: 503 })
        : HttpResponse.json({ data: catalogue() });
    })
  );
  const { result } = renderHook(() => useAdmissionInquiryDialog(vi.fn()), { wrapper });
  await waitFor(() => expect(result.current.periods).toHaveLength(1));
  await selectClass(result, 'class-a');
  await waitFor(() => expect(result.current.offeringsError).toBe(true));
  act(() => {
    store.dispatch(api.util.invalidateTags([studentAdmissionsCrmType.admissionOffering]));
  });
  await waitFor(() => expect(result.current.offeringsError).toBe(false));
  await waitFor(() => expect(result.current.offeringsLoading).toBe(false));
  expect(result.current.offerings).toHaveLength(0);
  expect(result.current.noOfferingReason).toMatch(/no inquiry offering is configured/i);
});

it('selects a newly opened offering after a fresh class check and preserves the capacity blocker', async () => {
  let reads = 0;
  let contexts = 0;
  mswServer.use(
    http.get(`${root}/capture-catalogue`, () => {
      reads += 1;
      return HttpResponse.json({ data: catalogue([offering('class-a', reads <= 2 ? 3 : 2)]) });
    }),
    http.get(`${root}/capture-context/offering-class-a`, () => {
      contexts += 1;
      return HttpResponse.json({
        data: {
          offering: offering('class-a'),
          form: null,
          policy: null,
          availability: { canCreateInquiry: false, reasonMessage: 'All seats are filled.' },
        },
      });
    })
  );
  const { result } = renderHook(() => useAdmissionInquiryDialog(vi.fn()), { wrapper });
  await waitFor(() => expect(result.current.periods).toHaveLength(1));
  await selectClass(result, 'class-a');
  await waitFor(() => expect(result.current.noOfferingReason).toMatch(/closed/i));
  await selectClass(result, 'class-b');
  await waitFor(() => expect(result.current.offeringsLoading).toBe(false));
  await selectClass(result, 'class-a');
  await waitFor(() => expect(result.current.formik.values.offeringId).toBe('offering-class-a'));
  await waitFor(() => expect(contexts).toBe(1));
  await waitFor(() => expect(result.current.unavailableReason).toBe('All seats are filled.'));
  expect(result.current.canCreateInquiry).toBe(false);
});

it('links a reviewed sibling family while preserving a different entered parent name and Mother relationship', async () => {
  const available = offering('class-a');
  const parent = {
    sourceApplicantId: 'saved-child',
    relationship: 'father' as const,
    name: 'Amit Shah',
    firstName: 'Amit',
    email: 'parent@example.com',
    mobile: '9876543210',
  };
  const match = {
    applicantId: 'saved-child',
    familyId: 'saved-family',
    applicantName: 'Existing child',
    guardianPhone: parent.mobile,
    guardianEmail: parent.email,
    canLinkFamily: true,
    parents: [parent],
  };
  const submitted: Record<string, unknown>[] = [];
  const onClose = vi.fn();
  mswServer.use(
    http.get(`${root}/capture-catalogue`, () =>
      HttpResponse.json({ data: catalogue([available]) })
    ),
    http.get(`${root}/capture-context/${available.id}`, () =>
      HttpResponse.json({
        data: {
          offering: available,
          availability: { canCreateInquiry: true },
          form: {
            sections: [
              {
                fields: [
                  { code: 'CHILD', bindingKey: 'Applicant.Name', fieldType: 0, required: true },
                  { code: 'ADULT', bindingKey: 'Guardian.FirstName', fieldType: 0, required: true },
                  { code: 'MOBILE', bindingKey: 'Guardian.Mobile', fieldType: 4, required: true },
                  { code: 'EMAIL', bindingKey: 'Guardian.Email', fieldType: 3 },
                ],
              },
            ],
          },
        },
      })
    ),
    http.post(`${root}/duplicate-check`, () => HttpResponse.json({ data: [match] })),
    http.post(root, async ({ request }) => {
      submitted.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json({ data: { id: 'new-sibling' } });
    })
  );
  const { result } = renderHook(() => useAdmissionInquiryDialog(onClose), { wrapper });
  await waitFor(() => expect(result.current.periods).toHaveLength(1));
  await selectClass(result, 'class-a');
  await waitFor(() => expect(result.current.canCreateInquiry).toBe(true));
  await act(async () => {
    await result.current.formik.setValues(
      (values) => ({
        ...values,
        parentRelationship: 'mother',
        fields: {
          CHILD: 'New child',
          ADULT: 'Pradeep',
          MOBILE: parent.mobile,
          EMAIL: parent.email,
        },
      }),
      false
    );
  });
  await act(async () => {
    await result.current.formik.submitForm();
  });
  await waitFor(() => expect(result.current.matches).toHaveLength(1));
  expect(submitted).toHaveLength(0);
  await act(async () => {
    await result.current.useExistingFamily('saved-family', parent.sourceApplicantId);
  });
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(submitted).toHaveLength(1);
  expect(submitted[0]).toMatchObject({
    existingFamilyId: 'saved-family',
    existingParentApplicantId: 'saved-child',
    familyLinkOnly: true,
    parentRelationship: 'mother',
    guardianFirstName: 'Pradeep',
    applicantName: 'New child',
    guardianPhone: parent.mobile,
    guardianEmail: parent.email,
    createSeparateFamily: false,
    duplicateOverrideReason: null,
  });
  expect(result.current.formik.values.fields.ADULT).toBe('Pradeep');
  expect(submitted[0].formValues).toEqual(
    expect.arrayContaining([{ fieldCode: 'ADULT', valueJson: '"Pradeep"' }])
  );
});

it('reports busy for the entire held Formik validation before any mutation starts', async () => {
  mswServer.use(
    http.get(`${root}/capture-catalogue`, () => HttpResponse.json({ data: catalogue() }))
  );
  type ValidatedValues = Awaited<ReturnType<typeof admissionInquirySchema.validate>>;
  let release!: (value: ValidatedValues) => void;
  const validate = vi.spyOn(admissionInquirySchema, 'validate').mockImplementationOnce(
    () =>
      new Promise<ValidatedValues>((resolve) => {
        release = resolve;
      })
  );
  const { result } = renderHook(() => useAdmissionInquiryDialog(vi.fn()), { wrapper });
  let submitted!: Promise<unknown>;
  await act(async () => {
    submitted = result.current.formik.submitForm();
  });
  expect(validate).toHaveBeenCalled();
  expect(result.current.formik.isSubmitting).toBe(true);
  expect(result.current.busy).toBe(true);
  await act(async () => {
    release(admissionInquirySchema.cast(result.current.formik.values));
    await submitted;
  });
  expect(result.current.busy).toBe(false);
  validate.mockRestore();
});
