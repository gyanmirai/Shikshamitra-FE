---
name: ecc-fe-security-review
description: "Use for defensive review of frontend authentication, permission guards, tenant switching, sensitive data handling and API client changes."
license: MIT
metadata:
  origin: ECC
  upstream-commit: 88e768f5966094ce7ee163d205ce61c0a566ae31
---

# ECC frontend security review

Read AGENTS.md and the canonical backend permission-consistency standard routed there. Apply the relevant module and finance rules. This checklist supplements the existing Security Regression workflow.

- Verify access controls against backend permission identifiers and contracts. Treat client-side visibility as a usability layer; server permission and UserScope enforcement must be verified separately.
- Trace NextAuth and RTK Query token handling, route/menu/action guards, error states and tenant changes. Check that stale cache entries cannot expose another tenant's data.
- Review user-controlled content, URLs, file uploads and rendering for unsafe HTML, redirects or excessive data exposure. Confirm server-side validation and appropriate session/CSRF handling wherever applicable.
- Check changed configuration, logs, state, reports, screenshots and browser artifacts for credentials and personal information. Report locations and categories only; redact values.
- Use existing permission and tenant regression tests with authorized isolated fixtures. Verify the appropriate unauthenticated, forbidden, scoped and permitted outcomes. Report gaps in backend evidence separately.
- Keep certificate, token, permission and deployment policies governed by existing project standards. Review dependencies using the existing lockfile and configured tools; remediation requires evidence and task scope.

## Upstream

Adapted for ShikshaMitra from [skills/security-review/SKILL.md](https://github.com/affaan-m/ECC/blob/88e768f5966094ce7ee163d205ce61c0a566ae31/skills/security-review/SKILL.md). See [ECC license](../ECC-LICENSE.txt). Repository guidance and existing project skills take precedence over upstream examples.
