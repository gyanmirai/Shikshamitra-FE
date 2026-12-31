# Agent / contributor guide

ShikshaMitra frontend is a multi-tenant school operating UI built with Next.js, React, TypeScript, Redux Toolkit Query, and MUI.

## Secure development

Before planning, implementing, or reviewing application code, read and apply the [Shikshamitra secure development skill](.agents/skills/shikshamitra-secure-development/SKILL.md) and follow its verification guidance before handoff. Apply it alongside the applicable repository-local security review skills, canonical module contracts, and existing contributor rules.

## Superpowers integration

Use the installed Superpowers skills for applicable planning, debugging, implementation, review, and verification.
Within project guidance, this guide, applicable nested `AGENTS.md` files, and `DESIGN.md` take precedence over generic Superpowers procedures and examples.

- Before frontend planning or changes, read the applicable `DESIGN.md` sections and use the project skills required below. `DESIGN.md` is the canonical interface contract; a brainstorm, generated mockup, or Superpowers example cannot override it.
- Trace the existing frontend/backend flow and affected module documentation before proposing implementation. Resolve unclear workflow, money, permission, or business rules with the user before changing that behavior.
- Carry the applicable design rules, project skill references, API contracts, permissions, and validation commands into implementation plans, delegated task prompts, and review checklists. Review design compliance as well as functional correctness.
- Keep temporary designs and implementation plans in the conversation or session artifacts. Do not use Superpowers' default `docs/superpowers/` location or commit temporary plans into maintained module documentation. Follow this guide's documentation practice for durable changes.
- Preserve unrelated local changes and existing implementation. Do not delete existing code to retrofit a test-first workflow. Follow the existing Git hygiene, worktree tooling, publishing approval, and main-only GitHub Actions rules.
- Run the relevant local checks, including `npm run ts` for TypeScript changes and focused tests where applicable. Follow the in-app browser requirement below when browser validation is part of the task. Report source checks, automated tests, browser results, and unverified states separately; Superpowers review alone is not proof of completion.

## ECC integration

Use these repository-local adaptations of ECC (Everything Claude Code) as supplemental guidance for the relevant task. Existing ShikshaMitra rules, nested `AGENTS.md` files, `DESIGN.md`, module documentation, and installed Superpowers and frontend skills take precedence. The ECC review and verification checklist fits within the existing Superpowers workflow.

| Task | Local ECC skill |
| --- | --- |
| Playwright and browser regression testing | [ECC E2E testing](.agents/skills/ecc-fe-e2e-testing/SKILL.md) |
| React and RTK Query component tests | [ECC React testing](.agents/skills/ecc-fe-react-testing/SKILL.md) |
| Frontend security and permission review | [ECC security review](.agents/skills/ecc-fe-security-review/SKILL.md) |
| Code review and verification | [ECC review and verification](.agents/skills/ecc-fe-review-verification/SKILL.md) |

For API contract design, follow the [backend ECC API design skill](../Shikshamitra-BE/.agents/skills/ecc-be-api-design/SKILL.md) alongside the owning backend documentation when that repository is available. These skills contain reviewed local adaptations with pinned upstream sources. Keep automatic hooks, external MCP servers, and global ECC configuration outside this integration.

## Publishing approval

Commits and feature-branch pushes for authorized work do not require a separate permission request.
Always obtain explicit user approval before merging a pull request into `main`.
Approval to push is not approval to merge; do not bypass this requirement with a direct push to `main`.
Approval applies only to the specific pull requests and scope the user approved.

## Pull request titles

Use `[Module] [Type] Short action summary` for every PR, including drafts.
Check the title against the final diff before opening the PR and again if the scope changes.

- Use the owning module, such as `[HR]`, `[Finance]` or `[Transport]`, based on the behavior changed.
- Name both modules when they share the change, as in `[HR + Finance]`.
- Use `[All]` for product changes shared across the application and `[General]` for repository-wide tooling, CI or maintenance.
- Choose one primary type.
  Use `[Feature]` to add a capability, `[Fix]` to correct a defect or `[Enhancement]` to improve existing behavior, performance or maintainability.
