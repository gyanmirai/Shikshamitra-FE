---
module: security
domain: permissions
content_type: Reference
status: canonical
updated_on: 2026-12-31
owner: frontend-team
audience: humans-and-agents
---

# Security API clients

## User directory

`getUserDirectory` in `src/redux/user/userApi.ts` requests one page with `skipCount`, `maxResultCount`, `filter`, `sorting`, and the selected `roleId` when a role is selected. See the [backend directory contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/common/multi-tenancy/roles.md#read-user-role-assignments).
`getRolePage` in `src/redux/role/roleApi.ts` requests `/identity/roles` with paging, search, and sorting.
Role mutations invalidate the Role Management pages and both role lookups.

Role Management creates private, non-default roles.
Edits preserve the role's existing default and public settings and send the concurrency stamp from the loaded role record.
If a concurrent edit prevents saving, close and reopen the role to review the latest settings before resubmitting.

Both management tables use server pagination, debounced global search, supported identity-field sorting, and backend totals. Search, sorting, and page-size changes return to the first page. Each query argument has a separate cache entry; rows from an earlier page or search are not displayed while the new query loads. A reduced total moves an out-of-range page back to the last available page. Column filters and assigned-role sorting remain unavailable because the identity list APIs do not support those operations; the tables never apply them only to the loaded page. Full Name sorting is also unavailable: displayed names can fall back to usernames or email, which cannot be ordered faithfully through the identity API's field sorting. Email, phone, and role-name sorting remain server-backed.

`user-table.tsx` reads `getAssignableRoles` at `/identity/users/assignable-roles` for the filter choices and saved role colors.
`user-role-column.tsx` renders assigned role names with the same `SubjectColorIndicator` used by Role Management and supplies comma-separated export text.
Missing color metadata uses a neutral marker.
The directory preserves the server username and shows it alongside the full name when they differ.
Permission actions and dialogs identify the account by both labels and use the account ID for access changes.

`identity-table-export.ts` retrieves every matching page on export, preserving the selected role, search, ordering, visible columns, and user display names. A failed or incomplete page prevents a partial download. Cancellation aborts the active request and prevents downloading. Normal table navigation requests only the current page.

## Academic Permission

The User Management dialog reads the selected-year direct scope snapshot from `GET /app/user-scope/manual-academic-scope`.
The editor sends the snapshot revision and complete changed direct selection to `PUT /app/user-scope/manual-academic-scope`.
A stale revision returns HTTP 409 and leaves the draft available for review before reloading.
The existing scoped academic hierarchy supplies labels and visible paths, while untouched assignments retain their original hierarchy IDs and wildcard form.
The effective user-scope hierarchy endpoint remains separate for access consumers.

## Permission-denied feedback

The shared RTK base query normalizes generic HTTP 403 errors before generated hooks, manual handlers, and `useQueryAndMutation` consume them. `normalize-permission-response.ts` decodes failed download bodies as well as ordinary JSON errors; successful responses are unchanged.
`permission-denied.ts` supplies reviewed endpoint-operation labels and an administrator recovery message. Unknown endpoints use an action-neutral fallback; request URLs, record IDs, payload values, and inferred grant names never become feedback labels.
`parseApiProblemDetail` supports RFC problem details, ABP envelopes, legacy message fields, and Axios-style errors. Specific business, tenant, scope, and staff-policy prerequisite explanations retain their existing contract. The legacy fetch client also normalizes permission denials.
`shikshaMitraToast.error` presents shared permission guidance as an Access required warning, keeps it visible for ten seconds, and reuses one notice for an identical message. Existing screen-owned inline errors and `popupConfig.error: false` remain authoritative; the base query does not emit a global 403 toast or modal.
The backend's [permission feedback contract](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/common/security/permission-consistency.md) owns server context and authorization. These presentation changes do not grant access or change 401/inactive-school sign-out handling.

## Session initialization and request ownership

`src/redux/auth/load-session.tsx` initializes private account context and effective permissions only outside the `(public-route)` route group. Public inquiry and employee-application pages do not trigger private bootstrap requests or automatic sign-out. Authenticated route guards still require a usable session and verified matching user/tenant context before rendering protected content.

The client requests `/api/host/session-context?includePermissions=true` with caching disabled and validates the effective school grants before initializing Redux.
On direct Attendance Tracking entry at the site root, the [document script](../../src/app/hr-session-script.tsx) starts one high-priority, same-origin Auth.js session GET before hydration.
Only the exact register path, with or without the trailing slash, qualifies.
The script hands its pending request and cross-tab listener to [client instrumentation](../../src/instrumentation-client.ts) without broadcasting or storing any response in the markup.
Other direct HR pages and browsers that skip the script use the existing Auth.js lookup in client instrumentation.
The [initial lookup](../../src/app/initial-hr-session.ts) is available once on the same path for up to 30 seconds.
Navigation, page exit, a failed lookup or a session change discards it.
Without BroadcastChannel support the mounted provider starts the lookup instead.
If the browser denies access to the channel, the HR entry screen blocks access and displays recovery guidance.
Neither form of the public registration URL, with or without the trailing slash, mounts the staff session or starts private preferences.
The regular Auth.js provider takes over immediately after that lookup.
If another tab changes the session while the initial read is pending, discard the pending response and let the provider fetch the current session.
Only the exact, freshly fetched response can seed the in-memory request cache once, subject to the usual expiry and tenant checks.
No token, academic selection, permission or school record is embedded in the server-rendered entry screen.
The three live school reads still run together inside the mounted session and Redux providers while the [application shell](../../src/app/app-shell.tsx) loads independently.
The verified route guard controls access to the protected screen.
The session GET reports Auth.js handler duration as `authjs` in `Server-Timing`.
Compare this with the browser request time separately from process startup, route module loading and network delays.
On protected school routes with the full academic picker, `src/components/auth-route-layout/academic-workspace-reads.tsx` starts the year, board and user scope subscriptions during the initial account check.
The verified header consumes those same RTK Query results and owns selection, error feedback and focus or reconnect refreshes.
Returning from a route without the picker, changing account or school, and retrying verification renew the subscriptions.
HR keeps its separate year-only requests and the delayed approval settings entry.
The protected page still waits for verified access before it can request records.
Permission editors still use the full catalogue with grant sources.
The school response carries the built-in admin source for each grant independently of role claims.
Account-context and permission reads fail closed. Network errors, ordinary 403 responses, server errors, and malformed context show the shared account-access retry state without destroying the Auth.js session. Explicit retry reloads verification, including after a later setup-completion refresh fails. Current 401 responses, invalid private sessions, and 403 `TENANT_INACTIVE` still invalidate authentication; the latter retains the inactive-school login reason. Token-refresh policy in `src/auth-token.ts` is unchanged.

Bootstrap and employee requests are cancelled on token, identity or public-route transitions. Request IDs and tenant checks prevent late completions from restoring old state. The shared RTK Query service captures the session-cache revision and access token: invalidated lookups stop before dispatch, and obsolete 401/inactive-school responses cannot sign out a replacement session. Requests are not automatically replayed.

## Permission clients

`src/redux/permission/permissionApi.ts` retains the existing RTK Query contracts.

| Operation | Contract |
| --- | --- |
| Read catalogue and grant sources | `GET /api/permission-management/permissions?providerName=R|U&providerKey=...` |
| Change direct grants | `PUT /api/permission-management/permissions?providerName=R|U&providerKey=...` |
| Read user override states and catalogue | `GET /api/shikshamitra-permissions/users/{userId}/permissions` |
| Save user override states | `PUT /api/shikshamitra-permissions/users/{userId}/permissions` |
| Nested catalogue | Existing backend `/api/shikshamitra-permissions/permissions` route remains compatible |

Provider keys are URL-encoded.
Cache invalidation is specific to the selected provider.
The approved editor uses navigation groups and a compact permission matrix with inline action choices.
The dialog wrapper clips only its own scroll container. Navigation and matrix scroll containers remain independently scrollable.
`account-settings-permissions.ts` maps those controls to existing server permission IDs, retaining staging's Student bundles and Accounts Settings exceptions.
Institute Setup's Shift Management and Academic Setup entries use explicit `permissionChildren` in `src/constants/institute-setup.ts` to map their matrices to `InstituteSetup.ShiftManagement.View` and `InstituteSetup.AcademicSetup.View`. The matrix discovers each namespace's existing server actions. Their parent `ShikshaMitra.Module.InstituteSetup.*` names remain navigation visibility flags and are never submitted as action grants.
Statutory Schemes Edit maps to the existing `Edit`, `Activate`, `ManageEnrollment`, and `ApproveOverride` grants under `HR.PayrollManagement.Settings.StatutorySchemes`.
The matrix edits only explicitly mapped actions. Undisplayed and unfamiliar server actions remain unchanged.
Delete remains disabled while no matching server permission exists.
The full server catalogue is retained in the draft, including permissions outside the displayed navigation groups.
Visibility rows come only from `src/constants/navigation.tsx` and its imported module menus. `buildVisibilityPanels` accepts that navigation without an API catalogue; API responses supply grant states and provider eligibility, not additional visibility rows. The layout navigation module re-exports the constants for existing consumers.
Unrelated permissions are preserved rather than rewritten by a grouped save.
Presentation-only feature groups are never sent as permission names.
Role saves submit only changed direct `{ name, isGranted }` entries under `permissions`.
User reads and writes use `/shikshamitra-permissions/users/{userId}/permissions`.
User saves submit only changed `{ name, state }` entries, where `state` is `inherit`, `allow`, or `deny`.
The typed user response includes an `overrides` dictionary; absent entries follow the role.

The form derives role grants from exact `grantedProviders` identities and user states from the override response.
Both dialogs offer compact segmented Role, Allow, and Deny choices for eligible user permissions.
Role means Follow role and retains that accessible label.
The segments use native radio semantics, support single-click selection, and allow keyboard users to move through a choice group with arrow keys.
The layout uses slim module navigation and an override-action count.
Matrix cells show action choices without status lines underneath; effective access, grant provenance, contributing role names, and the current role default remain available through hover and keyboard-focus tooltips and an accessible description.
The permission table starts at the theme's `lg` breakpoint (1200px); narrower viewports use cards so pinned columns cannot obscure the selectors.
Inline selectors and bulk buttons are 32px tall in the table layout and retain 44px touch targets below `lg`.
Selected Allow, Revoke/Deny, and user Role choices use the primary, error, and info palettes respectively, each at 0.12 background opacity; review/save buttons retain their existing theme treatment.
Grant all, Revoke all, and user Follow role use compact grouped buttons with regular-weight labels and matching primary, error, and info tints; disabled bulk actions remain neutral.
Selected-module bulk controls sit beside search.
Sibling groups align consistently, while nested group headers and feature names use depth-based indentation.
Desktop row-level Grant all and Revoke all controls occupy a separate Bulk actions column pinned to the right; Feature stays pinned to the left so the target and direct bulk controls remain visible during horizontal scrolling.
Sticky cells retain opaque row backgrounds and headers stay above scrolling content.
Cards below 1200px keep their bulk controls beneath the feature name within the same indentation level.
Provider-ineligible actions remain disabled.
Follow role removes explicit user allow/deny and resumes the current combined role defaults.
Allow and Deny remain unchanged when role grants change. Deny suppresses inherited access in the displayed effective state.
Role forms use binary Allow/Revoke choices and their existing grouped mappings.
Expanding or collapsing navigation groups does not edit grants.
The review dialog lists every changed server permission and its resulting access before saving.
Discard restores the loaded snapshot without a network write.
Before saving, the form refetches and checks the changed entries for server drift and provider eligibility.
After saving, it refetches and verifies persisted role grants or user override states before showing success.
Role-default changes do not conflict with an explicit user override draft; changes to that user's override do.
The APIs have no compare-and-swap token; the pre-save check does not guarantee conflict-free concurrent writes.
Background refetches and errors preserve dirty drafts.
Changing provider while dirty blocks saving until the original draft is discarded explicitly.

Backend validation, transaction semantics, tenancy, and authorization are defined in the [canonical standard](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/common/security/permission-consistency.md).
No response contract or permission identifier is renamed.
