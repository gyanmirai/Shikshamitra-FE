---
name: ecc-fe-e2e-testing
description: "Use when writing, reviewing, or debugging ShikshaMitra Playwright tests and browser regression evidence."
license: MIT
metadata:
  origin: ECC
  upstream-commit: 88e768f5966094ce7ee163d205ce61c0a566ae31
---

# ECC Playwright regression testing

Follow the repository AGENTS.md, existing Playwright configuration, module testing documentation and test catalogue. Superpowers owns the debugging and verification workflow. Use task cleanup guidance for generated output.

- Verify the effective test origin, tenant, identity, data and external service isolation before state-changing scenarios. Use authorized isolated test resources and synthetic school records. Keep real payments and notifications out of fixtures.
- Reuse existing `e2e/` fixtures, authentication helpers, page objects and project-specific test scripts. For Academic work, follow the catalogue-first workflow in AGENTS.md.
- Prefer locators by role and accessible name. Use stable test IDs where necessary. Assert user-visible behavior and observable outcomes, including the persisted result when relevant.
- Avoid arbitrary delays and global network-idle waits. Register response waits before triggering the request and wait for the specific UI or API outcome. Diagnose timing failures with focused repeated runs; do not weaken assertions or skip failing tests without the project's tracked reason.
- Cover the appropriate success, validation, empty/error, permission and tenant-switch cases for the affected workflow. For finance or other sensitive flows, follow the applicable domain guidance and verify isolation before mutations.
- Use existing pinned Playwright scripts, focused spec selection and actual exit status. Keep captures local and protect authentication state and school/student information. Follow the cleanup skill and preserve only approved evidence.
- Follow AGENTS.md for the final in-app-browser confirmation after automated checks when browser validation is requested. Preserve existing CI triggers and deployment rules.

## Upstream

Adapted for ShikshaMitra from [skills/e2e-testing/SKILL.md](https://github.com/affaan-m/ECC/blob/88e768f5966094ce7ee163d205ce61c0a566ae31/skills/e2e-testing/SKILL.md). See [ECC license](../ECC-LICENSE.txt). Repository guidance and existing project skills take precedence over upstream examples.
