---
name: ecc-fe-react-testing
description: "Use when writing or reviewing Vitest tests for React screens, components, hooks, or RTK Query client behavior."
license: MIT
metadata:
  origin: ECC
  upstream-commit: 88e768f5966094ce7ee163d205ce61c0a566ae31
---

# ECC React testing

Use the existing Vitest setup, React Testing Library, MSW and project test utilities. Follow AGENTS.md, relevant frontend patterns and Superpowers testing guidance.

- Test visible behavior and observable side effects. Render with the same relevant providers (Redux, theme, router or session) using the project's existing test helpers.
- Prefer role and label queries, followed by semantic queries and stable test IDs. Use `getBy` for present elements, `queryBy` for absence and `findBy` for asynchronous appearance.
- Await `userEvent` interactions. Use `waitFor` for observable asynchronous effects and avoid fixed sleeps or assertions about internal React state.
- Mock requests at the network boundary with existing MSW handlers when exercising RTK Query. Reset per-test handlers and surface unexpected requests. Reuse configured setup and test data; use synthetic records.
- Check meaningful success, loading, empty, validation and error states, relevant permissions and accessible labels. Use Playwright for real browser behavior, layout or complete cross-layer workflows.
- Add focused tests for the affected behavior using the existing `npm run test` script and `npm run ts` where relevant. Apply coverage requirements already defined by the repository. Avoid introducing an additional test runner or assertion dependency.

## Upstream

Adapted for ShikshaMitra from [skills/react-testing/SKILL.md](https://github.com/affaan-m/ECC/blob/88e768f5966094ce7ee163d205ce61c0a566ae31/skills/react-testing/SKILL.md). See [ECC license](../ECC-LICENSE.txt). Repository guidance and existing project skills take precedence over upstream examples.
