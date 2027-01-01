# ios-sim-verify

TypeScript CLI + agent skill (`@syedbielal/ios-sim-verify`) for verifying native iOS, React Native, and Expo apps on Apple's iOS Simulator.

## Verify
- `npm run typecheck`
- `npm run build`
- `npm test` (builds, compiles tests, runs `node --test`)

No lint script exists; typecheck is the static gate.

## Judgment files
- `.agents/skills/design-principles/SKILL.md` — invariants and tradeoffs
- `.agents/skills/project-goals/SKILL.md` — priorities and verification bars
- `.agents/skills/code-review/SKILL.md` — review bar

## Notes
- CLI commands live in `src/commands/`; the injected runner is `src/runner.ts`.
- Tests in `tests/` must pass on Linux without a booted simulator.
- `dist/` is build output. Mechanics belong in types and tests, not here.
