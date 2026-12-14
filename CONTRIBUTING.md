# Contributing to 游戏REA

Thank you for considering a contribution.

## Before opening an issue

- Search existing issues and pull requests first.
- Use a synthetic package, not a private or copyrighted game package, in bug reports.
- Redact local absolute paths, usernames, account names, screenshots with profile chrome, tokens, and any private URLs.

## Development

The plugin is plain ESM and has no build step. Use Node from DeepSeek Harness (`$DSH_NODE_EXECUTABLE`) with `ELECTRON_RUN_AS_NODE=1` in a Desktop shell, or a compatible Node 24 runtime.

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" --check index.js
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" --check client.js
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/smoke.mjs /path/to/your/Game.apk rpg /tmp/games-rea-out
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/api-smoke.mjs /path/to/your/Game.ipa
```

- Tests need an APK or IPA you are authorized to analyze. Do not add third-party game packages to this repository.
- For an isolated test data directory, set `GAMES_REA_DATA_DIR` to a temporary path.
- Keep changes focused. Update the affected Skill text and README when behavior or generated-document meaning changes.
- New runtime dependencies are discouraged; if one is genuinely needed, explain why and preserve its license/third-party notice.

## Pull requests

- Describe what changed, why, and how you verified it.
- Include the tests you ran and the relevant OS / DSH / REA versions.
- Do not commit generated task records, logs, uploads, credentials, `.env` files, or editor/OS metadata.
- Confirm that any screenshot added to documentation contains no personal names, local paths, account menus, or other private data.

## Security

Do not report vulnerabilities publicly. Follow [SECURITY.md](SECURITY.md).

## License

By contributing, you agree that your contribution is licensed under the MIT License in [LICENSE](LICENSE), and that third-party material retains its own license and notices.
