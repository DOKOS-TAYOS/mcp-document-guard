# ASVS and MCP security verification

Target: [OWASP ASVS 5.0.0, Level 2](https://github.com/OWASP/ASVS/tree/v5.0.0) (includes Level 1). The official release lists 253 requirements at these two levels. This is a targeted, first-party evidence review, not a completed Level 2 assessment or certification. Scope: SharePoint HTTP server, local Google pilot, Configuration Studio and the build pipeline. Identity providers, MCP clients, reverse proxy, operating system and production operations need separate evidence. Mocked tests do not establish live provider behavior.

## Selected requirements

Identifiers below refer to ASVS 5.0.0. **Code evidence** means an implementation and relevant regression coverage are identified, not that every deployment meets the requirement. **Partial** means evidence exists but material verification remains. **Deployment** means the operator must supply evidence. All unlisted requirements remain unassessed; exclusions must be justified individually against the official list. Do not treat unused feature families (passwords, cookies, GraphQL, WebRTC or authorization-server functions) as blanket passes.

| ASVS IDs                   | Status        | Evidence and remaining work                                                                                                                                                            |
| -------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2.2.1, 2.2.2               | Partial       | `src/config.ts`, `src/tools.ts`, `src/studio.ts`: server-side schemas and bounds; remaining input paths not exhaustively assessed.                                                     |
| 2.4.1, 15.2.2              | Partial       | `src/server.ts`: global/per-user concurrency, body and time limits. Proxy rate limits and load tests pending.                                                                          |
| 3.4.1, 12.1.1, 12.2.1      | Deployment    | TLS and HSTS at the trusted public reverse proxy; verify certificates, cipher configuration and all ingress paths. Local Studio and OAuth callback are loopback-only HTTP.             |
| 3.4.3–3.4.6                | Code evidence | `src/server.ts`, `src/studio.ts`: restrictive CSP, no framing, nosniff and no referrer; regression tests. Verify proxy-generated errors and other listeners separately.                |
| 3.5.1, 3.5.3               | Partial       | Studio requires exact same-origin POST; MCP requires delegated bearer token, validates Host/Origin and accepts POST. Confirm browser/client behavior live.                             |
| 4.1.1, 4.1.3, 4.2.1        | Partial       | Explicit media types, no trust in forwarded identity, rejection of duplicate security-sensitive headers. HTTP framing and proxy behavior require end-to-end testing.                   |
| 5.2.1                      | Partial       | Bounded policy/CSV input and provider downloads; confirm operational memory/resource limits.                                                                                           |
| 8.1.1, 8.2.1, 8.2.2, 8.3.1 | Partial       | Policy and service authorization, provider ancestry and denial tests. Live cross-user access, native grants and revocation still pending.                                              |
| 9.1.1–9.1.3, 9.2.1–9.2.3   | Code evidence | `src/auth.ts`, `tests/auth.test.mjs`: RS256, tenant-specific trusted keys, issuer, audience, validity and delegated claims. Live issuer compatibility pending.                         |
| 10.1.1, 10.1.2, 10.2.1     | Partial       | Separate upstream tokens, no app-only fallback, Google PKCE and state. Live authorization flow and client storage pending.                                                             |
| 10.3.1–10.3.3              | Partial       | Entra audience, delegated scope, approved client and tenant/object identity; provider and native identity semantics require live tests.                                                |
| 13.2.4, 13.2.5             | Partial       | Fixed upstream origins and approved SharePoint download hosts. Deployment egress policy and trusted DNS remain external.                                                               |
| 13.3.1                     | Deployment    | Restricted secret-file support and secret scanning; actual credential store, rotation and access controls require operator evidence.                                                   |
| 14.2.1, 14.2.2             | Partial       | Bearer tokens in headers, no-store responses; OAuth callback carries an authorization code and state. Validate proxy logs, caches and client retention.                                |
| 15.2.1                     | Partial       | Locked dependencies, vulnerability gates and Dependabot. Document remediation deadlines and retain operating evidence.                                                                 |
| 16.2.2, 16.2.4, 16.2.5     | Partial       | JSON events with UTC timestamps and request correlation, no document data or tokens. Verify sink, clocks and retention.                                                                |
| 16.3.1, 16.3.2             | Partial       | HTTP audit explicitly records authentication outcome; tool denials are logged. Use all mode; provider login, SDK validation failures and infrastructure events need separate evidence. |
| 16.4.2, 16.4.3             | Deployment    | Protected external log collection, monitoring and incident response remain operator responsibilities.                                                                                  |
| 16.5.1, 16.5.3             | Partial       | Generic HTTP errors and fail-closed authorization tests. Full exception-path verification pending.                                                                                     |

## MCP-specific risks

Review against the [OWASP MCP Top 10](https://owasp.org/projects/mcp-top-10/). These are risk categories, not certification checks.

| Risk | Area                      | Mitigation and residual risk                                                                              |
| ---- | ------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1    | Secrets and tokens        | Scoped tokens, separate exchanges, secret scanning; verify credential lifecycle and storage.              |
| 2    | Excess privilege          | Default deny, read-only adapters and per-tool grants; verify actual provider consent.                     |
| 3    | Tool integrity            | Built-in tool registry and pinned inputs; trusted extensions and upstream tool changes remain risks.      |
| 4    | Supply chain              | Lockfile, protected CI, CodeQL, Trivy and SBOM; no independent provenance/signing assessment.             |
| 5    | Command execution         | No shell or arbitrary command tool exposed; inspect future plugins before enabling them.                  |
| 6    | Document prompt injection | Treat returned documents as data. The server cannot guarantee downstream agent behavior.                  |
| 7    | Identity and access       | Token validation and resource policy; live authorization and revocation pending.                          |
| 8    | Audit                     | Correlated minimal events; protected collection and alerting pending.                                     |
| 9    | Unapproved deployments    | Self-hosted deployment must be inventoried and approved by the operator.                                  |
| 10   | Context leakage           | Per-request authorization and bounded reads; client memory, onward sharing and retention remain external. |

## Local verification record

On 2026-12-13, a separate local verification reported 232 passing tests and zero npm audit findings across 120 audited packages. The exact local revision was not recorded in the supplied report; the result corroborates, but does not replace, revision-specific CI. No real documents, credentials or cloud resources were used. The following limits apply:

| Area                                  | Result and boundary                                                                                                                                                        |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication and identity           | Synthetic pass; live Entra and Google OAuth not tested.                                                                                                                    |
| Access isolation and read-only policy | Synthetic pass; both example policies passed local validation.                                                                                                             |
| Revocation                            | Simulated denial passed; actual propagation and revocation latency not tested.                                                                                             |
| Logging                               | Synthetic checks passed; deployed log collection and retention not tested.                                                                                                 |
| TLS, proxy and secrets                | Not tested: no authorized deployment or test credentials available.                                                                                                        |
| Remote Google OAuth                   | Not implemented; outside the single-account local stdio pilot scope. A remote multi-user Google deployment must not be enabled without a separate design and verification. |

Do not promote simulated results to live-provider evidence. The absence of remote Google OAuth is a scope limitation, not a failed security test of the supported local mode. If remote Google support becomes a requirement, treat it as a new security-sensitive feature.

## Completion criteria

Use the official ASVS release checklist, record applicability and evidence for each remaining requirement, and repeat the provider-specific live checklists in [CONFIGURATION.md](CONFIGURATION.md) and [GOOGLE_DRIVE.md](GOOGLE_DRIVE.md). Validate the final reverse proxy, TLS/HSTS, logging, secret storage, limits and recovery using synthetic data. Retain the tested commit, test output and deployment configuration without credentials or document contents. Resolve failures and obtain independent review before making a Level 2 conformance claim.

See [SECURITY.md](SECURITY.md) for the threat boundary, ISO mapping and incident response.
