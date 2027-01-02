# MCP Document Guard

A policy-driven, self-hosted MCP server for read-only access to document stores, starting with Microsoft SharePoint and a local Google Drive pilot. An administrator chooses which resources each user can list, search, inspect or read.

**Development status.** The read-only service is covered by mocked Entra and Graph integration tests. Live tenant and client verification are pending. Use synthetic data for pilot deployment.

## Quick start / commands

Choose the workflow you need:

- [Install and run offline checks](#install-and-run-offline-checks) (no provider credentials).
- [Edit a policy with Configuration Studio](#configuration-studio) (local only).
- [Run a SharePoint pilot](#run-a-sharepoint-pilot) (administrator approval and tenant configuration).
- [Run the local Google Drive pilot](#google-drive-local-pilot) (one authorized Google account).
- [Inspect plugins](#custom-operations-and-administration) and [maintenance](#maintenance).

## Install and run offline checks

Install Git, Node.js 26.15.1 or a later 26.x release (LTS), and npm first. The exact
version verified in CI is recorded in `.node-version`. Run the following in
PowerShell or a POSIX shell from a directory where you want a new checkout:

```sh
git clone https://github.com/DOKOS-TAYOS/mcp-document-guard.git
cd mcp-document-guard
node --version
npm --version
npm ci
npm test
```

Stop if a command fails. The test suite builds the project and uses mocked Entra,
Graph and Google integrations; this does not certify access to real documents.
All remaining commands assume this checkout and its installed dependencies.

Validate and simulate the bundled policy without connecting to any provider:

```sh
npm run guard -- validate config/policy.example.yaml
npm run guard -- explain config/policy.example.json config/request.example.json
npm run guard -- permissions config/policy.example.json config/identity.example.json
```

The example contains fictional identifiers. `explain` reports whether one complete configured rule matches a simulated identity, target and operation. It never checks native SharePoint permissions. `permissions` lists configured grants, not effective access. `init` creates an empty deny-all configuration and will not replace an existing file:

```sh
npm run guard -- init 11111111-1111-1111-1111-111111111111 config/policy.local.json
```

Exit codes are `0` for success or a simulated allow, `1` for invalid usage or configuration, and `2` for a simulated denial or invalid identity. Both YAML and JSON policies use the same strict loader. Optional [global restrictions](docs/CONFIGURATION.md#global-restrictions-optional) narrow every role by resource, library, name/glob and file format. See the [complete restricted policy example](config/policy.restricted.example.yaml). Sharing restrictions fail closed until the provider supplies verified sharing facts.

## Run a SharePoint pilot

The read-only service runs over Streamable HTTP at `/mcp` using the modular MCP SDK v2. Both the HTTP and local stdio servers retain the legacy MCP wire protocol and existing tool contracts for client compatibility. New-protocol support and live client compatibility have not been verified. Start with `list_resource_roots` to discover the configured roots you can access, then pass the returned IDs to `list_files`, `search_files`, `get_metadata` or `read_file`. The `search` and `fetch` tools follow OpenAI's MCP contract for ChatGPT deep research and company knowledge. They search filenames and retrieve small UTF-8 TXT or CSV documents. All tools use the local policy and delegated SharePoint access. [OpenAI MCP server guide](https://developers.openai.com/api/docs/mcp)

The [tool guide](docs/CONFIGURATION.md#use-the-read-tools) covers scan limits and the [audit settings](docs/CONFIGURATION.md#audit-logging) control which outcomes are logged. The [offline CSV append module](docs/ARCHITECTURE.md#offline-csv-append) produces replacement bytes in memory. SharePoint writes remain disabled.

Follow the [administrator setup and Docker deployment](docs/CONFIGURATION.md#deploy-a-pilot)
to register the applications, grant read access to an isolated test site,
prepare the private policy and environment file, and configure the HTTPS
reverse proxy. Do not use the example IDs as real credentials. For a direct
Node launch, export the documented settings with local private paths first.
From the installed checkout, with those prerequisites met:

```sh
npm run build
npm run guard -- validate config/policy.local.yaml
npm start
```

The example assumes `POLICY_FILE` points to that policy and all required Entra
and endpoint settings have been supplied. Keep the process running in its own
terminal; stop it with Ctrl+C. For the container alternative use the complete
[Docker instructions](docs/CONFIGURATION.md#run-the-service) and
`docker stop sharepoint-mcp` to stop the documented container.

The remote client must support Streamable HTTP and the configured OAuth flow.
Use the approved HTTPS `PUBLIC_MCP_URL` ending in `/mcp` and the registered
client ID/scope. Do not expose the unprotected origin port or bypass TLS,
token validation or the provider's permissions. Check the discovery document
and expected unauthenticated 401 response as described in the deployment
guide before onboarding an authorized client. With synthetic TXT/CSV files,
test both an allowed and a denied user using the
[live checklist](docs/CONFIGURATION.md#verify-in-a-real-tenant). Neither the
offline commands nor Studio prove that a live user can access a document.

## Google Drive local pilot

The [Google Drive setup](docs/GOOGLE_DRIVE.md) describes the separate single-account stdio entry point, read-only OAuth login and version 2 policy. It calls Google's official remote Drive MCP, not the Drive REST API. It is not a remote multi-user Google deployment and has not been validated with a live account.

After creating the approved Desktop OAuth client as described in that guide,
use absolute paths to private files outside the checkout. The following
command is a template: replace every path before running it.

```sh
npm run build
node dist/google-login.js "/private/client.json" "/private/google-token.json"
```

Confirm the intended account and read-only scope in the browser. The helper
prints the subject and canonical root; the token file must be new and private.
Prepare a separate version 2 policy with explicit user and resource grants.
Then validate and check it (replace paths):

```sh
npm run guard -- validate "/private/policy.yaml"
node dist/google-local.js "/private/policy.yaml" "/private/google-token.json" --check
```

The check reports authorized roots, not a guarantee of effective access to
every file. Configure a trusted local stdio client using the
[client configuration](docs/GOOGLE_DRIVE.md#3-connect-a-local-mcp-client)
with absolute executable/project/policy/token paths as appropriate.
Use synthetic allow/deny cases from the live checklist. Close the local client
to stop the pilot; renew the expiring token deliberately as the guide describes.
Do not pass a token to a remote AI client or expose the stdio process through a bridge.

## Custom operations and administration

Enable selected built-in plugins and grant them to specific roles/resources. The [plugin guide](docs/PLUGINS.md) explains statistics, CSV validation and append previews (no actual write), and how to add a trusted TypeScript operation. Use the complete [plugin policy example](config/policy.plugins.example.yaml).

```sh
npm run guard -- plugins config/policy.plugins.example.yaml
npm run guard -- doctor config/policy.plugins.example.yaml
```

These commands inspect local configuration only. Native permissions require the provider-specific live verification steps.

## Configuration Studio

The optional [local policy editor](docs/CONFIGURATION_STUDIO.md) is separate
from the MCP runtime. In the installed checkout:

```sh
npm run build
node dist/studio-main.js
```

Open the loopback URL printed in the terminal. Keep the terminal open while
using Studio; stop it with Ctrl+C. Import the bundled fictional policy or
start with an empty deny-all draft, edit the draft, validate it and download
the exported JSON. The original file and running server are not modified.
Inspect the exported file before deploying it separately. Do not enter
credentials or expose Studio through a proxy. Optional local and synthetic
cloud AI review are disabled by default; see the linked guide.
The [completed development plan](docs/CONFIGURATION_STUDIO_PLAN.md) records
automated acceptance and remaining live checks.

## Maintenance

From an installed checkout, run the contributor checks:

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm audit --audit-level=moderate
```

Use `git status` before updating a clean checkout and `git pull --ff-only`
followed by `npm ci` and a rebuild. Keep private policies and credentials
outside version control; do not overwrite or recreate a live deployment
without reviewing the policy and rollback steps. See [Contributing](CONTRIBUTING.md).
The commands above are derived from the repository configuration and guides;
a fresh workstation installation and real provider acceptance remain separate checks.

## Design

The single-process service uses the official MCP SDK, individual Entra identity, one policy engine, a bounded Graph adapter and minimal audit events. Administrators manage policy in a local file.

See the [configuration](docs/CONFIGURATION.md), [architecture](docs/ARCHITECTURE.md), [security](docs/SECURITY.md) and [contributing](CONTRIBUTING.md) guides. The project is independent and is not affiliated with Microsoft, OpenAI or Anthropic.

## License

MIT for original code. See [LICENSE](LICENSE) and [third-party provenance](THIRD_PARTY_LICENSES.md).
