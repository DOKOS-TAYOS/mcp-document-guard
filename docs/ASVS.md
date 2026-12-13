# ASVS and MCP security verification

Target: [OWASP ASVS 5.0.0, Level 2](https://github.com/OWASP/ASVS/tree/v5.0.0) (includes Level 1). The official release lists 253 requirements at these two levels. This is a targeted, first-party evidence review, not a completed Level 2 assessment or certification. Scope: SharePoint HTTP server, local Google pilot, Configuration Studio and the build pipeline. Identity providers, MCP clients, reverse proxy, operating system and production operations need separate evidence. Mocked tests do not establish live provider behavior.

## Selected requirements

Identifiers below refer to ASVS 5.0.0. **Code evidence** means an implementation and relevant regression coverage are identified, not that every deployment meets the requirement. **Partial** means evidence exists but material verification remains. **Deployment** means the operator must supply evidence. The detailed tables below record individual initial assessments; exclusions must be justified against the official list and the deployed scope. Do not treat unused feature families (passwords, cookies, GraphQL, WebRTC or authorization-server functions) as blanket passes.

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

## Detailed identity and authorization review

The following 43 individual Level 1 and 2 requirements exhaust chapters V8, V9 and V10 of ASVS 5.0.0. This supplements the grouped evidence above. **External** denotes an unverified provider, client or deployment responsibility, not a pass. **Not applicable in app** is limited to the currently implemented feature scope; reassess when adding the relevant protocol feature. Code evidence is not an independent verification or a live test.

| ASVS ID | Status                | Evidence and remaining work                                                                                                                                 |
| ------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 8.1.1   | Code evidence         | CONFIGURATION.md defines explicit role, operation, resource and native-access intersections.                                                                |
| 8.1.2   | Partial               | Whole-document read grants; CSV column constraints apply to specific plugins, not field-level read redaction. Operator must classify whole files.           |
| 8.2.1   | Code evidence         | tools.ts and policy.ts require an assigned role and operation grant; denial tests.                                                                          |
| 8.2.2   | Partial               | service.ts and both adapters verify object scope and ancestry; live native-access isolation pending.                                                        |
| 8.2.3   | Partial               | Fixed result projections and whole-file grants; no per-field read ACL or redaction. Cannot use column constraints to hide sensitive columns.                |
| 8.3.1   | Code evidence         | Server-side policy decisions use verified provider facts, not Studio or client claims.                                                                      |
| 8.4.1   | Partial               | One configured Entra tenant or Google subject per instance; policy and token bindings reject mismatches. Verify isolation of multiple deployments.          |
| 9.1.1   | Code evidence         | auth.ts verifies JWT signatures; tests/auth.test.mjs rejects an unknown signing key.                                                                        |
| 9.1.2   | Code evidence         | RS256 allowlist; regression rejects HS256.                                                                                                                  |
| 9.1.3   | Code evidence         | Tenant-specific JWKS endpoint; regression rejects wrong-key signature with embedded key hints using a trusted test resolver. Live key rotation not tested.  |
| 9.2.1   | Code evidence         | Required exp and nbf; expired, future and missing-claim regressions. Provider clock configuration remains external.                                         |
| 9.2.2   | Partial               | Version, tenant, approved client, object ID and delegated scope required; app tokens rejected. Verify actual provider token types.                          |
| 9.2.3   | Code evidence         | Configured audience is required, including rejection of multiple audiences.                                                                                 |
| 9.2.4   | External              | Audience issuance and uniqueness are controlled by Entra; resource server independently rejects wrong audiences.                                            |
| 10.1.1  | Partial               | Separate OBO token; Graph redirect omits authorization; Google access token stays in local service. Verify client and credential storage.                   |
| 10.1.2  | Partial               | Google loopback code flow uses random per-attempt state and S256 verifier; live transaction binding not tested.                                             |
| 10.2.1  | Partial               | Google code flow uses state and PKCE; live callback and negative consent tests pending.                                                                     |
| 10.2.2  | Partial               | Google uses fixed authorization and token endpoints; MSAL uses configured Entra tenant and fixed origin. Remote client flow remains external.               |
| 10.3.1  | Code evidence         | Entra resource server verifies audience; Google stdio is not an OAuth resource server.                                                                      |
| 10.3.2  | Partial               | Delegated scope, tenant, object ID, approved client and local grants; provider enforcement and unsupported authorization claim semantics need live review.  |
| 10.3.3  | Partial               | Uses Entra tenant/object ID and verified Google subject rather than mutable email; confirm identity lifecycle with providers.                               |
| 10.3.4  | External              | No application-specific MFA or freshness claim policy; operator must configure and verify required authentication strength.                                 |
| 10.4.1  | External              | Redirect registration and matching enforced by authorization providers, not this application.                                                               |
| 10.4.2  | External              | Authorization-code single use and replay response controlled by providers.                                                                                  |
| 10.4.3  | External              | Code lifetime controlled by provider; local Google listener has a three-minute deadline.                                                                    |
| 10.4.4  | External              | Provider grant configuration requires inspection; Google helper requests authorization code, MSAL uses OBO.                                                 |
| 10.4.5  | External              | Provider refresh-token replay protection; local Google helper does not persist refresh tokens.                                                              |
| 10.4.6  | External              | Provider must enforce PKCE; Google helper sends S256 challenge and verifier.                                                                                |
| 10.4.7  | External              | No authorization server implemented; intended remote client registration and provider controls require verification.                                        |
| 10.4.8  | External              | Refresh-token expiration controlled by providers; no local Google refresh token stored.                                                                     |
| 10.4.9  | External              | Consent and token revocation require actual provider verification.                                                                                          |
| 10.4.10 | Partial               | MSAL confidential client authenticates with its configured secret; provider enforcement and storage not tested live.                                        |
| 10.4.11 | Partial               | Exact requested Graph scope and confirmed response scope; Google helper checks returned read-only scopes. Native grants require inspection.                 |
| 10.5.1  | Not applicable in app | No ID-token authentication or acceptance; downstream client/IdP OIDC handling is separate.                                                                  |
| 10.5.2  | Not applicable in app | Google uses verified UserInfo subject; Entra accepts delegated access tokens, not ID tokens.                                                                |
| 10.5.3  | Partial               | Tenant authority and allowed Entra network origin; Google uses fixed endpoints. MSAL discovery validation and client integration not exhaustively assessed. |
| 10.5.4  | Not applicable in app | No ID tokens consumed; access-token audience is verified separately.                                                                                        |
| 10.5.5  | Not applicable in app | No back-channel logout implemented or supported.                                                                                                            |
| 10.6.1  | External              | No OpenID Provider implemented; provider response-mode policy requires external evidence.                                                                   |
| 10.6.2  | External              | No OpenID Provider logout endpoint; provider-side behavior requires external evidence.                                                                      |
| 10.7.1  | External              | Provider consent handling; Google helper requests consent explicitly.                                                                                       |
| 10.7.2  | External              | Actual provider consent screen and scope presentation not tested.                                                                                           |
| 10.7.3  | External              | Provider consent management and revocation not tested.                                                                                                      |

## Detailed input and file-handling review

The following 47 requirements cover all Level 1 and 2 entries in V1, V2 and V5 of ASVS 5.0.0. **Gap** indicates a missing control, not a pass. Scoped non-applicability does not extend to an external provider, client or future feature. The identity and input/file-handling reviews together cover 90 individual requirements.

| ASVS ID | Status                | Evidence and remaining work                                                                                                                                                                                   |
| ------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1.1   | Partial               | Strict UTF-8 decoding, bounded JSON/YAML and canonical IDs; review all normalization paths and upstream formats.                                                                                              |
| 1.1.2   | Code evidence         | JSON.stringify for structured outputs; Studio uses DOM textContent and value in reviewed views. Client rendering is outside the server.                                                                       |
| 1.2.1   | Partial               | Studio serves fixed HTML and assets, uses text rendering and restrictive CSP; complete sink inventory and browser review remain pending.                                                                      |
| 1.2.2   | Code evidence         | Graph path components use restricted IDs; query parameters use URLSearchParams; download and citation URLs are constrained. Live provider URLs pending.                                                       |
| 1.2.3   | Code evidence         | Structured tool, HTTP and model payloads are serialized as JSON; no generated JavaScript from document text in reviewed paths.                                                                                |
| 1.2.4   | Not applicable in app | No database queries or database service in the supported runtime.                                                                                                                                             |
| 1.2.5   | Code evidence         | Runtime tools and built-in plugins expose no command execution; development/browser test scripts are outside the deployed runtime.                                                                            |
| 1.2.6   | Not applicable in app | No LDAP query interface; identity is supplied by Entra or Google.                                                                                                                                             |
| 1.2.7   | Not applicable in app | No XPath evaluation in supported document handling.                                                                                                                                                           |
| 1.2.8   | Not applicable in app | No LaTeX processing or rendering feature.                                                                                                                                                                     |
| 1.2.9   | Code evidence         | Filename restrictions use bounded glob matching and fixed regular expressions, not caller-defined regex patterns.                                                                                             |
| 1.3.1   | Not applicable in app | No rich-text HTML editor or HTML import/rendering feature in Studio; untrusted text is displayed as text.                                                                                                     |
| 1.3.2   | Code evidence         | Fixed tool and plugin registry, strict data parsers and reviewed Studio views; no caller-supplied executable plugin or expression.                                                                            |
| 1.3.3   | Partial               | ID, path, text, size, CSV and policy constraints protect reviewed sinks; no exhaustive sink-by-sink assessment yet.                                                                                           |
| 1.3.4   | Not applicable in app | No SVG import or user-supplied SVG rendering feature.                                                                                                                                                         |
| 1.3.5   | Partial               | Studio does not render caller-supplied styles or markup as executable content; returned document text may contain markup interpreted by downstream clients.                                                   |
| 1.3.6   | Partial               | Fixed provider origins, bounded pagination and exact approved SharePoint download hosts; verify deployed DNS, egress and reverse proxy controls.                                                              |
| 1.3.7   | Code evidence         | Studio uses fixed local templates and JSON proposals; no server-side template evaluation from untrusted input.                                                                                                |
| 1.3.8   | Not applicable in app | No Java/JNDI interface.                                                                                                                                                                                       |
| 1.3.9   | Not applicable in app | No Memcached integration.                                                                                                                                                                                     |
| 1.3.10  | Code evidence         | Audit and structured responses use fixed fields and JSON serialization; generic provider errors avoid attacker-controlled format strings.                                                                     |
| 1.3.11  | Not applicable in app | No SMTP or IMAP processing.                                                                                                                                                                                   |
| 1.4.1   | Partial               | Managed TypeScript/JavaScript and bounded Buffer operations; Node, native libraries and dependencies still need supported security updates.                                                                   |
| 1.4.2   | Partial               | Explicit size, count, integer and range checks in policy and provider code; exhaustive numeric-boundary review pending.                                                                                       |
| 1.4.3   | Partial               | Managed memory, reader cancellation, file-descriptor cleanup and request finally blocks; runtime/native resource behavior and load tests pending.                                                             |
| 1.5.1   | Not applicable in app | No XML parsing or XML document conversion feature.                                                                                                                                                            |
| 1.5.2   | Code evidence         | yaml.ts rejects aliases, tags, merges, duplicate and dangerous keys and excessive depth/nodes; config.ts and tool schemas validate structured data.                                                           |
| 2.1.1   | Code evidence         | CONFIGURATION.md and PLUGINS.md describe policy fields and constraints; source schemas define canonical accepted structures.                                                                                  |
| 2.1.2   | Code evidence         | Policy validation rejects invalid references and incompatible operations; service validates resource identity and same-drive ancestry.                                                                        |
| 2.1.3   | Partial               | Document, scan, request and concurrency limits are documented; deployment rate quotas and resource budgets remain unset.                                                                                      |
| 2.2.1   | Partial               | Strict schemas, bounded parsers and provider response validation; full input inventory and real provider samples pending.                                                                                     |
| 2.2.2   | Code evidence         | Server-side policy parsing and tool authorization do not depend on Studio or client checks.                                                                                                                   |
| 2.2.3   | Code evidence         | Rules enforce compatible resources, operations and constraints; provider metadata and ancestry are cross-checked before returning results.                                                                    |
| 2.3.1   | Partial               | Independent authorization on each tool call; read checks bracket provider download; local OAuth uses state and PKCE. Live flows and races remain pending.                                                     |
| 2.3.2   | Partial               | Per-request limits, read budgets, per-user concurrency and scan bounds are implemented; proxy quotas and saturation behavior need deployment tests.                                                           |
| 2.3.3   | Not applicable in app | No persistent document mutations or transactional write operations; offline append preview discards candidate bytes. Read consistency is separately limited.                                                  |
| 2.3.4   | Not applicable in app | No booking or allocation of shared business inventory; resource concurrency limits are a separate availability control.                                                                                       |
| 2.4.1   | Partial               | Global/per-user concurrency, provider budgets and bounded results; sustained request-rate and exfiltration quotas depend on deployment.                                                                       |
| 5.1.1   | Partial               | Documented TXT/CSV read scope, policy and CSV import bounds and offline export; no archive expansion, malware scanner or safe-download guarantee.                                                             |
| 5.2.1   | Code evidence         | Bounded HTTP, policy, CSV and provider input sizes; browser import checks and server caps. Operational load testing remains separate.                                                                         |
| 5.2.2   | Partial               | Read extension, byte length and strict UTF-8/control checks; Google additionally restricts MIME types. Raw CSV reads do not validate CSV structure or formulas; Studio/plugin parsing is separate.            |
| 5.2.3   | Not applicable in app | No archive extraction or document decompression feature; Studio and MCP HTTP request content-encoding is rejected. Network response bounds apply to decoded bytes.                                            |
| 5.3.1   | Not applicable in app | No public upload store or executable user-file directory; Studio serves only fixed assets.                                                                                                                    |
| 5.3.2   | Code evidence         | Runtime document references are validated provider IDs, not local paths. Studio uses a fixed asset map and administrator-selected local configuration paths.                                                  |
| 5.4.1   | Not applicable in app | MCP returns JSON text, not an HTTP attachment endpoint. Studio exports a validated Blob with the fixed name policy.json.                                                                                      |
| 5.4.2   | Code evidence         | No document filename is interpolated into HTTP attachment headers; Studio export name is constant and tool metadata is JSON encoded.                                                                          |
| 5.4.3   | Gap                   | No application-level antimalware scan of retrieved documents. Restrict eligible files and require verified provider/operator malware controls before real data; downstream prompt injection remains separate. |

## Detailed web, API, transport and configuration review

The following 51 requirements cover all Level 1 and 2 entries in V3, V4, V12 and V13 of ASVS 5.0.0. The identity, input/file and web/transport reviews together cover 141 requirements. The optional local model and temporary OAuth callback are distinct trust boundaries; loopback is not equivalent to authenticated encryption. Deployment controls cannot be marked passed without an actual deployment.

| ASVS ID | Status                | Evidence and remaining work                                                                                                                                                               |
| ------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3.2.1   | Partial               | JSON responses, nosniff, restrictive CSP, exact routes and content-type checks; browser context and proxy-generated responses need verification.                                          |
| 3.2.2   | Code evidence         | Studio editor, CSV, review and cloud views use textContent or value for displayed data; downstream MCP rendering remains external.                                                        |
| 3.3.1   | Not applicable in app | No application-managed cookies; provider and remote client cookies are outside this scope.                                                                                                |
| 3.3.2   | Not applicable in app | No application-managed cookies or cookie authentication.                                                                                                                                  |
| 3.3.3   | Not applicable in app | No application-issued cookie names.                                                                                                                                                       |
| 3.3.4   | Not applicable in app | No application-issued session cookies; MCP bearer credentials are not browser cookies.                                                                                                    |
| 3.4.1   | Deployment            | Public HTTPS reverse proxy must set HSTS with at least one-year max-age and includeSubDomains; verify all public responses. Loopback HTTP is separate.                                    |
| 3.4.2   | Partial               | MCP validates exact Host and optional Origin; Studio requires same-origin POST. No wildcard CORS grant in application code; check proxy-added headers.                                    |
| 3.4.3   | Partial               | MCP, Studio and the temporary OAuth callback define restrictive CSP including object-src and base-uri; verify proxy and parser-generated response paths.                                  |
| 3.4.4   | Partial               | MCP, Studio and Google OAuth callback emit nosniff; proxy and parser errors also require verification.                                                                                    |
| 3.4.5   | Code evidence         | MCP, Studio and Google loopback callback set no-referrer; verify proxy and client behavior.                                                                                               |
| 3.4.6   | Partial               | MCP, Studio and Google OAuth callback set frame-ancestors none; intermediary responses need verification.                                                                                 |
| 3.5.1   | Code evidence         | Studio POST checks exact local Origin and content type; MCP requires non-cookie bearer authorization; Google OAuth uses random state.                                                     |
| 3.5.2   | Not applicable in app | Authorization does not rely on CORS preflight alone; exact Origin and bearer or OAuth state checks apply.                                                                                 |
| 3.5.3   | Code evidence         | MCP tools and Studio policy processing use POST; discovery/catalog and static assets use GET. OAuth callback GET is state-bound.                                                          |
| 3.5.4   | Deployment            | Studio and OAuth callback bind to loopback; deploy public MCP on a dedicated hostname, not shared with unrelated applications.                                                            |
| 3.5.5   | Not applicable in app | No postMessage-based application interface in the reviewed Studio modules.                                                                                                                |
| 3.7.1   | Code evidence         | Studio uses standard HTML, CSS and JavaScript; no legacy browser plugin dependency. Browser patch management remains external.                                                            |
| 3.7.2   | Code evidence         | Google login constructs a fixed HTTPS authorization URL; no arbitrary browser redirect endpoint in the supported service.                                                                 |
| 4.1.1   | Partial               | Explicit JSON/text/asset content types; verify SDK response encoding, parser-generated errors and proxy responses end to end.                                                             |
| 4.1.2   | Deployment            | Reject plaintext public API requests rather than transparently redirecting requests that may contain bearer credentials.                                                                  |
| 4.1.3   | Partial               | No forwarded identity trusted; exact Host and server-generated request ID. Proxy must reject or overwrite untrusted forwarding headers.                                                   |
| 4.2.1   | Deployment            | Node HTTP parsing and duplicate sensitive-header checks exist; verify ambiguous framing rejection across proxy and origin with synthetic requests.                                        |
| 4.3.1   | Not applicable in app | No GraphQL or caller-defined query-expression service; Graph REST and filename substring search are bounded separately.                                                                   |
| 4.3.2   | Not applicable in app | No GraphQL schema or introspection endpoint.                                                                                                                                              |
| 4.4.1   | Not applicable in app | No deployed WebSocket listener or client in supported runtime; browser automation WebSocket is test infrastructure.                                                                       |
| 4.4.2   | Not applicable in app | No runtime WebSocket handshake endpoint.                                                                                                                                                  |
| 4.4.3   | Not applicable in app | No runtime WebSocket session or dedicated token mechanism.                                                                                                                                |
| 4.4.4   | Not applicable in app | No HTTP-to-WebSocket session transition in supported runtime.                                                                                                                             |
| 12.1.1  | Deployment            | Configure TLS 1.2/1.3, prefer 1.3; measure actual public proxy configuration and outbound runtime TLS settings.                                                                           |
| 12.1.2  | Deployment            | Verify supported cipher suites, preference and certificate configuration on deployed components.                                                                                          |
| 12.1.3  | Not applicable in app | Application uses delegated bearer tokens, not mTLS identity; reassess if deployment adds mTLS authentication.                                                                             |
| 12.2.1  | Deployment            | PUBLIC_MCP_URL requires HTTPS; TLS terminates at the proxy. Verify no public direct HTTP listener or insecure fallback.                                                                   |
| 12.2.2  | Deployment            | Verify public certificate trust, hostname and renewal on the actual endpoint.                                                                                                             |
| 12.3.1  | Partial               | External Entra, Graph, Google and OpenAI calls use HTTPS. Proxy-origin and optional local model loopback HTTP need explicit trust-boundary assessment.                                    |
| 12.3.2  | Partial               | Standard Node fetch and JOSE TLS verification, no deliberate certificate bypass in reviewed code. Verify environment trust settings and deployed certificates.                            |
| 12.3.3  | Gap                   | Proxy-to-origin HTTP and optional loopback model HTTP are supported. Verify physical/process isolation or provide authenticated encrypted transport across untrusted boundaries.          |
| 12.3.4  | Deployment            | Where internal TLS is used, restrict trust to approved CAs/certificates and validate actual service identity.                                                                             |
| 13.1.1  | Partial               | Provider and Studio documentation identifies external connections and fixed endpoints; consolidated runtime and build network inventory added below.                                      |
| 13.2.1  | Partial               | Delegated provider tokens and MSAL confidential client credentials; optional local model HTTP has no service authentication, cloud uses API key. Verify trust and credential lifecycle.   |
| 13.2.2  | Partial               | Read-only provider scopes and non-root container; actual grants, local model trust, cloud key privilege and service-account access need verification.                                     |
| 13.2.3  | Partial               | No default production credentials supplied; startup requires configured credentials. Verify operator has not reused example or default credentials.                                       |
| 13.2.4  | Partial               | Fixed outbound provider origins, approved SharePoint download hosts and loopback model endpoint; infrastructure egress controls remain unverified.                                        |
| 13.2.5  | Partial               | Fixed asset map, restricted document IDs and outbound URLs; firewall-level destinations and local credential/configuration access need verification.                                      |
| 13.3.1  | Deployment            | Secret-file option and exclusion from build context; verify key vault or equivalent lifecycle, file ACLs and rotation. Google and cloud credential storage remain local responsibilities. |
| 13.3.2  | Deployment            | Non-root runtime and read-only mounts support least privilege; verify secret file ownership, process environment access and operator roles.                                               |
| 13.4.1  | Code evidence         | Docker build-context allowlist and multi-stage image exclude repository metadata; verify actual deployed image or direct Node installation.                                               |
| 13.4.2  | Deployment            | Runtime image sets NODE_ENV production; verify no inspector, debug environment or development endpoints enabled in actual deployment.                                                     |
| 13.4.3  | Code evidence         | MCP routes and Studio asset map are explicit, with no directory listing feature; verify proxy/static hosting configuration.                                                               |
| 13.4.4  | Partial               | MCP accepts POST and discovery GET; Studio and OAuth callback restrict methods. Verify TRACE rejection at the public proxy.                                                               |
| 13.4.5  | Partial               | Only intended MCP discovery and local Studio catalog/assets are exposed; check deployed proxy and monitoring endpoints.                                                                   |

### Communication inventory

| Component                    | Destination or boundary                                                                        | Protection and verification                                                                                 |
| ---------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Public SharePoint MCP        | Configured HTTPS hostname and trusted proxy                                                    | Bearer authorization; proxy TLS/HSTS, header normalization and direct-ingress isolation pending.            |
| Entra authentication and OBO | login.microsoftonline.com                                                                      | HTTPS, tenant-specific keys and fixed origin; live grants and TLS settings pending.                         |
| Graph document reads         | graph.microsoft.com and configured SharePoint download hosts                                   | HTTPS, selected delegated scope, constrained redirects; signed download URLs remain server-side.            |
| Google local login           | accounts.google.com, oauth2.googleapis.com and openidconnect.googleapis.com                    | HTTPS plus temporary HTTP IPv4 loopback callback with state and PKCE.                                       |
| Google local runtime         | Official Google Drive MCP endpoint                                                             | HTTPS, read-only tool allowlist and account-bound token; local stdio client trusted by OS.                  |
| Configuration Studio         | 127.0.0.1 on assigned port                                                                     | Local HTTP only; never expose through public proxy or port forwarding.                                      |
| Optional local model         | 127.0.0.1 on configured port                                                                   | Local HTTP, no service authentication; trusted single-machine process only.                                 |
| Optional cloud model         | api.openai.com                                                                                 | HTTPS, API key, request cap and synthetic policy; free-text instructions must not contain real data.        |
| Build and CI                 | Configured npm registry, image registries, Debian mirrors and GitHub Actions/scanner endpoints | Pinned inputs and checks where supported; build egress and third-party integrity are separate from runtime. |

## Detailed authentication, session, cryptography, data, development and logging review

The following 112 requirements cover all Level 1 and 2 entries in V6, V7, V11, V14, V15, V16 and V17. Together the detailed tables cover every one of the 253 Level 1 and 2 requirements in the official ASVS 5.0.0 release. This is a first-party assessment of evidence and gaps, not a successful independent verification. External and deployment responsibilities remain unverified; proposed controls are not operating evidence.

| ASVS ID | Status                | Evidence and remaining work                                                                                                                                               |
| ------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 6.1.1   | Partial               | No password endpoint; documented request limits and proxy quotas. IdP anti-brute-force configuration and lockout policy unverified.                                       |
| 6.1.2   | External              | Password blocklist policy belongs to identity providers.                                                                                                                  |
| 6.1.3   | Partial               | Entra HTTP and Google local stdio authentication are documented separately; equivalent assurance and local OS trust need verification.                                    |
| 6.2.1   | External              | Minimum password length: no application password management; verify identity-provider policy.                                                                             |
| 6.2.2   | External              | Password change: no application password management; verify identity-provider policy.                                                                                     |
| 6.2.3   | External              | Current-password verification: no application password management; verify identity-provider policy.                                                                       |
| 6.2.4   | External              | Common-password blocklist: no application password management; verify identity-provider policy.                                                                           |
| 6.2.5   | External              | Password character policy: no application password management; verify identity-provider policy.                                                                           |
| 6.2.6   | External              | Password input masking: no application password management; verify identity-provider policy.                                                                              |
| 6.2.7   | External              | Password manager compatibility: no application password management; verify identity-provider policy.                                                                      |
| 6.2.8   | External              | Exact password verification: no application password management; verify identity-provider policy.                                                                         |
| 6.2.9   | External              | Maximum password length: no application password management; verify identity-provider policy.                                                                             |
| 6.2.10  | External              | Password rotation policy: no application password management; verify identity-provider policy.                                                                            |
| 6.2.11  | External              | Context-specific password blocklist: no application password management; verify identity-provider policy.                                                                 |
| 6.2.12  | External              | Breached-password checks: no application password management; verify identity-provider policy.                                                                            |
| 6.3.1   | External              | Identity-provider credential attack defenses and deployed proxy quotas are unverified.                                                                                    |
| 6.3.2   | Code evidence         | No application default user account or default grant; explicit provider identity and policy assignments required.                                                         |
| 6.3.3   | Gap                   | MFA is not independently enforced by the application; verify Entra conditional access and Google account assurance before production.                                     |
| 6.3.4   | Partial               | Separate provider-specific entry points and local administrative Studio; actual IdP and OS authentication strength unverified.                                            |
| 6.4.1   | External              | Account activation and initial passwords are IdP functions.                                                                                                               |
| 6.4.2   | External              | No application recovery questions or hints; verify IdP recovery configuration.                                                                                            |
| 6.4.3   | External              | Password reset and recovery are IdP functions; MFA bypass protection unverified.                                                                                          |
| 6.4.4   | External              | MFA factor recovery and identity proofing are IdP functions.                                                                                                              |
| 6.5.1   | External              | Single use of OTPs and lookup secrets: no application-managed MFA mechanism; provider evidence required.                                                                  |
| 6.5.2   | External              | Storage of lookup secrets: no application-managed MFA mechanism; provider evidence required.                                                                              |
| 6.5.3   | External              | Random generation of OTPs and secrets: no application-managed MFA mechanism; provider evidence required.                                                                  |
| 6.5.4   | External              | OTP and lookup-secret entropy: no application-managed MFA mechanism; provider evidence required.                                                                          |
| 6.5.5   | External              | OTP and out-of-band lifetime: no application-managed MFA mechanism; provider evidence required.                                                                           |
| 6.6.1   | External              | PSTN/SMS authentication options and risk disclosure depend on the IdP.                                                                                                    |
| 6.6.2   | External              | Out-of-band authentication binding depends on the IdP.                                                                                                                    |
| 6.6.3   | External              | Out-of-band code rate limits depend on the IdP.                                                                                                                           |
| 6.8.1   | Code evidence         | Policy provider, tenant and user namespace checks; Google subject binding and Entra tenant/object ID tests.                                                               |
| 6.8.2   | Code evidence         | Entra validates signed RS256 assertions; Google uses opaque access token and trusted UserInfo, not a locally accepted signed assertion.                                   |
| 6.8.3   | Not applicable in app | No SAML assertion consumer.                                                                                                                                               |
| 6.8.4   | Gap                   | No application authentication-strength or recency policy; require provider-side assurance and document its limits.                                                        |
| 7.1.1   | Partial               | Stateless HTTP token expiry and local Google credential lifetime; no app session inactivity policy. Document client/IdP reauthentication limits.                          |
| 7.1.2   | Partial               | Concurrent requests are limited, not concurrent IdP sessions; operator must define allowed sessions.                                                                      |
| 7.1.3   | Partial               | Entra, Google, MCP clients and local OS trust documented; coordinated termination and lifetime evidence pending.                                                          |
| 7.2.1   | Code evidence         | Backend verifies delegated Entra access tokens; Google local runtime verifies account binding with UserInfo.                                                              |
| 7.2.2   | Code evidence         | Provider-issued access tokens, not static application user API keys; no application session issuer.                                                                       |
| 7.2.3   | Not applicable in app | No application-issued opaque session reference tokens.                                                                                                                    |
| 7.2.4   | External              | Token issuance, rotation and previous-session termination are provider/client responsibilities.                                                                           |
| 7.3.1   | Gap                   | No application inactivity-based reauthentication; external session policy requires validation.                                                                            |
| 7.3.2   | Partial               | Entra exp validation and Google local expiry checks; verify actual token and reauthentication policy.                                                                     |
| 7.4.1   | Gap                   | No immediate local bearer-token revocation mechanism; token expiry, native permission checks and provider revocation propagation limit exposure.                          |
| 7.4.2   | Gap                   | Disabled or deleted account revocation behavior depends on provider; live evidence absent.                                                                                |
| 7.4.3   | External              | Session termination on factor changes is managed by IdP/client.                                                                                                           |
| 7.4.4   | Not applicable in app | No authenticated browser user pages in MCP; Studio is local administrative UI without app login.                                                                          |
| 7.4.5   | Gap                   | No per-user session termination endpoint; local policy restart and provider revocation are available, with propagation limits.                                            |
| 7.5.1   | External              | Sensitive user account changes are IdP functions.                                                                                                                         |
| 7.5.2   | External              | Session inventory and termination UI are provider/client functions.                                                                                                       |
| 7.6.1   | Partial               | Token lifetime enforced locally; coordinated client/IdP logout and reauthentication not verified.                                                                         |
| 7.6.2   | Partial               | Google helper prompts for consent; intended Entra remote client authorization behavior not verified.                                                                      |
| 11.1.1  | Deployment            | Provider signing keys and TLS keys managed externally; operator key lifecycle and rotation policy required.                                                               |
| 11.1.2  | Partial               | Inventory below documents application cryptographic uses; deployed key/certificate parameters and lifecycle evidence pending.                                             |
| 11.2.1  | Partial               | Node crypto, JOSE, MSAL and standard TLS libraries used; no independent cryptographic module validation evidence.                                                         |
| 11.2.2  | Partial               | Libraries can be updated and provider keys rotated; signature algorithm pinned to RS256. Migration requires reviewed code and provider compatibility.                     |
| 11.2.3  | Gap                   | Entra signing key size and deployed TLS parameters not established; RS256 alone does not demonstrate 128-bit strength.                                                    |
| 11.3.1  | Partial               | No application block encryption implementation; provider TLS and storage cipher/padding configuration unverified.                                                         |
| 11.3.2  | Deployment            | Verify approved encryption algorithms for TLS, secrets and persistent data stores.                                                                                        |
| 11.3.3  | Deployment            | Verify authenticated encryption or equivalent integrity controls for stored credentials, policies and transport.                                                          |
| 11.4.1  | Code evidence         | SHA-256 PKCE and RS256 verification; no custom weak hash used in reviewed runtime paths.                                                                                  |
| 11.4.2  | External              | No local password store; verify provider password hashing policy as applicable.                                                                                           |
| 11.4.3  | Code evidence         | SHA-256 for PKCE and RS256 signature verification; deployed cryptographic configuration remains external.                                                                 |
| 11.4.4  | Not applicable in app | No application password-derived secret key implementation.                                                                                                                |
| 11.5.1  | Code evidence         | Google state uses 32 random bytes, verifier 48; request UUID is correlation only, not a security token.                                                                   |
| 11.6.1  | Partial               | JOSE verifies RS256, Node crypto provides randomness; actual provider key generation and certificate parameters unverified.                                               |
| 14.1.1  | Partial               | Inventory below identifies credentials, policy, document content and audit metadata; organization-specific classification pending.                                        |
| 14.1.2  | Partial               | Documented restrictions and proposed protection requirements; retention and regulatory classification need operator approval.                                             |
| 14.2.1  | Partial               | Bearer tokens use headers; OAuth code/state are protocol-required callback query values. Prevent callback URL logging and verify proxy redaction.                         |
| 14.2.2  | Partial               | No-store HTTP responses and fresh provider reads; verify deployed caches and client retention.                                                                            |
| 14.2.3  | Partial               | Fixed outbound endpoints; cloud proposal uses synthetic policy but free-text instruction is user supplied. Client onward disclosure and operator trust remain unverified. |
| 14.2.4  | Partial               | Policy authorization and minimal logs exist; encryption at rest, retention, privacy and deployed controls need verification.                                              |
| 14.3.1  | External              | MCP client controls document/session storage and clearing; local Studio has no authenticated session lifecycle.                                                           |
| 14.3.2  | Code evidence         | MCP, Studio and callback return Cache-Control no-store; proxy-generated responses need deployment verification.                                                           |
| 14.3.3  | Partial               | Studio uses in-memory drafts in reviewed code; inspect browser persistence and external MCP client storage before real data.                                              |
| 15.1.1  | Partial               | Proposed risk-based remediation targets below; actual ownership, acceptance and adherence not established.                                                                |
| 15.1.2  | Partial               | Runtime CycloneDX SBOM, lockfile, pinned CI and image inputs; retain build/development inventory and verify trusted sources.                                              |
| 15.1.3  | Code evidence         | Documented size, concurrency, deadline, scan and model request limits; live load testing pending.                                                                         |
| 15.2.1  | Partial               | npm audit, Trivy, CodeQL, Dependabot and weekly CI; no historical evidence of meeting remediation targets.                                                                |
| 15.2.2  | Partial               | Bounded requests and reads, concurrency and scan budgets; proxy limits and load testing pending.                                                                          |
| 15.2.3  | Partial               | Distroless runtime excludes build tools and test directory; compiled local entry points remain in dist. Verify final image and accessible functionality.                  |
| 15.3.1  | Partial               | Fixed metadata projections and minimal plugin results; authorized whole-document reads return all text, not field-filtered data.                                          |
| 15.3.2  | Code evidence         | OAuth/model/Google calls reject redirects; Graph follows only one explicitly permitted signed download redirect without bearer token.                                     |
| 15.3.3  | Code evidence         | Strict tool and policy input schemas; no mutation endpoints or mass assignment to provider objects.                                                                       |
| 15.3.4  | Deployment            | Application intentionally does not log or trust client IP; verify trusted proxy IP handling and rate limits with privacy controls.                                        |
| 15.3.5  | Partial               | Typed code and runtime schema checks with strict comparisons; exhaustive untrusted type boundary review pending.                                                          |
| 15.3.6  | Partial               | Dangerous policy keys rejected, Map/Set used for many dynamic lookups; complete prototype pollution audit remains pending.                                                |
| 15.3.7  | Partial               | Exact routes, distinct security header checks and callback state/code multiplicity checks; proxy and SDK parameter handling pending.                                      |
| 16.1.1  | Partial               | Log inventory below and audit configuration; external collection, access, retention and provider events need evidence.                                                    |
| 16.2.1  | Partial               | UTC timestamps, outcome, provider and request IDs; deliberately no caller identity, so investigation requires separately protected IdP/proxy records.                     |
| 16.2.2  | Partial               | ISO UTC timestamps emitted; host, provider and collector clock synchronization unverified.                                                                                |
| 16.2.3  | Partial               | SharePoint logs stdout, Google tool audit stderr; deployed collector and diagnostic logging destinations pending.                                                         |
| 16.2.4  | Code evidence         | JSON lines and server-generated correlation IDs for HTTP and tool events; actual collector correlation pending.                                                           |
| 16.2.5  | Code evidence         | Fixed minimal audit fields omit credentials, identities and document data; separate local login diagnostics and provider logs need protection.                            |
| 16.3.1  | Partial               | HTTP authentication outcomes recorded in all mode; provider login and local Google startup authentication not fully audited.                                              |
| 16.3.2  | Partial               | Tool outcomes and HTTP denials logged; SDK validation and some early rejection paths lack tool event.                                                                     |
| 16.3.3  | Partial               | HTTP status and tool outcomes include many denial and limit events; parser failures and local infrastructure events need separate evidence.                               |
| 16.3.4  | Gap                   | Unexpected tool failures and recognized denials/limits now have separate coarse audit outcomes. Specific upstream TLS causes and protected operational monitoring remain unverified.                                   |
| 16.4.1  | Code evidence         | Structured audit JSON with fixed fields and server-generated IDs; external log encoders not assessed.                                                                     |
| 16.4.2  | Deployment            | Protect log storage and access; verify tamper resistance and retention.                                                                                                   |
| 16.4.3  | Deployment            | Separate protected log sink, secure transport, detection and alerting remain unverified.                                                                                  |
| 16.5.1  | Partial               | Generic provider/MCP failures and startup errors; local policy validation diagnostics intentionally provide details to trusted admin.                                     |
| 16.5.2  | Partial               | Provider failures deny rather than bypass policy; bounded scans report partial results; resilience under real outages untested.                                           |
| 16.5.3  | Code evidence         | Default deny, bounded schema/permission checks and exception-path regression tests; no fail-open fallback.                                                                |
| 17.1.1  | Not applicable in app | No TURN server.                                                                                                                                                           |
| 17.2.1  | Not applicable in app | No DTLS media server or certificate.                                                                                                                                      |
| 17.2.2  | Not applicable in app | No DTLS-SRTP media transport.                                                                                                                                             |
| 17.2.3  | Not applicable in app | No SRTP media authentication.                                                                                                                                             |
| 17.2.4  | Not applicable in app | No SRTP packet processing.                                                                                                                                                |
| 17.3.1  | Not applicable in app | No WebRTC signaling server.                                                                                                                                               |
| 17.3.2  | Not applicable in app | No WebRTC signaling message processing.                                                                                                                                   |

### Cryptographic and sensitive-data inventory

| Asset or operation                | Current protection                                                       | Required operating evidence                                                             |
| --------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Entra access assertions           | RS256 verification against tenant-specific JWKS                          | Provider key strength, rotation, expiry and MFA/conditional access.                     |
| Google OAuth transaction          | Node randomBytes state/verifier; SHA-256 S256 PKCE                       | Live consent and callback verification; no authorization URL logging in shared sinks.   |
| Provider credentials and API keys | Local restricted files or process environment; separate delegated tokens | Secret lifecycle, file ACLs, encrypted storage, scoped grants, revocation.              |
| Transport keys and certificates   | HTTPS external endpoints; TLS terminated at trusted proxy                | Actual TLS parameters, trust roots, renewals and internal channel isolation/encryption. |
| Policies and provider identifiers | Local validated files, no-store responses; synthetic cloud policy        | Classification, integrity, controlled backups, retention and secure deletion.           |
| Document content and metadata     | Authorization and bounded reads; no document persistence by the server   | Classification, malware controls, client retention and onward sharing.                  |
| Audit metadata                    | Minimal structured JSON; random request correlation UUID                 | Restricted sink, clock sync, retention, incident correlation and integrity.             |

### Logging inventory and remediation targets

| Layer                            | Output                                                                                | Operating requirement                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| SharePoint HTTP and tools        | JSON lines on stdout, AUDIT_MODE=all recommended                                      | Correlate request IDs and status/outcome; protect access and retention.                                                    |
| Google local tools               | JSON lines on stderr                                                                  | Keep stdout reserved for MCP; protect local logs.                                                                          |
| Local login and startup          | Terminal diagnostics, including Google authorization URL and account/root identifiers | Trusted terminal only; do not collect login URLs or identifiers in shared logs.                                            |
| Reverse proxy, host and provider | External logs; not configured by this repository                                      | Redact credentials, query strings and document text; restrict identity-aware logs; verify collection, alerting and clocks. |
| CI and security scanners         | GitHub Actions logs, scanner findings and SBOM                                        | Retain deployment evidence before artifact expiration; restrict sensitive incident material.                               |

For production adoption, propose triage within one business day for known exploited or critical vulnerabilities and within five business days for high severity; target remediation or containment within 7 calendar days for critical and 30 for high, and review lower severity findings and routine updates monthly. Exploitation or exposed credentials require immediate containment. The operator must approve owners, time frames, exception handling and evidence retention; no historical adherence is claimed. Never weaken a CI gate to meet a deadline.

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

Use the official ASVS release checklist to verify applicability, close documented gaps and collect operating evidence, and repeat the provider-specific live checklists in [CONFIGURATION.md](CONFIGURATION.md) and [GOOGLE_DRIVE.md](GOOGLE_DRIVE.md). Validate the final reverse proxy, TLS/HSTS, logging, secret storage, limits and recovery using synthetic data. Retain the tested commit, test output and deployment configuration without credentials or document contents. Resolve failures and obtain independent review before making a Level 2 conformance claim.

See [SECURITY.md](SECURITY.md) for the threat boundary, ISO mapping and incident response.
