---
module: institute-setup
domain: routes
content_type: Reference
status: canonical
updated_on: 2026-12-13
owner: frontend-team
audience: humans-and-agents
---

# School Identity routes

TL;DR: `/setting/school-identity` appears directly after Academic Setup in Institute Setup. Its screen enforces the exact View grant independently of navigation visibility.

| Entry | Behavior |
| --- | --- |
| Institute Setup menu | School defaults tab |
| Academic hierarchy board action | Override tab with `academicYearId` and `boardId` |
| Academic hierarchy medium action | Adds `mediumId` |
| Basic Information assets area | Opens the common identity editor route |

Navigation visibility is `ShikshaMitra.Module.InstituteSetup.SchoolIdentity`. Actions are `InstituteSetup.SchoolIdentity.View`, `ManageDefaults`, `ManageOverrides`, and `AccessSignature`. The existing permission editor keeps its View/Add/Delete controls; Add groups the three existing management/signature capabilities and Delete remains unavailable.

The authenticated shell remains mounted through loading and failure. The route uses a Suspense boundary for URL context. Screen state is owned by `src/screens/setting/school-identity/hooks/use-school-identity.ts`; contextual editing and confirmations are in `components/identity-workspace.tsx`.

## Academic Setup

The management route at `/setting/academic-setup` requires `InstituteSetup.AcademicSetup.View` before mounting the workspace or requesting year and hierarchy data.
Institute Setup and Academic Setup navigation visibility remain separate from the action grant.
The management workspace and the first-login Academic structure dialog offer academic year and education board creation with `InstituteSetup.AcademicSetup.Add`, including empty-state actions.
Editing an academic year requires `InstituteSetup.AcademicSetup.Edit`.
The first-login wizard opens its Academic structure dialog through the [initial setup workflow](../initial-setup/workflows.md).

## Reports

`/setting/reports` is a direct Institute Setup navigation item. `instituteSetupPaths.reports` and `instituteSetupPermissions.reports` own its route and exact `InstituteSetup.Reports.View` gate. Navigation visibility uses the independent `ShikshaMitra.Module.InstituteSetup.Reports` flag. `InstituteSetup.Reports.Add` controls manual generation, regeneration and AI planning/export. The user/role permission matrix maps only catalogue-defined View/Add actions; Edit/Delete remain unavailable.

The route layout uses `StudentPermissionGuard`; the screen also gates its data queries and actions using initialized effective permissions.

## School Documents

`/setting/school-documents` appears immediately after School Identity. Its visibility grant is `ShikshaMitra.Module.InstituteSetup.SchoolDocuments`; the screen independently requires `InstituteSetup.SchoolDocuments.View`. Existing compact View/Add/Delete controls map to exact server actions. Add enables creation/editing; Delete enables record deletion and removal of saved attachments. View permits preview/download.

The authenticated App Router entry wraps the screen in Suspense. `search`, `category`, `page`, `size` and `sort` query parameters retain list context across dialogs and browser navigation. Documents are school-wide and do not follow the shell's academic year, board or medium selection.

## School Shifts

School Shifts uses the `/setting/shift-management` route.
The route requires `InstituteSetup.ShiftManagement.View` before loading the shift catalogue.
The screen checks `InstituteSetup.ShiftManagement.Add`, `InstituteSetup.ShiftManagement.Edit`, and `InstituteSetup.ShiftManagement.Delete` independently.
The navigation visibility grant is `ShikshaMitra.Module.InstituteSetup.ShiftManagement`.
School shift actions and HR work shift actions use separate grants.

## Rooms

The `/setting/room` management route requires exact `ShikshaMitra.Module.InstituteSetup.RoomManagement.Room.View` before mounting the workspace and requesting the list.
The same permission group uses Add for creating and editing rooms and Delete for removing them.
Users with only View can browse and filter rooms.
Building and room-type catalogue reads keep their existing endpoint permissions.
