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
