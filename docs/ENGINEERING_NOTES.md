# Engineering Notes

## Current code foundation
- SvelteKit + Svelte 5 application shell
- TypeScript strict mode
- Versioned project model (schema version 1)
- Pure 2D geometry primitives with unit tests
- Initial product and architecture documentation

## Geometry conventions
- Model-space points are numeric and use project-defined units.
- Screen coordinates and model coordinates must remain separate.
- Geometry functions are independent of rendering and UI frameworks.
- Invalid inputs fail explicitly rather than silently creating corrupt geometry.

## Immediate next engineering priorities
1. Build an SVG/canvas drafting viewport and coordinate transforms.
2. Add command-based wall creation, deletion, and undo.
3. Add snapping and orthogonal drawing constraints.
4. Persist project state and implement schema validation.
5. Connect model elements to a synchronized 3D scene.
