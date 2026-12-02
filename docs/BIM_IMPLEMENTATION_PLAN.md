# BIM Implementation Plan — Five-Phase Delivery

## Product goal
Build an original professional BIM studio centered on interior architecture. The application must maintain one inspectable model from planning through construction documentation, quantities, and open exchange. Similarity to other products is measured by workflow outcomes, not copied code or visual assets.

## Data architecture
The native project is the source of truth. Each element has a stable ID, a level association, typed dimensions, optional classification, and extensible properties. Geometry, UI state, schedules, drawing views, and exchange records are derived from that source.

### Model invariants
1. Project geometry uses one canonical unit system; display units never mutate stored values.
2. Hosted openings reference an existing host and remain within its bounds.
3. Assemblies are ordered layer records with positive finite thickness; displayed element thickness is reconciled with assembly thickness.
4. Every spatial element resolves to a storey or carries a visible issue.
5. Quantities state their basis, deductions, waste factor, procurement conversion and price source.
6. Generated documentation is derived; it must not silently diverge from model geometry.
7. Exchange IDs and relationships are stable, inspectable, and validated.
8. AI edits execute as transactions and support preview, approval, rollback and audit.

## Phase work packages

### 1 — BIM foundation
Domain schema, migration, construction types, property sets, classification, validation, issue model, transaction commands, and unit boundary. First user workflow: define a wall type with multiple layers, assign it to walls, see total thickness and validation.

### 2 — Architectural systems
Storeys/grids, wall junction kernel, slabs and slab openings, roof topology, stairs/ramps, structural elements, host relationships and vertical coordination. First user workflow: create a multi-storey shell with grids and accurately joined walls/slabs.

### 3 — Interior systems
Room boundary and room data, floor/wall/ceiling finish assignments, finish takeoff, furniture/millwork assemblies, lighting and ceiling coordination, clearance/accessibility checks. First user workflow: complete a room's interior specification and obtain coordinated finish/furniture schedules.

### 4 — Documentation
Dimension/annotation editor, drawing view graph, section/elevation generation, sheet layout, scale/title blocks, hatches, legends, revisions, and PDF/SVG/DXF output. First user workflow: issue a dimensioned floor plan and construction sections directly from the model.

### 5 — Open exchange and AI
IFC4 schema mapping, spatial hierarchy, material layers, quantities, properties, GlobalIds, relation graph, import mapping, independent validation and round-trip fixtures. In parallel, AI tools use typed model commands, constrained proposals, preview, transaction and rollback. First user workflow: export a valid IFC model, re-import it, compare key properties, and run a reversible model-aware AI change.

## Release quality definition
A phase is complete only when:
- The end-user workflow is reachable in the UI.
- Core computations have unit tests and edge-case coverage.
- Save/load and undo preserve the data.
- The model validator reports invalid states.
- Type-check, production build and test suite pass.
- Exported artefacts are checked using an independent consumer where applicable.
- Known limitations are documented; draft mapping or placeholder geometry is never presented as finished BIM.
