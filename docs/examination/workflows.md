---
module: examination
domain: workflows
content_type: How-to
status: canonical
updated_on: 2026-12-18
owner: frontend-team
audience: humans-and-agents
---

# Trace guided examination seating

TL;DR: users see one list record per exam, group every subject into plans, configure and validate each plan, then publish all examination seating once.

| Phase         | User decision                                                                                                  | UI behavior                                                                                                                                                                                                                                           |
| ------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plan subjects | Open an existing plan directly with **Edit seating**, or select one or many unassigned subjects for a new plan | Shows exam-wide subject coverage and plan readiness; drafts can be regrouped, deleted when empty, or fully reset. When every subject is ready, the primary action becomes **Review examination & publish**, even when a plan was previously selected. |
| Configure     | Select rooms and allocation rules                                                                              | Shows assigned divisions and selected capacity, generates a reversible server preview, and keeps incomplete proposals on Configure. |
| Review plan   | Inspect each proposed room and seat                                                                            | Applies and validates the proposal; warnings use the shared toast. **Save plan & return to list** returns to the seating table after validation.                                                                                                      |
| Publish exam  | Approve the complete examination                                                                               | Shows warnings in one expandable list and requires acknowledgement. Successful publication returns to the seating table.                                                                                                                              |

The list never flattens an exam into repeated session rows.
It shows subject coverage and plan-group count on focused phone cards and the full configurable table on larger screens.
The list stores the selected class and exam-status filter in URL query parameters. Opening setup, returning through its header, saving a validated plan, and publishing preserve that list context. A class outside the current academic context falls back to the first available class.
Subjects already owned by a plan are excluded from the creation picker.
The workspace uses full-width section cards, compact controls and section info icons. Readiness counts, selected room capacity and blocking errors remain visible.
Room and allocation-rule changes generate an automatic preview without locking the form or showing the stepper's saving overlay.
Turn off **Mix divisions** to follow the room assignments saved during exam creation. The room choices show their assigned divisions, and the preview explains any unallocated students. Saved rules are restored when reopening the plan. Choose **Review automatic seating** after the preview is complete.
The preview section owns its loading and retry state; continuation waits for a proposal matching the current selection.
Room layout and proposal requests start independently, and older proposal responses cannot replace the current selection.
Classroom rendering, the manual editor, and the published viewer load on demand with skeletons inside their owning regions.
Draft saves, applying assignments, validation, and publication retain the blocking workflow state.
First-use and filtered empty states explain why no plans are visible and provide the next useful action.
Draft reset removes only seating plans and seat assignments; examination schedules and subjects remain intact.
Changing the subjects of a populated draft plan clearly warns that its existing seats will be cleared.

When legacy data contains per-plan `Published` flags but no examination publication record, the guided workflow presents those complete plans as `Ready` and keeps the examination draft controls available. Only examination-wide publication makes the workspace read-only.
Draft exam actions use **Manage plans**. Published exam actions use **View seating** and open the final room seating without rendering the four workflow steps.
The published viewer lets users switch plan groups and rooms, inspect every final student assignment, and does not expose edit, reset, regroup, or repeat-publish controls.
Manual allocation uses Room studio: an unassigned-student tray with search and an All students view, alongside a physical bench preview. The preview preserves uneven columns and saved seat numbers, provides zoom controls and seat menus, and uses the existing drag sensors and draft actions for placement, moving, swapping, removal and Undo/Redo. Reserved, disabled and overlapping-plan seats remain protected. Published room seating uses the same physical bench design in read-only mode, including combined simultaneous-plan occupants and zoom controls. Automatic previews retain their existing canvas.
Publishing currently approves the plan but does not claim that student or parent messages were delivered.

## Check exam progress before generating results

In **Result Creation**, select the class, division, month, and exam, then open **Exam Progress**. Review the required and entered marks, recorded absences, medical or exempt entries, missing marks, pending review, and workflow status by subject. The totals count entries across subjects.

With Marks Entry access, select **Open** in the **Marks Entry** column to go to that subject and exam in the selected academic scope.

## Configure a class report card template

Open **Academics → Examination → Settings → Report Card Templates**. Choose a class if you want to work with a different class from the one selected automatically. Choose **Add group** or use **Edit** in a group row. In the dialog, name the group, select and order its subjects, then choose **Submit** to save it to the class draft. To remove a group, choose **Remove** in its row and confirm.

The table’s **Status** column shows each group’s state. New groups show **Draft**, edited groups show **Changes pending**, and groups that match the published template show **Published**. When the saved draft is ready, choose **Publish template** in the table’s **Actions** column and confirm. This publishes the entire template for the selected class. Choose **Publish without groups** to show each subject individually. Previously published report cards retain their saved format.

## Preview and publish a report card

In **Result Creation**, select **Report card demo** to preview a synthetic Class 9 term result. The demo includes a composite Science row, grades, and remarks, and can be printed.

For an existing student result, open the student's **View** action and select **Report card**. Add optional remarks and select **Refresh preview** to review the updated card. If someone activates a new template while you review, refresh again before publishing. Your remarks stay in the form. Staff with publishing access can select **Publish report card** once the underlying result and paper entries are ready. Later previews and mobile downloads use the saved card. [Report card API](../../../Shikshamitra-BE/docs/modules/examination/api.md#report-card-pilot)
