# Contributing

## Principles
Keep the model accurate, the interface deliberate, and every feature testable. Prefer small, cohesive changes over broad rewrites.

## Workflow
1. Create a focused branch.
2. Describe the design or engineering problem before implementation.
3. Add tests for domain logic and regressions.
4. Run `npm run check`, `npm run test`, and `npm run build`.
5. Document user-facing behavior and limitations.

## Code boundaries
- Domain and geometry code must not depend on Svelte components.
- UI changes should use shared tokens and components.
- Model edits must be represented as commands with validation.
- Never commit API keys, credentials, private project files, or client data.

## Reporting issues
Include the expected result, actual result, reproducible steps, and a minimal project sample when safe to share.
