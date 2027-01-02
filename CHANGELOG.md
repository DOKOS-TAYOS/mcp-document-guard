# Changelog

## Unreleased

- Migrate to the modular MCP SDK v2 server and Node transport, with the MCP client confined to development tests. Retain the legacy MCP wire protocol and existing tool contracts; extend HTTP and local stdio regression coverage. Refresh the lockfile without upgrading unrelated packages.

- Standardize local development, Linux and Windows CI, and the digest-pinned non-root runtime on Node.js 26 LTS, with an explicit CI version pin and runtime-version check. Update MSAL, Node typings and Biome; refresh the npm lockfile, and align both CodeQL actions on the security-fixed 4.39.7 release. Keep all required security checks and legacy required-check identifiers intact.

- Rename the project and npm package to MCP Document Guard to reflect its provider-neutral document-access scope. Existing provider-specific configuration and MCP tool contracts remain unchanged.

- Refresh affected Debian runtime packages in the pinned container base and remove the unused bundled npm CLI from the final runtime filesystem after locked production dependencies are installed. Application dependency pins and Node.js version are unchanged.

- Add an opt-in trusted plugin registry with separately authorized text statistics, CSV validation and offline CSV append preview. Add administrator plugin inventory and offline diagnostics, a complete example and an extension guide. Tighten Google sharing classification when ancestor evidence is incomplete.

- Extract the common provider reader and read-only MCP tool registration. Add a single-account Google Drive local pilot using the official stateless Drive MCP, read-only OAuth/PKCE, verified ancestry and conservative sharing classification. Live Google verification and remote multi-user authentication remain pending.

- Add optional provider-neutral resource, drive, name/glob, extension, MIME and sharing restrictions. Existing policies are unchanged; sharing requires verified evidence and is not yet supported by the Microsoft adapter.

- Discover authorized SharePoint roots without client-supplied IDs, and add OpenAI-compatible filename search and document fetch.
- Report incomplete scans, reserve Graph requests for verification and add configurable minimal audit logging.
- Recheck access before using signed download URLs and re-observe file metadata after walking ancestry.
- Add offline CSV append with strict schema validation, formula rejection, and byte and row limits.

- Add a read-only MCP service with delegated Entra ID authentication and selected Microsoft Graph access.
- Add authorized listing, filename search, metadata and bounded UTF-8 text reads.
- Accept strict YAML and JSON policies through the service and administrator CLI.
- Add mock integration and denial tests, Windows and Linux CI, and non-root Docker deployment.
- Keep SharePoint writes disabled. Live tenant and client verification are pending.
