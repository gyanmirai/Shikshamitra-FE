---
name: shikshamitra-secure-development
description: Apply secure-by-design practices when implementing, modifying, or reviewing Shikshamitra web, API, or mobile code, including dependencies, tenant isolation, permissions, sensitive data, and local security verification.
---

# Shikshamitra secure development

Prevent security regressions as part of ordinary development. Apply the relevant checks before designing a change, during implementation, and before declaring it complete. Follow the affected repository's `AGENTS.md`, module contracts, and applicable repository-local security-review and verification skills. Paths in this skill are relative to the owning repository root, so the same instructions work in a standalone checkout or the parent workspace.

## Before implementation

- Trace the changed UI or client, API endpoint, application service, and persistence boundary as applicable. Identify the identities, permissions, tenant and record scope, sensitive fields, and external inputs involved.
- For changes involving identity, permissions, navigation guards, user scope, or security seeding, read `docs/common/security/permission-consistency.md` in the backend repository. If it is unavailable locally, consult the [canonical backend permission standard](https://github.com/ShikshaMitra-Org/Shikshamitra-BE/blob/main/docs/common/security/permission-consistency.md) through authorized repository access. For frontend security changes, also read `docs/security/README.md` and the applicable sections of `docs/security/testing.md` in the frontend repository. Record cross-repository contracts that cannot be verified.
- Identify existing authorization, validation, storage, API client, and logging patterns. Reuse project primitives and review any change that relaxes a security boundary against the documented business contract.
- Treat student, guardian, staff, payroll, and financial records as sensitive. Identify which fields the operation actually requires and which roles should receive them.

## During implementation

### Backend (.NET 10, ABP, and EF Core)

- Enforce the exact server-side action permission, tenant ownership, and user/record scope for reads and writes. Preserve ABP tenant filters and verify related records, nested IDs, bulk operations, exports, downloads, and background jobs within the appropriate authorized scope. Use the established server-side identity and scope resolution services.
- Derive actor identity and tenant context from trusted server-side authentication. Allow explicitly documented public endpoints only. Preserve token, certificate, TLS, CORS, and cookie protections. Development environments must also enforce application authorization.
- Validate DTOs and domain invariants on the server. Map only intended writable fields and derive authoritative values such as fees, balances, and approval status in the owning domain. Preserve transactional boundaries and existing idempotency or concurrency controls for sensitive mutations.
- Use EF Core parameterization or bound database parameters. For dynamic sorting or query construction, accept only supported fields and operators.
- Validate upload content, size, and allowed types. Use server-managed storage identifiers and authorize retrieval. Constrain server-side outbound requests to the application's intended destinations.
- Limit API responses, exports, and logs to authorized information. Avoid returning raw exceptions, credentials, connection strings, tokens, or unnecessary personal data.

### Web frontend (Next.js, React, and RTK Query)

- Align route, menu, action, and API permission mappings with backend definitions. Handle missing or revoked permissions and tenant switching. Ensure sensitive cached state is cleared or partitioned across account and tenant changes.
- Render untrusted content through the normal React escaping mechanisms. Use the project's reviewed sanitization at rich HTML rendering boundaries. The sanitizer must safely reject HTML when DOM sanitization is unavailable. Validate external URL destinations and avoid executing user-provided content.
- Preserve established authentication and session handling. Keep refresh tokens and confidential client secrets on the server. Never use a `NEXT_PUBLIC_` variable for a private credential or expose it through the browser-facing session. Authentication must fail closed when required server credentials are unavailable. Respect existing CSRF protections for cookie-authenticated mutations.

### Mobile (Flutter)

- Use the established OIDC authentication and API client flows and `flutter_secure_storage` for sensitive authentication data. Keep tokens and student data out of ordinary preferences, debug logs, and unprotected persistence.
- Clear or partition account-specific persisted data and cached API results when roles, accounts, or tenants change. Keep navigation guards consistent with server permissions and validate incoming links and externally supplied content. Preserve HTTPS and App Transport Security in release/profile builds; confine any required local development transport exceptions to debug configuration and intended local destinations.

### Dependencies and configuration

- Prefer existing supported framework functionality. When adding or changing a package, inspect its provenance, maintenance status, and applicable security advisories. Keep the owning lockfile consistent and use compatible patched versions when available.
- Keep actual secrets in the approved environment/configuration mechanism. Avoid embedding them in code, examples, test fixtures, client projects, or commits. Use synthetic data for security tests. When credential remediation is within scope, remove identified private values from current tracked configuration, use protected configuration, and flag any required rotation of deployed credentials for the authorized operating environment. Report pre-existing credential exposures when the task is limited to review. Keep credential values out of reports and tool output.
- Preserve secure defaults, and keep logging and diagnostics appropriate for the environment.

## Verify before handoff

- Review the changed paths for authorization, tenant isolation, input validation, sensitive-data exposure, and newly introduced dependencies. Resolve security regressions introduced by the change within the authorized scope.
- For changed access controls, cover expected authorized access and denied access, including wrong-role and wrong-tenant or out-of-scope records where applicable. Use existing tests or focused regression tests against local synthetic fixtures. Check the server boundary for API security and use frontend tests for client behavior.
- Run the relevant repository checks. In `Shikshamitra-FE`, use `npm run ts`, focused tests, and the build when applicable. In `Shikshamitra-BE`, use the SDK pinned by `global.json`, focused `dotnet test` commands, and the applicable build. In `Gyanmirai-Mobile`, use `flutter analyze` and focused `flutter test` commands.
- For dependency, lockfile, or build configuration changes, check known package vulnerabilities from the affected repository root using `npm audit --audit-level=high` for the web app, `pnpm audit --audit-level high` when its lockfile is maintained, or `dotnet list package --vulnerable --include-transitive` for the backend. For Flutter, use the existing package audit tooling or an authorized advisory lookup for public hosted package versions in `pubspec.lock` when available. Review advisories and applicability; avoid automatic forced upgrades.
- For security-sensitive changes, follow the local verification instructions in the relevant module docs and the repository's `.github/workflows/security-regression.yml` where present. If a check requires a disposable database, use a local test fixture isolated from real school data.
- Record checks actually completed, findings resolved, relevant unresolved risks, and unavailable verification. A successful build or clean package audit covers only the checks that ran.

Keep the review focused on the changed functionality. Report unrelated pre-existing security findings separately when discovered, and preserve the existing main-only CI policy. Do not change security configuration or release workflows unless required by the task.
