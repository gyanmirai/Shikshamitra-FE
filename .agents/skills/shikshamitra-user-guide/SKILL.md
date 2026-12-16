---
name: shikshamitra-user-guide
description: Use when reviewing a ShikshaMitra change for user-guide impact, updating instructions for a module or action, or rebuilding the branded HTML guide after a change to its content or template.
---

# Maintain the ShikshaMitra user guide

Use `references/content/*.json` for verified user instructions and `assets/documentation.html` for the approved document layout.
Run the local impact check below to identify potentially affected actions.

When starting a user-facing module or submodule, register its menu entry and corresponding authenticated App Router page. The guide build adds an **App navigation** section from these sources, including modules that do not yet have task guides. In the feature change, add or update the module JSON with verified tasks, fields, statuses and next steps as each workflow is implemented.

## Review a change

1. Inspect the full base-to-head diff. Run `node .agents/skills/shikshamitra-user-guide/scripts/user-guide.mjs check <base> [head]` from the frontend root to find likely affected actions. Read the module's `routes.md` and `workflows.md`, then trace the changed screen, labels, and permission checks. Verify server-owned behavior against the backend module product docs or implementation when available.
2. Update instructions when users see a different menu, fields, constraints, permissions, steps, result, or recovery path. A source-file match signals review. If behavior stays the same, record why the guide needs no edit. Flag backend behavior or a role that cannot be verified for follow-up.
3. Amend the affected module JSON. Each module has an `id`, `title`, and `submodules`. Use `areas` and the submodule's `area` ID to mirror the main app navigation. Add a `folder` for nested menus such as Settings. An action needs `id`, `title`, `location`, `access`, `steps`, `result`, and `sources`. Add `help` for a verified recovery path. Keep IDs stable across title changes. A source ending in `/` matches a frontend directory and other sources match exact repo-relative paths.
4. Write one set of steps per action using current app labels. Cover bulk actions, imports, exports, and approval paths where relevant. When a screen shows status labels that guide a decision, add a `statusGuide` with a `title` and `entries` containing `label`, `meaning`, and `next`. Verify when each label appears and give the next action. For a status that requires no further action, say what the user can safely leave as-is. Keep tables with the procedure that uses the statuses and link the implementation in `sources`. For a module without entries yet, add only verified actions and keep its coverage status clear in the review summary.
5. Add a `fieldGuide` where users make decisions about form fields or filters. Give it a `title` and `entries` with `label`, `purpose`, `requirement`, and `details`. For configurable fields, explain where staff can review the applicable rules. An `example` gives a synthetic scenario with `title`, `scenario`, `steps`, and `result`.
6. For visual walkthroughs, capture the current app component with synthetic records. Place its PNG in `assets/screenshots/` and set `walkthrough` on the procedure with `image`, `alt`, `title`, and ordered `callouts` containing percentage positions `x`, `y` and a `label`. Include the original fixture or component in `sources`. A topic may also contain `faq` entries with `id`, `question`, `answer`, and `related` procedure IDs in `topic-id--action-id` format.

## Build and verify

Run from `Shikshamitra-FE` with the project dependencies and Playwright Chromium installed. Run `npx playwright install chromium` if needed. Set `USER_GUIDE_BROWSER_CHANNEL` to `msedge` to use an installed Microsoft Edge.

```sh
node --test .agents/skills/shikshamitra-user-guide/scripts/user-guide.test.mjs
node .agents/skills/shikshamitra-user-guide/scripts/user-guide.mjs build output/documentation.html
```

The build writes one offline HTML guide with all module chapters. It checks the contents page numbers against a temporary A4 print. Readers can use **Print / Save as PDF** in the guide for a printable copy. Review navigation, search, narrow-screen layout, and print output for design changes. Use the existing module-docs skill and validators when editing the developer docs that support the guide.

Deployment packages the web guide directly in the standalone app without running the separate guide review or print checks.
The web guide has linked contents without print page numbers.
If rendering fails, deployment continues and the guide may be unavailable.
To reproduce the deployed version locally, run `node .agents/skills/shikshamitra-user-guide/scripts/user-guide.mjs web public/documentation.html` before starting Next.js.
Readers can open `/documentation.html` without signing in.
Keep generated copies out of Git and review rewritten procedures in the normal repository review flow.
