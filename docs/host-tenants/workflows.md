---
module: host-tenants
domain: platform
content_type: Reference
status: canonical
updated_on: 2026-10-08
owner: frontend-team
audience: humans-and-agents
---

# Tenant screen workflows

TL;DR: find schools, enter basic details and confirm access changes from one table workspace.

## Login

Select **Platform administrator sign in** on the sign-in card for the host account.
This explicit mode omits School code and preserves host authentication; ordinary school sign-in requires School code before submitting credentials.
The login guard waits for the backend account context and opens Tenant directly.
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
