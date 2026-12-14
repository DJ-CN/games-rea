# Security policy

## Supported versions

| Version | Supported |
| --- | --- |
| 1.x | Yes |
| < 1.0.0 | No |

## Reporting a vulnerability

Please do **not** open a public issue for a vulnerability or include secrets, private game packages, access tokens, account screenshots, or local absolute paths in a public issue.

Use this repository's **GitHub Security Advisories → Report a vulnerability** (private vulnerability reporting) to send a report to the maintainers. If that channel is not enabled, open a minimal issue asking for a private contact path — without technical details.

A useful report includes:

- the affected version and file or endpoint;
- reproduction steps or a minimal proof of concept using a synthetic input;
- the security impact and preconditions;
- a suggested fix, if you have one.

## Scope and data handling

- 游戏REA is a DeepSeek Harness plugin. It processes game packages locally under the plugin data directory (`$DSH_HOME/plugin-data/games-rea` by default).
- The plugin does not collect telemetry and does not store API keys or account credentials.
- Outbound requests are limited to: a game-package URL supplied by the user, and the npm registry when the user explicitly checks or installs a REA engine update.
- Plugin API routes under `/plugins/games-rea/api/*` require DSH owner authentication. Only `/plugins/games-rea/api/health` is anonymous; it exposes the plugin version and REA readiness/version, never tasks, paths or logs.
- Extracted files are untrusted content. Do not commit them, and only analyze packages you own or are authorized to examine.

## Third-party components

REA and its dependencies have their own security policies and license terms. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and the files in `vendor/`.
