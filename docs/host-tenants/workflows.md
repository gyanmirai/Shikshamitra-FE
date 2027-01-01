---
module: host-tenants
domain: platform
content_type: Reference
status: canonical
updated_on: 2026-12-31
owner: frontend-team
audience: humans-and-agents
---

# Tenant screen workflows

TL;DR: find schools, enter basic details and confirm access changes from one table workspace.

## Login

Leave **School code** empty for a platform account. Clear any remembered school code before signing in.
The login guard waits for the backend account context and opens Tenant directly.

## Recover a platform account

The **Recover platform account** action appears on the Tenant screen when the host session explicitly permits recovery. Managing schools alone does not qualify an operator. If the button is absent, verify the operator's enrollment and permissions with the identity team.

1. Follow the identity team's suspension and proofing procedure. Obtain the suspended host account UUID and a separate case UUID from the restricted case system. Never use a school ID for either value.
2. Choose **Request review**, verify both IDs and enter your own authenticator code. Send the resulting ticket privately to a different authorized platform administrator within 20 minutes.
3. The second operator checks the account and case independently. Select **Approve** or **Deny** and enter the two IDs, review ticket and your own authenticator code. Changing the target clears the ticket, code and verification checkbox.
4. The owner uses **Lost your authenticator and recovery codes?** on the sign-in screen. Leave the school code empty. Follow the [owner setup steps](../security/workflows.md#replace-a-lost-authenticator-without-backup-codes). Separate reactivation is required.
School academic selectors, onboarding, notifications and school profile shortcuts are omitted for the host workspace.

## Add and edit

Use Add tenant to enter institute/contact/address details plus the initial school administrator credentials.
The form uses Formik/Yup and a right-side drawer with a scrollable body, FormSectionCard sections and fixed Cancel/Submit actions.
Password guidance and validation follow the loaded server settings.
If settings cannot be loaded, Submit remains disabled and Retry preserves the draft.
An identity password rejection appears below Initial password and focuses that field after saving finishes.
Editing keeps school code read-only and omits initial credentials.
Submit locks controls and dialog closing until the request finishes.
A request failure preserves entered values and displays a shared error toast. A stale record keeps a visible reload action.
Cancel, close, Escape and backdrop dismissal use the same Keep editing / Discard changes confirmation for dirty values.
Reloading a stale record also confirms draft discard before replacing the form.

## Status

Choose Activate or Deactivate on the selected school.
Table row actions use the shared AdaptiveThreeDotsActions component.
Deactivation requests a reason and explains that records remain intact.
Status is updated only after the backend succeeds and the table refetches.
Search and status filtering reset to the first page.
Export page downloads the currently loaded page. The list endpoint supports global school-code/institute search and a status filter; individual school code, institute, email and contact header filters require additional backend contract support.

## HR availability

Open the school's row actions and select **HR availability**.
The dialog shows **Available** or **Paused** and identifies whether the state comes from the product default or a school override.
If you can edit tenants, enter a reason and choose **Pause attendance and leave writes** or **Resume attendance and leave writes**.
Reload the saved state if another operator made a change before you saved.
School setup, authorized reads, Academic and payroll remain available while these writes are paused.

## Support access

1. The school administrator opens **User Management** or the initial setup wizard and selects **Support access**. Confirm the school ID and case UUID through the restricted support channel.
2. On **Tenant**, the named operator opens **Support access**, enters both identifiers and selects **Create approval ticket**. Send the operator ID and ticket privately to the verified administrator. The ticket expires after 15 minutes. Keep it out of case notes and screenshots.
3. The administrator verifies the operator independently, enters the case UUID, operator UUID and ticket, then selects **Approve 30 minutes of access**. Leave the request unapproved if any detail differs.
4. The operator selects **Refresh** then **Check setup**. The check reports setup completion and academic readiness. It provides no access to individual school records.
5. The school can review check counts and select **Revoke access** at any time. Refresh to verify the status. Closing the dialog clears local results and leaves the approval in effect until revoked or expired.
