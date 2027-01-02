# Security model and limitations

The read-only service is a pilot with mocked Entra and Graph verification. Use synthetic data until the [live tenant checklist](CONFIGURATION.md#verify-in-a-real-tenant) passes.

## Trust boundary

The MCP client and document contents are untrusted. Only the server supplies identity, file size, ancestry and external-reference status to the policy engine. Treat document text as data inside the AI client. It may contain instructions written by other SharePoint users.

The server validates RS256 signatures with tenant-specific Entra keys and requires the configured issuer, audience, tenant, approved OAuth client ID, token lifetime, delegated scope and user object ID. Only signed group object IDs can contribute group grants. Group overage and missing groups yield unresolved membership. Valid direct user grants still apply. The service never follows group claim source URLs.

MSAL exchanges the validated assertion for a separate, delegated Graph token and requires explicit confirmation of `Sites.Selected`. There is no app-only fallback or cross-request token cache. This permission and the app's read grant on the site intersect with native user permissions and the local policy. Use a single-purpose Entra registration and keep its consent and grants read-only. Signed claims can remain valid until token expiry. Restart on policy changes and check actual Entra and SharePoint revocation propagation in a pilot. [Entra OBO flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-on-behalf-of-flow) · [Selected permissions](https://learn.microsoft.com/en-us/graph/permissions-selected-overview)

Graph requests are fixed v1.0 GET routes for allowed policy drives. The adapter verifies same-drive ancestry, excludes shortcut and package items, and refuses Graph pagination links outside the original folder route. A download can follow one HTTPS redirect to an exact allowlisted SharePoint hostname without an Authorization header. OAuth tokens, signed URLs and raw upstream errors stay out of MCP results. Fetch rejects oversized responses, and the service rejects partial downloads, size mismatches, malformed UTF-8 and unexpected control bytes.

The adapter requests fresh reads and re-observes the leaf after walking its ancestry. The service checks local and delegated access before reading, rechecks before following a signed download URL and rechecks after receipt. Observed changes or revocations cause denial. SharePoint still enforces the user's native permissions on delegated Graph calls. A signed download URL is itself a short-lived access credential. Graph documents `If-None-Match` on current-content downloads, which supports cache validation. An atomic permission and content snapshot would need a stronger Graph guarantee. Permission propagation, upstream caching and changes between observations remain risks. [Microsoft Graph content download](https://learn.microsoft.com/en-us/graph/api/driveitem-get-content?view=graph-rest-1.0)

Discovery only probes configured roots selected from the caller's assigned read-only grants. Search verifies actual item facts with the caller's token and preserves stable IDs as identifiers. It checks read access independently before serving text. Citations use only a direct `webUrl` from verified item metadata on an approved HTTPS host. The server excludes credentials, query strings, fragments, SharePoint sharing or reserved paths, and links whose final segment differs from the verified filename. Signed download URLs stay server-side. Scan status gives coarse stop reasons. Timing and limits can still reveal workload conditions.

Normal TXT/CSV reads deliver untrusted UTF-8 text. They do not validate CSV structure or spreadsheet formulas; the explicit CSV validation and preview plugins perform their own checks. No application-level antivirus scanner is provided. Before allowing real documents, verify provider or operator malware controls and ensure that downstream clients do not execute or interpret returned text as trusted instructions. Do not treat successful authorization or text decoding as a content-safety verdict.

## Global restriction boundary

Optional global resource, drive, name, extension, MIME and sharing filters are additional denials at the same authorization boundary. A whitelist cannot grant permissions or bypass a deny rule. Ancestor name denials require complete, verified ancestry; the Microsoft adapter supplies those names and MIME metadata, and includes them in its stability checks. Sharing classification is not yet available from this adapter, so any configured sharing restriction fails closed. Globs use bounded greedy matching with an aggregate pattern-length budget rather than arbitrary regular expressions. MIME/extension matching alone does not establish content format. The existing read race remains a residual risk.

## Google pilot boundary

The local Google entry point requires a version 2 policy and a short-lived access token belonging to the configured Google subject. The verified Google email is used only for conservative sharing classification, not as the identity key. No untrusted MCP caller supplies a token or changes the account. The process uses stdio only; no HTTP MCP route accepts Google credentials. The OAuth helper uses a loopback redirect, state and PKCE, requests read-only scopes and does not request refresh tokens. Credential files remain local and should be protected with filesystem permissions.

Google calls use a fixed official MCP endpoint and five allowlisted read-only tools. Responses and calls are bounded; redirects, unexpected request correlation, elicitation, and arbitrary tool names are rejected. Content snippets are disabled during discovery. Personal ancestry must reach the authenticated account's verified root; shared-drive ancestry must reach a verified shared-drive root. Unverifiable ancestry is denied, including some incoming shares. A Google visibility of PRIVATE alone is insufficient: each private ancestor must also have a verified owner-only permission list. Unknown sharing denies when a sharing filter is configured. Downloaded data is rechecked against current metadata; the read race remains non-atomic. No provider write is enabled.

## Plugin boundary

Plugin registration requires a known compiled-in name, administrator enablement and a grant in an assigned role. A tool call independently authorizes the target against both a matching plugin rule and a read rule, including all global restrictions. No caller-supplied code, paths, commands, URLs or plugin names can select arbitrary modules. Read-only handlers receive validated content and arguments but no provider object or token. The result is a fixed small summary, not arbitrary upstream output. Previewing a CSV append validates new rows and existing data, constructs candidate bytes in memory and discards them. It does not confer any real append permission and does not perform I/O. Trusted extensions run in-process with the server's privileges; their API is a narrow interface, not a sandbox. Review and test new code before rebuilding. Untrusted third-party plugins require real process isolation and are unsupported.

Google sharing classification treats any unresolved ancestor as unknown, even when another node is known to be shared. Sharing exceptions cannot override unknown evidence.

## Write gate

`append_csv` remains a simulated policy operation. The deployed service exposes no mutation tools or Graph write routes. The offline module checks existing and new cells, including headers. It rejects formula prefixes such as `=`, `+`, `-`, `@`, leading tab or line-break characters, and common Unicode variants. Detection normalizes for comparison and looks past leading Unicode spaces, format characters and apostrophes. Quoting preserves text structure, and formula rejection is a separate check. This policy also rejects leading negative numbers and other literal text with those prefixes. [OWASP CSV Injection](https://github.com/OWASP/www-community/blob/master/pages/attacks/CSV_Injection.md)

Before any runtime write, establish a conditional commit tied to the version read and validate it with concurrent SharePoint edits. Test ambiguous results and conflicts. Keep uncertain writes out of automatic retries.

## Deployment and privacy

Terminate TLS at a trusted proxy, preserve the public Host header and restrict direct access to the listener. The service checks Host and Origin, limits request sizes and concurrent requests, and sets a per-request deadline. The HTTP listener admits up to eight concurrent requests globally and four per verified user; excess requests return 503 or 429 respectively. These are in-process concurrency limits, not request-rate quotas. Apply network and authentication rate limits at the proxy, including limits on unauthenticated traffic. The Docker image runs as a non-root user and supports a read-only filesystem and read-only mounts.

The configurable [audit](CONFIGURATION.md#audit-logging) records tool outcomes and HTTP response status, including authentication rejections, saturation and interrupted responses. Server-generated random request IDs correlate HTTP events and tool events without identifying the caller. It excludes identities, IP addresses, aliases, item IDs, filenames, search queries, documents, tokens and URLs. Audit sink exceptions leave authorization and results independent of the logger. HTTP status does not establish whether an MCP tool succeeded; correlate tool outcomes when present. Use restricted access and retention for service and proxy logs. Keep actual tenant IDs, resource IDs, credentials and documents out of commits. Authorized content sent to an AI service may be processed or retained by that provider. Review data handling and residency before using real content.

## Security baseline and operational evidence

This is a technical baseline informed by [ISO/IEC 27001:2022](https://www.iso.org/standard/27001), [OWASP ASVS 5.0](https://owasp.org/projects/asvs/), [OWASP MCP Top 10](https://owasp.org/projects/mcp-top-10/) and [NIST SSDF 1.1](https://csrc.nist.gov/pubs/sp/800/218/final). It is not a certification, a complete statement of applicability, or an independent assessment.

| Control area          | ISO 27001 Annex A (selected)           | Repository evidence                                                      | Operator responsibility                                                               |
| --------------------- | -------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Identity and access   | A.5.15–A.5.18, A.8.3, A.8.5            | `src/auth.ts`, policy engine, provider adapters and denial tests         | Review assignments, native grants and live revocation; manage credential lifecycle.   |
| Data protection       | A.5.12, A.5.14, A.5.34, A.8.12, A.8.24 | Read-only routes, bounded content, restricted redirects and minimal logs | Classify data, approve AI destinations and retention, enforce TLS and network access. |
| Availability          | A.8.6, A.8.20                          | Global and per-user concurrency limits, request budgets and deadlines    | Enforce proxy quotas, container resource limits and load tests.                       |
| Secure development    | A.5.21, A.8.8, A.8.25–A.8.29           | Pinned inputs, Dependabot, npm audit, Trivy, SBOM, CodeQL and weekly CI  | Review alerts and updates, track remediation and supplier risks.                      |
| Logging and incidents | A.5.24–A.5.28, A.8.15, A.8.16          | Correlated HTTP and tool events, incident checklist and reporting policy | Protect logs, monitor alerts, test incident response and retain evidence.             |
| Change and recovery   | A.8.9, A.8.13, A.8.32                  | Validated policy, digest-pinned images and automated checks              | Protect branches and configuration, approve changes, test backup and rollback.        |

The Annex A references are a selective mapping to technical contributions, not a declaration that these controls are fully implemented. Use [ISO/IEC 27002:2022](https://www.iso.org/standard/75652.html) for control guidance and record applicability, ownership, residual risks and operating evidence in the organization's statement of applicability.

See the [ASVS and MCP verification review](ASVS.md) for selected requirement evidence and remaining verification gaps.

Before permitting real documents:

- Complete the provider-specific live verification checklists, including cross-user denial and revocation tests. Keep writes disabled.
- Use a trusted TLS proxy with explicit request and connection limits, restrict direct listener access and outbound destinations, and deploy the non-root container with a read-only filesystem, dropped capabilities, no-new-privileges and resource limits.
- Store credentials outside source control, preferably as a restricted secret file. Define rotation and revocation procedures. Back up policies securely and exercise restoration.
- Retain the passing CI results for the deployed commit and image digest. Investigate high or critical findings rather than disabling the gate. Enable repository secret scanning and push protection where available. Protect the default branch against direct pushes, force pushes and deletion; require pull requests and the `test (ubuntu-latest, 22.16.0)`, `test (windows-latest, 24.17.0)`, `container` and `codeql` checks before integration. Require independent approval when reviewers are available. Verify the rules rather than assuming successful CI enforces them. The legacy versions in the two required check names are stable ruleset identifiers: both jobs now use the Node 26 pin in `.node-version`, and the container smoke test verifies the same version. Rename the check contexts only in a coordinated ruleset transition that preserves both platform gates.
- Keep audit enabled, verify that records reach the intended protected sink, and test the alert and incident procedure. Tool logs do not identify individual users; use separately controlled identity-aware infrastructure logs only when justified. Never log document contents or bearer tokens.
- Treat retrieved document text as untrusted data in the client. A document can contain prompt injection; read-only server authorization does not prevent an AI client from disclosing authorized content through other tools.

Residual risks include non-atomic upstream permission/content observations, provider revocation delay, compromised trusted extensions or clients, audit sink failure, and denial of service before authentication. The operator must assess these risks, assign owners and decide whether the deployment is acceptable. Mocked tests do not establish live provider behavior or organizational compliance.

## Runtime vulnerability disposition

The Trivy HIGH/CRITICAL gate remains active. As of 2027-01-02, Debian 13's `libc6` version `2.41-12+deb13u6` is affected by [CVE-2026-146838](https://security-tracker.debian.org/tracker/CVE-2026-146838); Debian has no stable fix and classifies it as a minor issue. CP1255 is used only by the `yi_US` locale, and CP1258 has no supported locale. The reviewed Node 26 Distroless OCI index `sha256:1999add58ac3e8267655ac284abb7a518edd4bc39c2d41fa77beb50844421661` contains the conversion modules but no locale archive, `yi_US` or locale generation tooling. On 2027-01-02, [the runtime evidence job](https://github.com/DOKOS-TAYOS/mcp-document-guard/actions/runs/53224577649/job/164823004764) pulled each immutable child (Linux amd64, arm64, s390x and ppc64le), inspected its exported filesystem and verified the exact libc6 package; both CP1255 and CP1258 converters remain installed. The Linux/amd64 child has 23 base rootfs diff IDs with newline-joined SHA-256 fingerprint `8d26a969c994df70a485583a4f1a3d501fcbd25a34728ba135fe4e72f686d443`. The job also built the new final Linux/amd64 image, validated its configuration and exported filesystem, and passed the isolated native locale probe without emitting VEX.

CI may generate a temporary OpenVEX statement for **only** this CVE and exact package version on the reviewed Linux/amd64 runtime. It checks the immutable image ID, base layer fingerprint, image configuration and exported final filesystem, then runs a native `setlocale` probe in the same non-root, read-only image. The statement is used only for the scan of that image ID, not as a reusable assertion for Debian or other images. Trivy displays the suppressed finding and CI retains the statement with the runtime SBOM. Any failed verification, changed base, changed package version, or expiry on 2027-01-23 UTC means Trivy scans without VEX; all other high/critical findings remain blocking. Review the Debian tracker and remove the disposition when a fixed image is available. If an updated affected base or an extension of the review period is proposed, repeat and document the evidence before changing the guard.

The earlier Node 24 evidence is historical. The new fingerprint is independently verified for Node 26; the guard retains its original package, platform, configuration, filesystem and native-probe checks and the original 2027-01-23 review deadline. No exception applies to the other three architectures.

This disposition assumes the documented read-only container deployment without custom locale data, locale search-path overrides, or injected native libraries. It does not assert that the vulnerable glibc component is fixed, nor cover other deployments (including direct Node launches). Do not use the generated statement to suppress findings for those deployments.

## Incident response and evidence

Use the following checklist when repeated authentication failures, request saturation, unexpected tool denials, a secret leak or a vulnerability alert suggests an incident:

1. Record the UTC time, deployed commit and image digest, relevant request IDs, and affected component. Preserve restricted logs without copying credentials or document contents into tickets.
2. Contain the incident: isolate the listener if necessary, revoke affected provider grants or client consent, and rotate exposed credentials. Do not expand permissions to restore service.
3. Investigate using the correlated HTTP and tool events, provider-side audit records and current security findings. A request ID identifies one request, not a user. Escalate suspected data exposure through the organization's incident and privacy procedures.
4. Restore a reviewed policy and known-good image, repeat denial and acceptance tests, and record the corrective action and residual risk before reopening access.

For each production deployment retain the commit, image digest, CI results, CycloneDX runtime SBOM, and the disposition of CodeQL, dependency and secret-scan findings in the organization's protected evidence store. CI SBOM artifacts expire after three days. Secret scanning covers the checked-out source, not historical commits; review repository history separately after suspected exposure. CI runs on pull requests, pushes to the default branch, a weekly schedule, and manual dispatch. The CodeQL job requires a full scan for pull requests as well as default-branch runs and rejects findings with a reported security severity of 7.0 or higher (high or critical). Review other findings in GitHub code scanning; a successful scan is not proof of vulnerability-free code.

## Reporting

See the repository's [security policy](../SECURITY.md).
