# Quality gate and impact report

## Mandatory checks (mark PASS, FAIL, NOT RUN or N/A with reason)
- Change scope and baseline reviewed; unrelated developer edits preserved.
- User impact assessed across available platforms, shared components and dependent modules.
- All applicable guide-template sections covered with actionable instructions.
- UI labels, routes, field rules, permissions, workflow transitions, statuses and examples match verified implementation.
- Relevant setup, help center, contextual help, FAQs, screenshots, videos, translations and release notes checked for stale content.
- Screenshots are accurate, sanitized, accessible and linked; missing required assets explicitly tracked.
- No private data, invented behavior, misleading claims, broken references or duplicated canonical guides.
- Documentation build/lint/link checks and relevant tests executed where available, with actual results recorded.
- Runtime verification distinguished from static inspection; unresolved coverage gaps recorded.

## Release readiness
PASS: all applicable mandatory checks passed and no material uncertainty remains. NO_IMPACT is acceptable only with evidence and no outstanding impact gaps. PARTIAL: useful work completed but nontrivial checks or assets remain. BLOCKED: required behavior or documentation cannot be established, material contradictions remain, or mandatory checks fail. The skill reports readiness; actual enforcement requires repository review/CI policy. Never claim a merge is blocked unless configured enforcement confirms it.

## Output report
```
Documentation Guardian Report
Scope: <module / change / platform / baseline>
Impact: CREATE | UPDATE | RETIRE | NO_IMPACT | BLOCKED (per affected surface)
Readiness: PASS | PARTIAL | BLOCKED

Impact matrix:
Surface / user role | behavior change | action | evidence (path/symbol/test) | documentation path

Files created/updated/retired: <actual paths or none>
No-impact justification: <evidence, where applicable>
Quality checks: <check, status, command/result where applicable>
Unverified items / missing assets / translation gaps: <details or none>
User-facing summary: <what users now need to know>
Next required action: <specific action or none>
```
