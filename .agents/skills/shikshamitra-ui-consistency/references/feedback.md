# Toasts, inline alerts, and recovery

Use [DESIGN.md Toast](../../../../DESIGN.md#13-toast) and the actual
[shikshaMitraToast wrapper](../../../../src/components/toast/index.tsx). Do not import Sonner
directly in feature screens or create feature-specific notification styles.

## Choose the presentation

| Situation | Presentation |
| --- | --- |
| Brief result after a completed action | Shared success/info toast; identify the outcome or record where useful |
| Save, Submit, Finish, Upload, Approve, Reject, Delete or other API mutation rejected | One shared error toast for the overall request. Keep the draft and the existing retry action. Use the field helper for a server error that maps to a field. |
| Field validation | Associated field error and helper; retain entered values |
| Blocking prerequisite, failed region, or persistent recovery task | MUI Alert inside the affected region, visible explanation and an actual recovery action |
| One consequential decision before acting | [ConfirmDialog](confirmations.md), with the named outcome and safe alternative |
| Background request lifecycle | Existing promise/progress feedback with real request state; distinguish queued, running, and complete |

## Actual API and behavior

Routine settings impact previews and review reminders can use a neutral outlined MUI Alert within their owning workspace.
Use `background.paper`, `divider`, `text.primary`, and a `text.secondary` icon instead of full-width saturated info or warning fills.
Preserve the severity icon, explicit issue count or consequence, and a neutral recovery/review action so color is never the only signal.
Keep request failures and blocking errors visibly semantic, with their existing recovery behavior.
Use polite status announcements for refreshed summaries and retain alert announcements for actionable blocking conditions.

- `success`, `warning`, and `error` receive `{ message, alertProps? }`. `info` also accepts a message
  callback receiving the toast ID. `alertProps` may be an object or callback receiving that ID.
  `dismiss(id?)` closes feedback; it does not cancel or undo a request.
- `promise(promise, { pending?, success?, error? })` observes that promise. Do not invent wrapper
  props such as `duration`, `position`, or `dedupeKey`; inspect the snackbar provider for policy.
- Use `avoidBottomActions: true` on shared toast calls when a workspace has persistent bottom actions
  that feedback could cover. A bottom-position toast moves to top center for that notification;
  existing upper or center placements continue to follow the user's preferences.
- The error wrapper converts generic permission errors into an `Access required` warning and
  deduplicates that case. Preserve its safe message handling; do not show raw backend exceptions.
- Await mutation success before claiming completion. A loading indicator disappearing is not a
  successful save. Keep a durable inline error when an unresolved problem must remain visible.
- Do not announce one failed request through repeated field, inline, and toast messages. Prefer
  the owning field/region for actionable detail and one concise overall result when needed.
- For Student API request failures, use `shikshaMitraToast.error` or `StudentFeedback` with
  `presentation="toast"`. This applies inside dialogs, drawers, steppers and page workspaces.
  `presentation="persistent"` also renders inline content, so reserve it for genuine persistent
  prerequisites or recovery states. A rejected upload or review request uses the shared toast
  and retains its file, notes and existing action controls.
- Use `parseApiProblemDetail` to translate API failures into readable text. Handle transport and
  non-JSON responses through the shared parser so HTML, `PARSING_ERROR`, `SyntaxError`, stack
  traces and raw response bodies never appear in staff feedback. Test failure feedback by
  asserting the toast, absence of a duplicate inline message, retained values and successful retry.
- For drawer and stepper saves, use the toast for an overall rejection even when the server calls it
  a validation error. Reserve a step-level banner for a prerequisite or recovery state that needs
  to remain visible. Check that a rejected save preserves the current step and values and can be retried.
- Toast text, inline severity, and modal action must describe the same state. Do not use green
  for merely queued work or success language after an optimistic update that can still fail.
- Keep close/retry/undo controls named and keyboard reachable. Important errors must remain
  available after transient feedback disappears; do not hide the only recovery path in a toast.

## Undo is an existing workflow, not a styling option

Inspect [useConfirmWithUndo](../../../../src/hooks/useConfirmWithUndo.tsx) and
[UndoToast](../../../../src/components/UndoToast/index.tsx) only for an already supported delayed
commit. The hook optimistically removes, restores on Undo/failure, and commits after a timer.
Do not retrofit Undo onto an irreversible server operation or claim that closing a toast restores
data. Verify timer cleanup, overlapping requests, cache restoration, and server errors before reuse;
the current helper is not proof that those cases are handled for a new feature.

## Reference and checks

[DashboardZone](../../../../src/screens/mainDashboard/dashboard-zone.tsx) demonstrates a region-owned
loading/empty/error boundary. [Images](image-references.md) do not yet establish transient toast or
Undo appearance. Do not trigger a school-data mutation merely to manufacture a screenshot.
Check repeated activation, success/failure copy, retry, announcements, long text, focus, and dismissal.
