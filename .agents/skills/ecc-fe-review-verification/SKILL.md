---
name: ecc-fe-review-verification
description: "Use for code-review findings and focused validation of substantial frontend changes, especially before handoff or PR review."
license: MIT
metadata:
  origin: ECC
  upstream-commit: 88e768f5966094ce7ee163d205ce61c0a566ae31
---

# ECC frontend review and verification

Use this as a checklist within the existing Superpowers review and verification process. Follow AGENTS.md, DESIGN.md, the applicable module docs, frontend patterns and performance skill.

## Review

- Inspect the diff within the requested scope and follow the changed route, screen, component and RTK Query calls to their contracts. Read surrounding code, callers, test coverage and existing shared components.
- Check correct user-visible state, permissions, tenant switching, data/cache invalidation, compatibility, error handling, accessibility and rendering cost. For API changes, consult the backend interface and the sibling backend ECC API design skill.
- Report actionable findings with file and line, concrete input/state and consequence. Check existing guards and tests before assigning severity. Consolidate duplicates and distinguish confirmed regressions from open questions. A review with no findings is valid.
- Use the frontend security review skill for sensitive changes.

## Verification

- Use the repository-pinned toolchain and existing scripts. Select applicable checks such as `npm run ts`, focused lint, Vitest, Playwright, docs checks and build. Follow required checks in AGENTS.md and existing Superpowers verification guidance.
- Record command, exit status, failed or skipped checks, and evidence. Separate pre-existing failures when supported by evidence. Follow applicable coverage targets and performance requirements from the project.
- Review the final diff and run `git diff --check`. Preserve unrelated edits, use task cleanup for generated output, and follow the in-app-browser requirement when applicable. Existing publishing and GitHub Actions rules govern release work.

## Upstream

Adapted for ShikshaMitra from [agents/code-reviewer.md](https://github.com/affaan-m/ECC/blob/88e768f5966094ce7ee163d205ce61c0a566ae31/agents/code-reviewer.md) and [skills/verification-loop/SKILL.md](https://github.com/affaan-m/ECC/blob/88e768f5966094ce7ee163d205ce61c0a566ae31/skills/verification-loop/SKILL.md). See [ECC license](../ECC-LICENSE.txt). Repository guidance and existing project skills take precedence over upstream examples.
