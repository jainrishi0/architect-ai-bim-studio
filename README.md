# Architect AI BIM Studio

**An interior-first, AI-native BIM and spatial design studio.**

Architect AI BIM Studio is a new product direction for professional interior architecture: precise 2D planning, parametric 3D, editable building data, interior documentation, and AI-assisted workflows in one coherent workspace.

> Status: early foundation / active development. This repository is being built incrementally; features are not claimed complete until implemented and tested.

## Product principles

- **Design-grade, not a toy:** accurate geometry, dependable dimensions, readable drawings, and professional output.
- **Interior-first:** room planning, finishes, furniture, joinery, lighting, ceiling systems, and schedules are first-class.
- **BIM-aware:** model elements carry structured properties, relationships, classifications, and quantities.
- **AI assists; the designer controls:** suggestions must be inspectable, editable, undoable, and grounded in model state.
- **Interoperable:** prioritize open formats and clear import/export boundaries.
- **Trustworthy:** deterministic core tools, validation, accessible UI, and transparent limitations.

## Planned capability areas

1. Project workspace, levels, units, grids, and view management
2. 2D drafting and constraint-aware wall / opening tools
3. Parametric architectural and interior elements
4. 3D viewport, materials, lighting, and walkthrough
5. Room data, finish schedules, quantities, and drawing sheets
6. Furniture and millwork configurator
7. AI design copilot with model-aware actions and previews
8. Import/export and integrations

See [Product Brief](docs/PRODUCT_BRIEF.md), [Architecture](docs/ARCHITECTURE.md), and [Roadmap](docs/ROADMAP.md).

## Implemented baseline

The current working slice includes:

- Persisted wall, hosted opening, room, furniture, structural column/beam/stair/ramp/railing/single-plane roof/railing, grid, dimension, wall-assembly, sheet, level, and slab data, including optional slab void rings
- Legacy project normalization, undo snapshots, and live model validation
- Active-storey drafting and level-aware wall/furniture/slab/column/beam/straight-stair/ramp/railing/pitched-roof placement in the 3D viewport
- Grid-axis drawing, wall endpoint/centerline snapping, and wall-junction/near-miss checks
- Editable layered wall assemblies, room finish assignments, wall/room/slab/assembly/column/beam/stair/ramp/railing/roof quantity schedules, including a 1:12 ramp slope flag, and host/storey-linked door-window schedule
- Wall elevations, fitted A3 plan sheets, vector plan SVG, millimetre-based plan DXF, and diagrammatic straight-cut section SVG exports
- Full-model JSON import/export with schema normalization and validation feedback
- IFC4 STEP exchange prototype with metre units, spatial placements, swept-solid walls/columns/beams, opening void/fill relations, and semantic property sets for other model types
- Validated JSON model-batch preview/approval covering supported wall, opening, room, slab, furniture and finish commands
- Atomic validated model transactions as a foundation for future AI-generated edits

CI currently runs Svelte/TypeScript checks, Vitest, and the production build. Passing a CI run validates that commit's checks; it does not mean every roadmap capability is complete.

## Not yet complete

Full schema-validated IFC4 geometry and import/round-trip, PDF output, complete multi-view/editable sheet composition, true solid section generation, automatic wall trimming/mitres, interactive slab-void editing and edge conditions, detailed millwork/cabinetry, lighting/ceiling systems, circulation/accessibility/clash analysis, and a connected AI provider with persistent audit history remain in development. Section SVG includes model-derived profiles for several cut elements but is not a complete construction-section engine. IFC is not independently schema-validated or round-trip certified; solid geometry currently covers walls, columns and beams, while other types are semantic-only. See the roadmap for the detailed status.

## Development

Prerequisites: Node.js 20+ and npm.

```bash
npm install
npm run dev
npm run check
npm run test
```

## Project status

This is an original implementation. Inspiration from existing products is limited to general workflows; no proprietary source code, assets, branding, or protected UI is copied.

## License

MIT — see [LICENSE](LICENSE).
