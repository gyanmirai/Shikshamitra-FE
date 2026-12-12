import type { ReactNode } from 'react';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import confirmReducer from 'src/redux/confirmPopup/confirmPopupSlice';
import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import StudentNotificationScreen from './index';
import { StudentTemplateVersions } from './notification-template-preview';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const location = vi.hoisted(() => ({ search: '', push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(location.search),
  usePathname: () => '/student/attendance/notification',
  useRouter: () => ({ push: location.push }),
}));
vi.mock('src/components/iconify/iconify', () => ({ Iconify: () => null }));

const theme = createTheme(defaultSettings);
const attendance = 'Students.Notification.AttendanceManagement';
const eventKey = 'Student.Attendance.AbsenceRecorded';
const correctionKey = 'Student.Attendance.AbsenceUpdated';
const registerEventKey = 'Student.Attendance.RegisterUnsubmitted';
const digestEventKey = 'Student.Attendance.LowAttendanceDigest';
const digestSource = 'Student.AttendanceDigest';
const lifecycleEvents = [
  {
    key: 'Student.Admissions.ParentRegistrationReadyForReview',
    label: 'Parent registration ready for review',
    category: 'Admissions',
    sourceType: 'Student.Admissions.ParentRegistration',
    recipientKind: 'AdmissionsStaff',
    recipient: 'Admissions staff',
  },
  {
    key: 'Student.Onboarding.CaseReady',
    label: 'Student setup ready',
    category: 'Onboarding',
    sourceType: 'Student.Onboarding.Case',
    recipientKind: 'OnboardingStaff',
    recipient: 'Onboarding staff',
  },
  {
    key: 'Student.Onboarding.LoginDeliveryFailed',
    label: 'Login delivery failed',
    category: 'Onboarding',
    sourceType: 'Student.Onboarding.LoginDelivery',
    recipientKind: 'OnboardingStaff',
    recipient: 'Onboarding staff',
  },
];
const eventKeys = [
  eventKey, correctionKey, 'Student.Attendance.LeaveApproved',
  'Student.Attendance.LeaveRejected', registerEventKey, digestEventKey,
  ...lifecycleEvents.map(({ key }) => key),
];
const requested: string[] = [];
let wholeSchoolScope = true;

function setup(permissions: string[], academicYearId?: string, children: ReactNode = <StudentNotificationScreen />) {
  const auth = {
    user: { sub: 'staff-user' },
    sessionContext: { tenantId: 'school-tenant' },
    permissionsInitialized: true,
    permissions: permissions.map((name) => ({ name, isGranted: true })),
  };
  const store = configureStore({
    reducer: {
      auth: () => auth,
      confirmPopup: confirmReducer,
      globalState: () => ({ currentYear: { id: academicYearId } }),
      [api.reducerPath]: api.reducer,
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </Provider>
  );
}

beforeEach(() => {
  requested.length = 0;
  wholeSchoolScope = true;
  location.search = '';
  clearCachedAuthSession();
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json({
      accessToken: 'student-notification-test-token',
      profile: { sub: 'staff-user', tenantid: 'school-tenant' },
    })),
    http.get('*/api/app/user-scope/user-scope-hierarchy', () => HttpResponse.json({
      userId: 'staff-user', isAdmin: false, accessibleHierarchy: [],
    })),
    http.get('*/api/student/notifications/catalogue', () => {
      requested.push('catalogue');
      return HttpResponse.json({
        canAccessWholeSchoolScope: wholeSchoolScope,
        events: eventKeys.map((key) => {
          const lifecycle = lifecycleEvents.find((event) => event.key === key);
          const attendanceSource = key === digestEventKey ? digestSource
            : key === registerEventKey ? 'Student.AttendanceRegister'
            : key.includes('Leave') ? 'Student.Leave' : 'Student.Attendance';
          const staffEvent = key === registerEventKey || key === digestEventKey;
          return {
            definition: {
              eventKey: key, category: lifecycle?.category ?? 'Attendance', sourceType: lifecycle?.sourceType ?? attendanceSource,
              linkBuilderKey: 'Student.Attendance', schemaVersion: 1, triggerType: staffEvent ? 1 : 0,
              deliveryProfile: 0, recipientSelectors: [lifecycle?.recipientKind ?? (staffEvent ? 'AssignedTeacher' : 'PrimaryGuardian')], supportedChannels: [3],
              variables: key === digestEventKey ? [{ key: 'student_count', type: 3, required: true, sensitivity: 1 }] : [],
              materialChangeFields: [], allowsQuietHoursBypass: false,
            },
            availability: { isAvailable: true, reasonCode: null },
          };
        }),
        channels: [{ channel: 3, isConfigured: true }],
      });
    }),
    http.get('*/api/student/notifications/rules', () => {
      requested.push('rules');
      return HttpResponse.json({
        totalCount: eventKeys.length,
        items: eventKeys.map((key) => ({ eventKey: key, requestedScope: {}, effectiveRule: null, isInherited: false })),
      });
    }),
    http.get('*/api/student/notifications/history/recent', () => {
      requested.push('history');
      return HttpResponse.json({ items: [], nextCursor: null });
    })
  );
});

