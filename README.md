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

- Persisted BIM model collections for walls/openings/rooms/furniture, slabs with void rings, columns, beams, straight stairs, ramps, railings, single-plane/gable/hip roof forms, levels, grids, dimensions and finishes
- Legacy project normalization, undo snapshots, live model validation, furniture overlap/clearance checks and configurable door/stair/ramp accessibility screening
- Active-storey drafting and level-aware 3D geometry, including gable/hip roof facet display and placement tools for architectural/structural elements
- Clearance-aware A* circulation routing with a selected-room route preview, furniture obstacles, configured route width and CSV export
- Parametric cabinetry cut-list and preliminary hardware quantities for cabinet-like furniture, with CSV export
- Preliminary lumen-method room lighting layouts, ceiling device conflict checks and reflected-ceiling fixture schedule export
- Multi-flight and sampled curved stair tread/landing geometry helpers (not yet a persisted multi-flight stair assembly editor)
- Editable layered wall assemblies, room finish assignments, and model-derived quantity/schedule CSV exports
- Wall elevations, fitted A3 plan sheets, vector plan SVG, millimetre-based plan DXF and diagrammatic model-derived section SVG exports
- Full-model JSON import/export with schema normalization and validation feedback
- Provisional IFC4 STEP writer with metre units, spatial hierarchy and geometry attempts for walls, columns, beams, slabs/voids, spaces, furniture envelopes, stair treads/risers, ramps, railings, hosted openings and gable/hip roof tessellated surfaces
- Validated JSON model-batch transactions plus server-side OpenAI/Anthropic command proposals, preview/validation, explicit approval, undo and bounded local browser audit history
- CI checks for Svelte/TypeScript, Vitest and production build

The IFC writer has **not** yet passed an independent IFC schema validator or import/round-trip QA. AI provider calls require private deployment configuration; the endpoint is disabled by default.

CI currently runs Svelte/TypeScript checks, Vitest, and the production build. Passing a CI run validates that commit's checks; it does not mean every roadmap capability is complete.

## Not yet complete

Independent IFC schema validation and round-trip, production-safe IFC product representations, roof valleys/intersections/penetrations and watertight solids, persisted multi-flight stair assemblies, detailed cabinet joinery/CNC nesting, manufacturer-based lighting photometry/emergency lighting, MEP system modelling, automated multi-room/multi-storey circulation, jurisdiction-specific accessibility rules, PDF and complete multi-view construction documentation, revisions/print QA, public-deployment authentication/rate limiting and server-side tamper-evident audit, large-model performance and end-to-end interoperability remain in development. The current IFC geometry is provisional: roof gable/hip geometry is an open tessellated surface; furniture is a bounding envelope; other solids are simplified approximations. See the detailed [Roadmap](docs/ROADMAP.md) and [AI provider setup and safety notes](docs/AI_PROVIDER_SETUP.md).

## Development

Prerequisites: Node.js 20+ and npm.

```bash
npm install
npm run dev
npm run check
npm run test
```

## Project status

This is an original implementation. Inspiration from existing products is limited to general workflow categories; no proprietary source code, assets, branding, documentation, connectors or protected UI are copied. A supplied commercial SketchUp RBZ was inspected for capability gaps but is not included or redistributed because its licence restricts redistribution, modification, derivatives and use in competing products. See [Third-party reference policy](docs/THIRD_PARTY_REFERENCE_POLICY.md).

## License

MIT — see [LICENSE](LICENSE).