- Start the summary with a verb and replace any old prefix instead of stacking labels.

Examples include `[HR] [Fix] Keep leave tabs visible`, `[Finance] [Feature] Add fee refunds` and `[All] [Enhancement] Speed up school sign-in`.

### GitHub Actions run titles

For an approved merge to `main`, use the final PR title as the merge or squash commit subject and retain the PR number once, as in `[HR] [Fix] Keep leave tabs visible (#1892)`.
If the merge tool takes a commit title, set it explicitly.
Where rebase merging is enabled, check the final commit subject before merging.
The [Actions run name](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#run-name) for a push comes from the commit on `main`.
Renaming the PR later leaves existing runs unchanged.

## GitHub Actions policy

GitHub Actions jobs must run only for `refs/heads/main` to conserve credits.
Pushes to `main` only build the app.
Staging deployment requires a manual run of `.github/workflows/deploy.yml` on `main`.
Do not add pull-request, feature-branch, tag, scheduled, or other manual-dispatch triggers.
Every job, including reusable workflow callers and called jobs, must have `if: github.ref == 'refs/heads/main'` to reject calls from every other ref.
Keep optional validation workflows reusable-only; do not add standalone triggers.
Run the type, test, documentation and security checks locally before merging feature work; the deployment workflow does not run them.
Do not restore PR build requirements or broaden workflow triggers without explicit user authorization.

## Start here

Before changing permissions, navigation guards, identity, scope, or security-related seeders, read [the canonical backend security standard](https://github.com/gyanmirai/Shikshamitra-BE/blob/main/docs/common/security/permission-consistency.md).
Follow its mandatory checklist and [frontend Security documentation](docs/security/README.md).
Run the Security Regression checks locally before merge.
Review incidental permission changes and reverts explicitly.
For the security-permission-consistency release, preserve the existing Role and User UI, including separate Module Permission and Set Module Visibility dialogs.
Do not reintroduce the catalogue-editor redesign without explicit approval.
The user's September 17 correction makes the deployed staging UI and grouped behavior the reference, including expandable navigation groups and compact View/Add/Delete controls.
Keep the existing Accounts Settings action exceptions and the staging Student action bundles.
The user approved Statutory Schemes View/Edit/Delete controls within the same layout, with Edit grouping its four existing write permissions and Revoke All clearing every eligible direct grant for that feature.
Keep unavailable server actions disabled; never invent a Delete grant or deletion operation.
Do not expose individual backend actions as additional tiles or add a catalogue search/review interface.
Keep backend permission identifiers and enforcement unchanged.
Preserve drafts, direct-versus-inherited grant semantics, and verified changed-only saves through the shared permission form.
Expanding a group must never change permission grants, and bulk controls must include collapsed descendants.

1. [DESIGN.md](DESIGN.md) is the canonical frontend interface contract.
2. [docs/README.md](docs/README.md) is the frontend documentation map.
3. [docs/module-docs-standard.md](docs/module-docs-standard.md) is the frontend module docs standard.
4. Run commands from the `Shikshamitra-FE` repo root.
5. If you opened `C:\Repo\ShikshaMitra`, move into `C:\Repo\ShikshaMitra\Shikshamitra-FE` before using git.

Before adding or changing a frontend route, screen, API workflow, or shared component, read the applicable section of `DESIGN.md`.
Before creating, updating, or reviewing a frontend screen or UI surface, use
`.agents/skills/shikshamitra-fe-patterns/SKILL.md`. Read only the references routed for the affected
surface; do not load every UI rulebook by default. Inspect the current shared-component API and a
comparable live screen before implementation.
For header, table, form-dialog, drawer, confirmation, or read-only detail consistency, also use
`.agents/skills/shikshamitra-ui-consistency/SKILL.md`. It routes the implementation rules and
reference-image slots for these surfaces. Missing images do not block written-rule implementation;
report image matching as unverified until the images are attached and inspected.
Configure new module and feature paths in `src/constants/` first, then add the App Router entry under `src/app/` and the owning screen under `src/screens/`.
Use the existing shared component or MUI component before creating a local primitive, use theme palette tokens instead of hardcoded colors, and serialize date-time payloads as `DateTimeOffset`-compatible ISO 8601 values.
When no suitable project component exists, consult [Minimal UI components](https://minimals.cc/components) and adapt the pattern to this repository’s theme, accessibility, routing, and state rules.

## Performance

Before planning, implementing, or reviewing a change that affects routes, rendering, data fetching, caching, bundles, or responsiveness, read and apply the [frontend performance skill](.agents/skills/shikshamitra-performance/SKILL.md).

## Finance work (mandatory)

Before planning, implementing, reviewing, or testing any Finance UI/client behavior—or any Student, Admission, Transport, Hostel, Library, HR/Payroll, Dashboard, Notification, or Report change that creates, changes, settles, reverses, exports, or displays money—read **[the Finance Engineering Constitution](../Shikshamitra-BE/docs/modules/finance/references/constitution.md)**. Backend permission constants and contracts are the security and behavior source of truth; frontend menu, route, page, action, and API guards must match them exactly. Existing aliases or mismatches are migration debt, not a precedent to copy.

## Repository layout

| Area                    | Path                            |
| ----------------------- | ------------------------------- |
| App routes and screens  | `src/screens/`                  |
| Redux and API clients   | `src/redux/`                    |
| Shared UI and utilities | `src/components/`, `src/utils/` |
| Interface design        | `DESIGN.md`                     |
| E2E tests               | `e2e/`                          |
| Module docs             | `docs/<module>/`                |
| Docs validators         | `scripts/docs/`                 |

## Commands

```bash
npm run dev
npm run ts
npm run build
npm run docs:check
npm run docs:hr:check
```

Use focused unit, lint, and E2E commands when the touched module already has them.

## Academic Playwright workflow

When creating or updating Academic module automation:

1. Read `docs/testing/module-inventory.json`.
2. Read `tests/catalog/academic.yaml`.
3. Update the catalogue before adding or changing tests.
4. Run focused Academic commands first, such as `npm run test:e2e:academic:smoke -- --list`.
5. Classify failures with `docs/testing/BUG_CLASSIFICATION_POLICY.md`.
6. Generate reports with `npm run test:e2e:all-reports`.
7. Never weaken assertions, skip tests without a tracked reason, update snapshots automatically, or expose secrets.

## Documentation practice

- For user-facing guide creation, updates, or documentation impact reviews, use the [ERP Documentation Guardian](.agents/skills/erp-documentation-guardian/SKILL.md).
- When implementing a new module or user-facing workflow, review the user guide in the same change. The guide build picks up registered menu pages automatically. Add verified steps and statuses to the owning guide chapter.
- Frontend docs own routes, screen folders, client wiring, cache behavior, browser workflows, and frontend validation.
- Backend docs own product rules, endpoint contracts, permissions, domain invariants, errors, and data integrity.
- Link backend docs instead of copying backend behavior.
- Each documented frontend module keeps five active pages: `README.md`, `routes.md`, `clients.md`, `workflows.md`, and `testing.md`.
- Use `references/` only for active deep notes that are too detailed for the five active pages.
- Do not add placeholder reference pages, generated exports, old plans, or phase notes.
- Keep one page to one job.
- Prefer compact tables over long prose.
- Mark partial or inactive routes clearly.

## Git hygiene

- Check state with `git status --short --branch` before editing.
- Do not revert user changes unless explicitly asked.
- Keep generated Playwright, build, auth, and local tool artifacts out of commits.
- Prove ignore behavior with `git check-ignore -v <path>` when artifact hygiene is part of the task.
- Run `git diff --check` before handoff.

## Definition of done

- The change follows existing route, client, and component patterns.
- The relevant docs and source paths agree.
- The focused validation commands pass or the remaining blocker is stated.
- When browser validation is part of the task, automated checks may run first, but the final browser smoke test must be performed in the Codex in-app browser with `browser:control-in-app-browser` unless the user explicitly requests another browser.
- The final diff contains only intentional source, docs, workflow, or test changes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
