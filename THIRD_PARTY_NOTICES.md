# Third-party notices · 游戏REA

游戏REA bundles the following unmodified npm distribution for first-run bootstrap and as the basis of its update path:

- **rea-agents 7.1.0** — https://www.npmjs.com/package/rea-agents
  - Upstream: https://github.com/morluto/rea
  - License: MIT (see [`vendor/REA-LICENSE.txt`](vendor/REA-LICENSE.txt))
  - Archive: `vendor/rea-agents-7.1.0.tgz`
  - That archive contains REA's complete third-party dependency notices in `vendor/REA-THIRD_PARTY_NOTICES.md`; it is preserved unmodified from the npm package.
  - REA-authored code is MIT; its third-party components retain their own licenses and notices.

At runtime, “更新 REA” downloads `rea-agents@latest` from the npm registry and verifies the registry-provided SHA-512 integrity digest before installation. No REA code is modified by 游戏REA.