afterEach(clearCachedAuthSession);

describe('Student Attendance notification workspace', () => {
  it('opens a saved version preview with one action', async () => {
    mswServer.use(
      http.get('*/api/student/notifications/templates/template-1/history', () => HttpResponse.json([
        { revisionId: 'revision-1', revision: 1, isCurrent: true, isPublished: true },
      ])),
      http.get('*/api/student/notifications/templates/template-1/preview/revision-1', () => HttpResponse.json({
        isSynthetic: true, rendered: { isSuccess: true, subject: 'Sample subject', body: 'Sample version wording.' },
      }))
    );
    setup([`${attendance}.View`], undefined,
      <StudentTemplateVersions identity={{ userCacheKey: 'staff-user', tenantCacheKey: 'school-tenant' }} templateId="template-1" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Show preview for version 1' }));
    expect(await screen.findByText('Sample version wording.')).toBeVisible();
  });

  it('restores a rule event filter from the URL and applies it to the rules query', async () => {
    const leaveEvent = 'Student.Attendance.LeaveApproved';
    location.search = `ruleEvent=${leaveEvent}`;
    const filters: (string | null)[] = [];
    mswServer.use(http.get('*/api/student/notifications/rules', ({ request }) => {
      filters.push(new URL(request.url).searchParams.get('eventKey'));
      return HttpResponse.json({
        items: [{ eventKey: leaveEvent, requestedScope: {}, effectiveRule: null, isInherited: false }], totalCount: 1,
      });
    }));

    setup([`${attendance}.View`]);

    expect(await screen.findByRole('rowheader', { name: 'Leave approved' })).toBeVisible();
    expect(screen.queryByRole('rowheader', { name: 'Absence recorded' })).not.toBeInTheDocument();
    expect(filters).toContain(leaveEvent);
  });

  it('uses a clearable empty state for filtered delivery history', async () => {
    location.search = `view=history&historyEvent=${eventKey}`;
    setup([`${attendance}.View`]);

    fireEvent.click(await screen.findByRole('button', { name: 'Clear filters' }));
    expect(location.push).toHaveBeenCalledWith('/student/attendance/notification?view=history', { scroll: false });
  });

  it('loads the real Attendance rules for View access without exposing configuration', async () => {
    location.search = 'tab=enrollment';
    setup([`${attendance}.View`]);
    expect(screen.getByRole('tab', { name: 'Rules', selected: true })).toBeVisible();
    expect(await screen.findByText('Absence recorded')).toBeVisible();
    expect(within(screen.getByRole('row', { name: /Absence recorded/ })).getByText('Unconfigured')).toBeVisible();
    expect(within(screen.getByRole('row', { name: /Absence updated/ })).getByText('Guardian notified of the absence')).toBeVisible();
    expect(within(screen.getByRole('row', { name: /Leave rejected/ })).getByText('Requesting or primary guardian')).toBeVisible();
    expect(screen.queryByRole('tab', { name: 'Enrollment' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Configure Absence recorded' })).not.toBeInTheDocument();
    expect(requested).toEqual(expect.arrayContaining(['catalogue', 'rules']));
  });

  it('opens read-only Delivery History directly without loading the Rules pane', async () => {
    location.search = 'view=history';
    setup([`${attendance}.View`]);
    expect(screen.getByRole('tab', { name: 'Delivery History', selected: true })).toBeVisible();
    expect(await screen.findByText('No deliveries to show.')).toBeVisible();
    expect(requested).toContain('history');
    expect(requested).not.toContain('rules');
  });

  it.each([
    `${attendance}.Add`,
    'Students.Notification.InquiryManagement.View',
  ])('keeps the workspace closed when access only includes %s', (permission) => {
    setup([permission]);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(requested).toEqual([]);
  });

  it('includes a division user’s medium in template reads without offering medium-wide edits', async () => {
    location.search = 'view=templates';
    wholeSchoolScope = false;
    const division = { id: 'division', name: 'A' };
    const standard = { id: 'class', name: 'Class 1', divisions: [division] };
    const stage = { id: 'stage', name: 'Primary', standards: [standard] };
    const medium = { id: 'medium', name: 'English', educationMediumStages: [stage] };
    const board = { id: 'board', name: 'Board A', educationMediums: [medium] };
    mswServer.use(
      http.get('*/api/app/education-board/hierarchy', () => HttpResponse.json({ items: [board] })),
      http.get('*/api/app/user-scope/user-scope-hierarchy', () => HttpResponse.json({
        userId: 'staff-user', isAdmin: false,
        accessibleHierarchy: [{
          academicYearId: 'year', hasFullBoardAccess: false,
          boards: [{
            boardId: 'board', hasFullMediumAccess: false,
            mediums: [{
              mediumId: 'medium', hasFullMediumStageAccess: false,
              mediumStages: [{
                mediumStageId: 'stage', hasFullStandardAccess: false,
                standards: [{
                  standardId: 'class', hasFullDivisionAccess: false, divisions: [{ divisionId: 'division', hasAccess: true }],
                }],
              }],
            }],
          }],
        }],
      })),
      http.get('*/api/student/notifications/templates', ({ request }) => {
        const params = new URL(request.url).searchParams;
        requested.push(params.get('academicMediumId') ?? '', params.get('eventKey') ?? '');
        return HttpResponse.json({ totalCount: 0, items: [] });
      })
    );
    setup([`${attendance}.View`, `${attendance}.Add`], 'year');
    expect(await screen.findByText('No templates have been saved for this event and scope.')).toBeVisible();
    expect(requested).toEqual(expect.arrayContaining(['medium', eventKey]));
    expect(screen.queryByRole('button', { name: 'New template' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add starter drafts' })).not.toBeInTheDocument();
  });

  it('saves an in-app rule change with the local rule’s concurrency stamp', async () => {
    const writes: unknown[] = [];
    const effectiveRule = {
      id: 'rule', eventKey, scope: {}, enabled: true, revision: 2, concurrencyStamp: 'stamp-a',
      configuration: { channels: [3], templateIds: ['template-a'], fallbackLanguage: 'en', timing: { quietHoursEnabled: false } },
    };
    mswServer.use(
      http.get('*/api/student/notifications/rules', () => HttpResponse.json({
        totalCount: 1,
        items: [{ eventKey, requestedScope: {}, isInherited: false, effectiveRule }],
      })),
      http.get('*/api/student/notifications/templates/options', () => HttpResponse.json({ totalCount: 0, items: [] })),
      http.put('*/api/student/notifications/rules/:eventKey', async ({ request, params }) => {
        writes.push([params.eventKey, await request.json()]);
        return HttpResponse.json({ ...effectiveRule, enabled: false });
      })
    );
    setup([`${attendance}.View`, `${attendance}.Add`]);
    fireEvent.click(await screen.findByRole('button', { name: 'Configure Absence recorded' }));
    const dialog = screen.getByRole('dialog', { name: 'Configure Rule' });
    fireEvent.click(within(dialog).getByRole('switch', { name: 'Enabled' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));
    await vi.waitFor(() => expect(writes).toEqual([[eventKey, {
      eventKey, scope: {}, channels: [3], enabled: false, fallbackLanguage: 'en',
      templateIds: ['template-a'], quietHours: { enabled: false }, concurrencyStamp: 'stamp-a',
    }]]), { timeout: 5000 });
  });

  it('opens the correction rule at the selected scope and blocks enabling absences until the correction is saved', async () => {
    location.search = `ruleScope=medium:english&ruleEvent=${eventKey}`;
    const scope = { academicYearId: 'year', boardId: 'gseb', mediumId: 'english' };
    const rules = new Map([eventKey, correctionKey].map((key) => [key, {
      id: key, eventKey: key, scope, enabled: false, revision: 1, concurrencyStamp: 'stamp',
      configuration: { channels: [3], templateIds: [`${key}-template`], fallbackLanguage: 'en' },
    }]));
    const dependencyReads: URLSearchParams[] = [];
    const writes: string[] = [];
    mswServer.use(
      http.get('*/api/app/user-scope/user-scope-hierarchy', () => HttpResponse.json({
        userId: 'staff-user', isAdmin: true, accessibleHierarchy: [],
      })),
      http.get('*/api/app/education-board/hierarchy', () => HttpResponse.json({
        items: [{ id: 'gseb', name: 'GSEB', educationMediums: [{ id: 'english', name: 'English' }] }],
      })),
      http.get('*/api/student/notifications/rules', ({ request }) => {
        const params = new URL(request.url).searchParams;
        const key = params.get('eventKey') ?? '';
        if (key === correctionKey) dependencyReads.push(params);
        return HttpResponse.json({
          totalCount: 1, items: [{ eventKey: key, requestedScope: scope, isInherited: false, effectiveRule: rules.get(key) }],
        });
      }),
      http.get('*/api/student/notifications/templates/options', ({ request }) => {
        const key = new URL(request.url).searchParams.get('eventKey');
        return HttpResponse.json({ totalCount: 1, items: [{
          templateId: `${key}-template`, revisionId: 'revision', templateName: 'Published attendance template',
          recipientKind: 'Guardian', channel: 3, languageCode: 'en', academicMediumId: 'english',
        }] });
      }),
      http.put('*/api/student/notifications/rules/:eventKey', async ({ request, params }) => {
        const key = String(params.eventKey);
        const existing = rules.get(key)!;
        const command = await request.json() as { enabled: boolean };
        writes.push(key);
        if (key === eventKey && !rules.get(correctionKey)?.enabled) return new HttpResponse(null, { status: 400 });
        const saved = { ...existing, enabled: command.enabled };
        rules.set(key, saved);
        return HttpResponse.json(saved);
      })
    );
    setup([`${attendance}.View`, `${attendance}.Add`], 'year');
    const openRecorded = async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Configure Absence recorded' }));
      return within(await screen.findByRole('dialog', { name: 'Configure Rule' }));
    };

    let dialog = await openRecorded();
    expect(await dialog.findByText('Absence updated is off for this scope. Enable it so guardians receive corrections.')).toBeVisible();
    expect(dependencyReads.map((params) => Object.fromEntries(params))).toEqual([expect.objectContaining(scope)]);
    fireEvent.click(dialog.getByRole('switch', { name: 'Enabled' }));
    expect(dialog.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(writes).toEqual([]);
    fireEvent.click(dialog.getByRole('button', { name: 'Configure Absence updated' }));
    fireEvent.click(await screen.findByRole('button', { name: /Discard/ }));

    dialog = within(await screen.findByRole('dialog', { name: 'Configure Rule' }));
    expect(dialog.getByText('Absence updated · GSEB / English')).toBeVisible();
    await dialog.findByText('Published attendance template · en · Current medium');
    fireEvent.click(dialog.getByRole('switch', { name: 'Enabled' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Configure Rule' })).not.toBeInTheDocument());

    await waitFor(() => expect(screen.getByRole('button', { name: 'Configure Absence recorded' })).toBeEnabled());
    dialog = await openRecorded();
    expect(await dialog.findByText('Absence updated is enabled for this scope.')).toBeVisible();
    await dialog.findByText('Published attendance template · en · Current medium');
    fireEvent.click(dialog.getByRole('switch', { name: 'Enabled' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Configure Rule' })).not.toBeInTheDocument());
    expect(writes).toEqual([correctionKey, eventKey]);
    expect(await within(screen.getByRole('row', { name: /Absence recorded/ })).findByText('Enabled')).toBeVisible();
  });

  it.each([
    {
      key: eventKey, label: 'Absence recorded', enabled: false,
      requiredEvent: correctionKey,
      message: 'Enable Absence updated with a published template for each affected scope, then save Absence recorded again.',
    },
    {
      key: correctionKey, label: 'Absence updated', enabled: true,
      requiredEvent: correctionKey,
      message: 'Disable Absence recorded for each affected scope before turning off Absence updated.',
    },
    {
      key: eventKey, label: 'Absence recorded', enabled: false,
      requiredEvent: undefined,
      message: 'One or more business rules were violated.',
    },
  ])('shows the save failure for $label when RequiredEventKey is $requiredEvent', async ({
    key, label, enabled, requiredEvent, message,
  }) => {
    const scope = { academicYearId: 'year', boardId: 'gseb', mediumId: 'english' };
    const effectiveRule = {
      id: 'rule', eventKey: key, scope, enabled, revision: 1, concurrencyStamp: 'stamp',
      configuration: { channels: [3], templateIds: ['template-a'], fallbackLanguage: 'en' },
    };
    mswServer.use(
      http.get('*/api/student/notifications/rules', ({ request }) => {
        const isDependencyLookup = new URL(request.url).searchParams.get('eventKey') === correctionKey;
        const item = isDependencyLookup ? {
          eventKey: correctionKey, requestedScope: scope, isInherited: true,
          effectiveRule: { ...effectiveRule, eventKey: correctionKey, scope: {}, enabled: true },
        } : { eventKey: key, requestedScope: scope, effectiveRule, isInherited: false };
        return HttpResponse.json({ totalCount: 1, items: [item] });
      }),
      http.get('*/api/student/notifications/templates/options', () => HttpResponse.json({
        totalCount: 1,
        items: [{
          templateId: 'template-a', revisionId: 'revision-a', templateName: 'Attendance notice',
          recipientKind: 'Guardian', channel: 3, languageCode: 'en', academicMediumId: 'english',
        }],
      })),
      http.put(`*/api/student/notifications/rules/${key}`, () => HttpResponse.json({
        title: 'Business rule violated',
        detail: 'One or more business rules were violated.',
        errorCode: 'Communication:Notification:RuleConfigurationInvalid',
        data: { RequiredEventKey: requiredEvent },
      }, { status: 400 }))
    );
    setup([`${attendance}.View`, `${attendance}.Add`]);
    fireEvent.click(await screen.findByRole('button', { name: `Configure ${label}` }));
    const dialog = screen.getByRole('dialog', { name: 'Configure Rule' });
    await within(dialog).findByText('Attendance notice · en · Current medium');
    if (key === eventKey) await within(dialog).findByText('Absence updated is enabled for this scope through inheritance.');
    const enabledSwitch = within(dialog).getByRole('switch', { name: 'Enabled' });
    fireEvent.click(enabledSwitch);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));

    expect(await within(dialog).findByText(message)).toBeVisible();
    expect(enabledSwitch).toHaveProperty('checked', !enabled);
    expect(within(dialog).getByText('Attendance notice · en · Current medium')).toBeVisible();
  });

  it('enables the unsubmitted register reminder for assigned teachers with an in-app template', async () => {
    const writes: unknown[] = [];
    const effectiveRule = {
      id: 'register-rule', eventKey: registerEventKey, scope: {}, enabled: false, revision: 1, concurrencyStamp: 'register-stamp',
      configuration: { channels: [3], templateIds: ['register-template'], fallbackLanguage: 'en', timing: { quietHoursEnabled: true } },
    };
    mswServer.use(
      http.get('*/api/student/notifications/rules', () => HttpResponse.json({
        totalCount: 1,
        items: [{ eventKey: registerEventKey, requestedScope: {}, isInherited: false, effectiveRule }],
      })),
      http.get('*/api/student/notifications/templates/options', () => HttpResponse.json({
        totalCount: 1,
        items: [{
          templateId: 'register-template', revisionId: 'register-revision', templateName: 'Register reminder',
          recipientKind: 'AssignedTeacher', channel: 3, languageCode: 'en', academicMediumId: null,
        }],
      })),
      http.put('*/api/student/notifications/rules/:eventKey', async ({ request, params }) => {
        writes.push([params.eventKey, await request.json()]);
        return HttpResponse.json({ ...effectiveRule, enabled: true });
      })
    );
    setup([`${attendance}.View`, `${attendance}.Add`]);
    fireEvent.click(await screen.findByRole('button', { name: 'Configure Register unsubmitted' }));
    const dialog = screen.getByRole('dialog', { name: 'Configure Rule' });
    expect(await within(dialog).findByText('Register reminder · en · Whole school')).toBeVisible();
    fireEvent.click(within(dialog).getByRole('switch', { name: 'Enabled' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));
    await vi.waitFor(() => expect(writes).toEqual([[registerEventKey, {
      eventKey: registerEventKey, scope: {}, channels: [3], enabled: true, fallbackLanguage: 'en',
      staffAudienceSelectors: ['AssignedTeacher'], templateIds: ['register-template'],
      timing: { delayMinutes: 0, reminderSchoolDaysBefore: 0 },
      quietHours: { enabled: false }, concurrencyStamp: 'register-stamp',
    }]]), { timeout: 5000 });
  });

  it.each(lifecycleEvents)('enables $label with the $recipient audience and its published template', async ({
    key, label, category, recipient, recipientKind,
  }) => {
    const writes: unknown[] = [];
    const effectiveRule = {
      id: 'lifecycle-rule', eventKey: key, scope: {}, enabled: false, revision: 1, concurrencyStamp: 'lifecycle-stamp',
      configuration: { channels: [3], templateIds: ['lifecycle-template'], fallbackLanguage: 'en' },
    };
    mswServer.use(
      http.get('*/api/student/notifications/rules', () => HttpResponse.json({
        totalCount: 1,
        items: [{ eventKey: key, requestedScope: {}, isInherited: false, effectiveRule }],
      })),
      http.get('*/api/student/notifications/templates/options', () => HttpResponse.json({
        totalCount: 1,
        items: [{
          templateId: 'lifecycle-template', revisionId: 'lifecycle-revision', templateName: label,
          recipientKind, channel: 3, languageCode: 'en', academicMediumId: null,
        }],
      })),
      http.put('*/api/student/notifications/rules/:eventKey', async ({ request, params }) => {
        writes.push([params.eventKey, await request.json()]);
        return HttpResponse.json({ ...effectiveRule, enabled: true });
      })
    );

    setup([`${attendance}.View`, `${attendance}.Add`]);
    const row = await screen.findByRole('row', { name: new RegExp(label) });
    expect(within(row).getByText(category)).toBeVisible();
    expect(within(row).getByText(recipient)).toBeVisible();
    fireEvent.click(within(row).getByRole('button', { name: `Configure ${label}` }));
    const dialog = screen.getByRole('dialog', { name: 'Configure Rule' });
    expect(await within(dialog).findByText(`${label} · en · Whole school`)).toBeVisible();
    fireEvent.click(within(dialog).getByRole('switch', { name: 'Enabled' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));
    await vi.waitFor(() => expect(writes).toEqual([[key, {
      eventKey: key, scope: {}, channels: [3], enabled: true, fallbackLanguage: 'en',
      staffAudienceSelectors: [recipientKind], templateIds: ['lifecycle-template'],
      quietHours: { enabled: true }, concurrencyStamp: 'lifecycle-stamp',
    }]]), { timeout: 5000 });
  });

  it.each(lifecycleEvents)('loads and initializes $label starter drafts', async ({ key, label, recipient, recipientKind }) => {
    const writes: unknown[] = [];
    location.search = `view=templates&templateEvent=${key}&templateScope=school`;
    mswServer.use(
      http.get('*/api/student/notifications/templates', ({ request }) => {
        const items = new URL(request.url).searchParams.get('eventKey') === key ? [{
          templateId: 'lifecycle-template', revisionId: 'lifecycle-revision', templateName: `${label} starter`,
          eventKey: key, recipientKind, channel: 3, languageCode: 'en', academicMediumId: null,
        }] : [];
        return HttpResponse.json({ totalCount: items.length, items });
      }),
      http.post('*/api/student/notifications/templates/initialize-defaults', async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json(1);
      })
    );

    setup([`${attendance}.View`, `${attendance}.Add`]);
    const row = await screen.findByRole('row', { name: new RegExp(`${label} starter`) });
    expect(within(row).getByText(recipient)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Add starter drafts' }));
    const dialog = screen.getByRole('dialog', { name: 'Add Starter Drafts' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add starter drafts' }));
    await waitFor(() => expect(writes).toEqual([{ eventKey: key }]));
  });

  it('enables the weekly digest with its fixed delivery settings', async () => {
    const writes: unknown[] = [];
    const effectiveRule = {
      id: 'digest-rule', eventKey: digestEventKey, scope: {}, enabled: false, revision: 1, concurrencyStamp: 'digest-stamp',
      configuration: { channels: [3], templateIds: ['digest-template'], fallbackLanguage: 'en', timing: { quietHoursEnabled: true } },
    };
    mswServer.use(
      http.get('*/api/student/notifications/rules', () => HttpResponse.json({
        totalCount: 1,
        items: [{ eventKey: digestEventKey, requestedScope: {}, isInherited: false, effectiveRule }],
      })),
      http.get('*/api/student/notifications/templates/options', () => HttpResponse.json({
        totalCount: 1,
        items: [{
          templateId: 'digest-template', revisionId: 'digest-revision', templateName: 'Weekly attendance digest',
          recipientKind: 'AssignedTeacher', channel: 3, languageCode: 'en', academicMediumId: null,
        }],
      })),
      http.put('*/api/student/notifications/rules/:eventKey', async ({ request, params }) => {
        writes.push([params.eventKey, await request.json()]);
        return HttpResponse.json({ ...effectiveRule, enabled: true });
      })
    );
    setup([`${attendance}.View`, `${attendance}.Add`]);
    fireEvent.click(await screen.findByRole('button', { name: 'Configure Low attendance digest' }));
    const dialog = screen.getByRole('dialog', { name: 'Configure Rule' });
    expect(within(dialog).getByText(/Monday at 9:00 AM school time/)).toBeVisible();
    expect(within(dialog).getByText(/below 75%.*previous Monday through Sunday/)).toBeVisible();
    expect(await within(dialog).findByText('Weekly attendance digest · en · Whole school')).toBeVisible();
    fireEvent.click(within(dialog).getByRole('switch', { name: 'Enabled' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(writes).toEqual([[digestEventKey, {
      eventKey: digestEventKey, scope: {}, channels: [3], enabled: true, fallbackLanguage: 'en',
      staffAudienceSelectors: ['AssignedTeacher'], templateIds: ['digest-template'],
      timing: { delayMinutes: 0, reminderSchoolDaysBefore: 0 },
      quietHours: { enabled: false }, concurrencyStamp: 'digest-stamp',
    }]]);
  });

  it.each([
    { staffEvent: registerEventKey, name: 'Register reminder', subject: 'Register due', body: 'Submit attendance today.' },
    {
      staffEvent: digestEventKey, name: 'Weekly attendance digest', subject: 'Low attendance last week',
      body: 'Number of students below the attendance target last week: {{student_count}}.',
    },
  ])('previews and creates $name templates for the class teacher', async ({ staffEvent, name, subject, body }) => {
    const writes: unknown[] = [];
    const sampleBody = body.replace('{{student_count}}', '4');
    const template = {
      templateId: 'staff-template', revisionId: 'staff-revision', templateName: name,
      recipientKind: 'AssignedTeacher', channel: 3, languageCode: 'en', academicMediumId: null,
      eventKey: staffEvent, subject, body, revision: 1,
      isCurrent: true, isPublished: false, isRetired: false,
    };
    location.search = `view=templates&templateEvent=${staffEvent}&templateScope=school`;
    mswServer.use(
      http.get('*/api/student/notifications/templates', ({ request }) => {
        const requestedEvent = new URL(request.url).searchParams.get('eventKey');
        const items = requestedEvent === staffEvent ? [template] : [];
        return HttpResponse.json({ totalCount: items.length, items });
      }),
      http.post('*/api/student/notifications/templates/preview', async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json({ isSynthetic: true, rendered: { isSuccess: true, subject, body: sampleBody } });
      }),
      http.post('*/api/student/notifications/templates', async ({ request }) => {
        writes.push(await request.json());
        return HttpResponse.json(template);
      })
    );
    setup([`${attendance}.View`, `${attendance}.Add`]);
    const row = await screen.findByRole('row', { name: new RegExp(name) });
    expect(within(row).getByText('Class teacher')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'New template' }));
    const dialog = screen.getByRole('dialog', { name: 'New Notification Template' });
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Template name' }), { target: { value: name } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Subject' }), { target: { value: subject } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Message' }), { target: { value: body } });
    const message = {
      eventKey: staffEvent, academicMediumId: null, recipientKind: 'AssignedTeacher',
      channel: 3, languageCode: 'en', subject, body,
    };
    fireEvent.click(within(dialog).getByRole('button', { name: 'Preview draft' }));
    expect(await within(dialog).findByText(sampleBody, { selector: 'p' })).toBeVisible();
    expect(writes).toEqual([message]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(within(dialog).getByText('Draft · Version 1')).toBeVisible());
    expect(writes).toEqual([message, { ...message, templateName: name }]);
  });

  it('creates a new template using the event and scope selected in the dialog', async () => {
    const writes: unknown[] = [];
    const division = { id: 'division', name: 'A' };
    const standard = { id: 'class', name: 'Class 1', divisions: [division] };
    const stage = { id: 'stage', name: 'Primary', standards: [standard] };
    const medium = { id: 'medium', name: 'English', educationMediumStages: [stage] };
    const board = { id: 'board', name: 'Board A', educationMediums: [medium] };
    location.search = `view=templates&templateEvent=${eventKey}&templateScope=school`;
    mswServer.use(
      http.get('*/api/app/education-board/hierarchy', () => HttpResponse.json({ items: [board] })),
      http.get('*/api/app/user-scope/user-scope-hierarchy', () => HttpResponse.json({
        userId: 'staff-user', isAdmin: true, accessibleHierarchy: [{
          academicYearId: 'year', hasFullBoardAccess: true, boards: [],
        }],
      })),
      http.get('*/api/student/notifications/templates', () => HttpResponse.json({ totalCount: 0, items: [] })),
      http.post('*/api/student/notifications/templates', async ({ request }) => {
        const command = await request.json();
        writes.push(command);
        return HttpResponse.json({
          templateId: 'new-context-template', revisionId: 'new-context-revision', revision: 1,
          eventKey: digestEventKey, recipientKind: 'AssignedTeacher', channel: 3, languageCode: 'en',
          academicMediumId: 'medium', templateName: 'Scoped digest', subject: 'Weekly summary',
          body: 'Students: {{student_count}}', isCurrent: true, isPublished: false, isRetired: false,
        });
      })
    );
    setup([`${attendance}.View`, `${attendance}.Add`], 'year');

    fireEvent.click(await screen.findByRole('button', { name: 'New template' }));
    const dialog = screen.getByRole('dialog', { name: 'New Notification Template' });
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: 'Notification event' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Low attendance digest' }));
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: 'Template scope' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Board A / English' }));
    expect(within(dialog).getByText('Class teacher')).toBeVisible();
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Template name' }), { target: { value: 'Scoped digest' } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Subject' }), { target: { value: 'Weekly summary' } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Message' }), { target: { value: 'Students: {{student_count}}' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save draft' }));

    await waitFor(() => expect(writes).toEqual([{
      templateName: 'Scoped digest', languageCode: 'en', subject: 'Weekly summary',
      body: 'Students: {{student_count}}', eventKey: digestEventKey, academicMediumId: 'medium',
      channel: 3, recipientKind: 'AssignedTeacher',
    }]));
    expect(within(dialog).getByText('Low attendance digest · Board A / English')).toBeVisible();
  });

  it.each([
    { key: registerEventKey, sourceType: 'Student.AttendanceRegister', label: 'Register unsubmitted', recipient: 'Class teacher', recipientKind: 'AssignedTeacher' },
    { key: digestEventKey, sourceType: digestSource, label: 'Low attendance digest', recipient: 'Class teacher', recipientKind: 'AssignedTeacher' },
    ...lifecycleEvents,
  ])('opens source-scoped $label delivery history', async ({ key, sourceType, recipient, recipientKind }) => {
    const operationId = '11111111-1111-4111-8111-111111111111';
    const sourceId = '22222222-2222-4222-8222-222222222222';
    const reads: unknown[] = [];
    location.search = `view=history&eventKey=${key}&sourceType=${sourceType}&sourceId=${sourceId}&deliveryOperation=${operationId}`;
    mswServer.use(
      http.get('*/api/student/notifications/history', ({ request }) => {
        const params = new URL(request.url).searchParams;
        reads.push([params.get('operationId'), params.get('sourceType'), params.get('sourceId'), params.get('eventKey')]);
        return HttpResponse.json({ totalCount: 1, items: [{
          operationId, dispatchId: 'register-dispatch', attemptId: null, recipientSnapshotId: 'teacher',
          recipientKind, channel: 3, status: 3, recordedAt: '2026-11-30T08:30:00Z',
          acceptedAt: null, deliveredAt: null, readAt: null, reasonCode: null,
        }] });
      })
    );
    setup([`${attendance}.View`]);
    expect(await screen.findByRole('rowheader', { name: recipient })).toBeVisible();
    expect(reads).toEqual([[operationId, sourceType, sourceId, key]]);
  });
});
