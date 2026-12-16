---
name: erp-documentation-guardian
description: Use when creating, updating, or auditing ShikshaMitra user documentation, or assessing whether a product change affects published instructions.
---

# ERP Documentation Guardian

## Mission
Keep ShikshaMitra user guidance in step with shipped behavior. Help school staff, administrators, teachers, parents, and students complete their tasks independently.

## Where to make changes

- For the combined HTML user guide, follow the [ShikshaMitra User Guide skill](../shikshamitra-user-guide/SKILL.md). Update the relevant module JSON in `references/content/` within that skill. Use `statusGuide` to explain exact status labels, when they appear, and what to do next. Rebuild the guide to refresh the contents page numbers for print.
- Start the user guide review when implementing a module. Its navigation appears automatically after the frontend menu entry and page are connected. Write or update the relevant procedures in the same change as the verified user workflow.
- For developer documentation used as evidence, follow the [ShikshaMitra Module Docs skill](../shikshamitra-module-docs/SKILL.md). Use the frontend for routes and screen behavior, and the owning backend source for business rules and permissions.
- Use the [guide template](references/user-guide-template.md) as a coverage checklist within the existing format. Use the [quality gate](references/quality-gate.md) when validating the changes or reporting a documentation audit.

## Non-negotiable rules
- Inspect actual implementation and existing documentation before authoring. Never invent routes, UI labels, screenshots, permissions, defaults, validations, workflow transitions or results.
- Assess the change in scope, including bug fixes, refactors, or backend changes that can affect user instructions. Edit the affected documentation and explain any no-impact decision.
- Respect repository instructions, user scope and established documentation format. Do not revert unrelated work, commit, push, publish or modify production without authorization. Do not alter application behavior to match documentation.
- Use synthetic data in examples and screenshots. Never expose student records, credentials, tokens, contact details or tenant-specific private information. Do not run destructive operations for verification.
- Write for nontechnical users: clear English, task-oriented headings, numbered actions, exact UI labels and expected outcomes. Preserve supported translations; flag stale translations rather than fabricate them.
- Keep user guides separate from developer/API documentation. Link related content instead of duplicating common instructions.

## Execution protocol

### 1. Discover scope and baseline
Read the applicable `AGENTS.md` and locate the existing guides and related help. Search by module, screen label, route, component, and permission. For change reviews, check the staged, unstaged, and relevant untracked files. Use the verified PR base and merge-base diff when applicable. Inspect frontend, backend, and mobile sources when they own behavior in scope, and flag material gaps in available evidence. For standalone audits, inspect the requested module directly.

### 2. Trace behavior and impact
Compare before/after behavior. Inspect routes, menus, components, labels, forms, validators, API contracts, application services, domain rules, permission checks, feature flags, tenant settings, localization, tests and affected consumers as applicable. Trace shared component changes and upstream/downstream workflows. Check role, academic year, board, medium, class, tenant and platform variations where relevant. Identify changes to calculations, deadlines, notifications, defaults, data visibility, exports, error handling, state transitions and side effects. Tests support expected behavior but do not prove runtime verification.

Classify each affected surface:
- CREATE: missing guide for a new or existing user-facing capability.
- UPDATE: existing guide is incomplete or inaccurate after change.
- RETIRE: removed behavior, obsolete instructions or links; follow archive/redirect conventions.
- NO_IMPACT: demonstrably unchanged user-facing behavior and instructions, with evidence.
- BLOCKED: material behavior cannot be verified, or required source/assets are inaccessible.
A bug fix may restore already documented behavior: verify and record NO_IMPACT if appropriate. An API or schema change is not automatically internal-only. Consider partial rollout and migration requirements.

### 3. Plan minimal changes
Map impacted user tasks to canonical documents and related surfaces (page help, setup, FAQ, role guide, mobile, screenshots, translations, release notes, search index). Preserve stable IDs and links. Follow current format; if none exists, propose a module/page/task hierarchy and use the reference template. Do not create a new documentation platform or duplicate existing content without approval. For new documentation use stable keys such as `student.admissions.pipeline` only if compatible with local conventions. For ambiguous behavior use a clearly marked verification gap in the report, not a fabricated published instruction.

### 4. Create or update
Read `references/user-guide-template.md` for required coverage and `references/quality-gate.md` for acceptance criteria. Use progressive disclosure: overview, common tasks, detailed rules, troubleshooting. Explain the purpose, prerequisites, access, actions, expected results and recovery for every supported operation. Include negative paths and consequences for destructive, irreversible or financial actions. Describe configurable flows as configurable; never assume every tenant uses the same setup. Update shared guides once and link from consumers. Update release notes only when relevant and supported by repo conventions.

Screenshots: prefer actual sanitized captures from a permitted test/demo environment when tools are available; use exact viewport and theme where relevant, numbered callouts, alt text and captions. Reuse valid captures; replace stale ones. If capture is unavailable, do not generate fake product screenshots or broken image links; record required asset and status. Diagrams must reflect verified transitions and alternatives. Videos are optional unless required by the existing guide; flag stale videos and supply a verified script if helpful.

### 5. Validate
Compare every changed instruction with code, tests and available UI. Verify navigation, terminology, role permissions, status meanings, rules, examples and cross-links. Run repository-provided docs build, lint, link/asset checks and relevant safe tests when available. Do not claim a check passed unless executed successfully. Inspect final diff for unrelated changes, private data, stale screenshots, invalid links and contradictions. If unable to verify a material item, report BLOCKED or PARTIAL; distinguish static review from runtime verification.

### 6. Report and gate
Summarize the affected guides, evidence, validation results, and remaining gaps. Use the full [impact report](references/quality-gate.md) for audits or review handoffs that need a coverage record. Explain a no-impact finding when applicable. For a review-only request, return findings.
