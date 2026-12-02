# Detailed BIM Development Roadmap

This roadmap targets an original, interior-first BIM application. Capability references are workflow benchmarks only; implementation must use original code, schemas, UI, and assets.

## Phase 1 — BIM data foundation and model integrity
**Objective:** make model objects reliable data-bearing elements, not unstructured drawing geometry.

- [x] Add construction-layer and wall-assembly domain types
- [x] Add element classification/property extension points
- [x] Add a pure project validation service for IDs, levels, wall geometry, hosted openings, rooms, furniture, and assembly references
- [x] Add construction assembly thickness and quantity helpers
- [x] Add schema-v1 compatibility normalization and legacy-project tests
- [x] Add full-model JSON import/export round-trip with migration normalization, validation warning/error confirmation and preservation of slabs, grids, assemblies and sheets (versioned migrations beyond v1 pending)
- [x] Add editable wall assembly library, layer creation/removal, wall assignment, and thickness reconciliation (layer reorder and bulk type schedules pending)
- [x] Add live model issue panel with severity counts and element selection (safe automated repair actions still pending)
- [x] Document metres as canonical geometric storage, radians for rotation, and project display-unit formatting/conversion
- [ ] Enforce typed unit conversions at all external import boundaries and add mixed-unit exchange fixtures

**Exit criteria:** invalid or orphaned elements are detectable; a wall type can be assigned and audited; legacy projects open without data loss; automated migration and validation tests pass.

## Phase 2 — Architectural modelling and spatial coordination
**Objective:** move from line-based drafting to coordinated building elements.

- [x] Extend domain types for storey height, grids, and storey-aware annotations/dimensions
- [x] Add persisted plan grid-axis placement, snapping, bubbles/labels, and validation (grid schedule export pending)
- [x] Add wall endpoint/centerline snapping and L/T/X junction plus near-miss detection (automatic mitres, trim/extend, and geometry cleanup pending)
- [x] Add room-derived floor slab objects, polygon area/volume, plan display, level-aware 3D extrusion and CSV quantity schedule
- [x] Add optional slab void polygons; subtract void area/volume and render cut-outs in plan SVG, DXF and 3D extrusion (interactive void editing, containment validation and edge treatments pending)
- [x] Add parametric single-plane pitched roof objects with plan/3D/section depiction, slope elevation, thickness, area/volume schedule, IFC semantic mapping, validation and transactional edits
- [x] Add rectangular multi-plane gable/hip roof generator, overhang input, 3D facet display and IFC roof-face tessellation (roof valleys/intersections, arbitrary footprint trims, roof openings/boolean cuts and watertight solids pending)
- [x] Add typed rectangular/circular architectural columns with plan placement, 3D geometry, IFC candidate mapping, validation, quantity schedule and transactional edits
- [x] Add typed structural beams with span-based plan footprint, level/elevation placement, 3D model, IFC candidate mapping, validation, schedule and transactional edits
- [x] Add parametric straight stair flights with placement, plan/3D/section depiction, IFC candidate mapping, riser/tread schedule, validation and transactional edits
- [x] Add typed accessible ramps with plan/3D/section geometry, slope validation against a 1:12 design target, quantity schedule, IFC semantic mapping and transactional edits
- [x] Add typed railing runs with plan/3D/section depiction, post spacing, quantity schedule, IFC semantic mapping, validation and transactional edits
- [x] Add reusable multi-flight and sampled curved stair geometry with individual tread polygons and landing geometry (persistent parametric integration, handrails/landings as coordinated assemblies, headroom and full stair-code checks pending)
- [ ] Add level-aware 3D placement and vertical constraints
- [ ] Add element-specific properties, editing handles, and selection behaviour

**Exit criteria:** common architectural elements remain valid through edits, are associated with storeys, and have deterministic geometry tests.

## Phase 3 — Interior BIM intelligence
**Objective:** make room and interior objects drive coordinated schedules and design checks.

- [x] Add room floor/ceiling/wall finish assignment fields
- [x] Add area-based floor and ceiling finish takeoff calculation
- [x] Add finish procurement quantity and cost calculation
- [x] Expand furniture and millwork type/parameter domain
- [x] Add room floor/ceiling finish assignment editor and aggregated procurement schedule CSV
- [x] Add wall schedule and layered wall-assembly material takeoff with opening deductions and CSV exports
- [x] Add model-linked door/window schedule with host wall, storey, opening dimensions and CSV export (hardware/door-set detailing pending)
- [x] Add rotated-footprint furniture overlap warnings linked to model elements
- [x] Add advisory minimum-distance checks for non-overlapping furniture pairs (project-configurable clearance thresholds, room circulation paths and full accessibility rule checks pending)
- [x] Add preliminary parametric cabinet carcass/panel/door/drawer cut lists, hardware quantities and selected-furniture CSV export (joinery details, CNC nesting, hardware manufacturer rules and material optimisation pending)
- [x] Add preliminary lumen-method room fixture layout, obstacle-aware placement, ceiling-device conflict checks and selected-room RCP CSV export (persistent fixture families/circuiting, manufacturer photometry, daylight/emergency lighting and full RCP drawing controls pending)

**Exit criteria:** changing room area or finish assignment updates schedules from model data; quantity assumptions and missing prices are visible; checks report actionable element-linked issues.

## Phase 4 — Documentation and drawing production
**Objective:** derive readable construction documentation from the coordinated model.

- [x] Add dimension and annotation domain types
- [x] Add pure dimension measurement and offset-line geometry
- [x] Implement basic persistent aligned dimension placement, witness lines, ticks, and measured labels (style presets, unit-aware formatting, arrowheads, and annotation editing pending)
- [x] Add an initial straight-line section SVG generator that projects intersected walls, storey datums, and only openings intersected by the cut (diagrammatic prototype; true solid cut/section regions pending)
- [ ] Implement complete plan/section/elevation view definitions and true solid cut geometry
- [x] Add initial model-derived vector floor-plan SVG export (sheet layout, drawing scale and section/elevation generation pending)
- [x] Add initial A3 plan sheet composition, title block, SVG export and fit-to-sheet scale calculation (multi-view layout, editable title blocks, revisions and print QA pending)
- [ ] Add detail references, tags, legends, material hatches and line-weight profiles
- [x] Add vector plan and wall-elevation SVG exports with tests (PDF/DXF and full export QA pending)
- [ ] Add drawing revision and issue metadata

**Exit criteria:** a model change regenerates view geometry and quantities; drawing scales and annotations are deterministic; export output can be opened and inspected in independent tools.

## Phase 5 — Open BIM exchange and AI-native workflow
**Objective:** establish standards-based interoperability and safe model-aware automation.

- [x] Add an inspectable IFC entity/relationship mapping draft
- [x] Map storeys, walls, doors, windows, spaces and furniture to candidate IFC4 entities
- [x] Draft containment and opening-host relationships with warnings for unresolved links
- [x] Add initial IFC4 STEP semantic writer and in-app export (geometry, schema validation and full exchange conformance still pending)
- [ ] Implement standards-compliant IFC4 STEP serialization using a vetted library or independently validated writer
- [ ] Add material layer sets, classifications, quantities, units, property sets and stable GlobalIds
- [ ] Add IFC import, mapping review, round-trip tests and interoperability fixtures
- [x] Add server-side OpenAI/Anthropic proposal endpoint using selected provider, full project context, bounded JSON commands and atomic model validation (provider keys must be configured by the deployer; public multi-user security is not included)
- [x] Add atomic, validated model transaction API with rollback snapshot and changed-element IDs
- [x] Add in-app JSON model-batch preview, validation, explicit confirmation, atomic application and undo integration
- [x] Add AI-generated proposed-change preview, confirmation, transaction, undo integration and bounded local browser audit/CSV export (tamper-evident server-side audit and user identity attribution pending)
- [ ] Add deterministic rule checks before AI-generated edits or exports

**Exit criteria:** IFC files pass an independent schema/validator and preserve key geometry, spatial containment, properties, materials, and host relationships through round-trip. AI changes are inspectable and reversible.

## Newly implemented workflow slices

- [x] Add A* plan circulation route geometry with room boundaries, polygon obstacles, configurable clear width and a maximum search-grid budget; expose selected-room route preview and CSV export (automatically detected entry/exit points, multi-level travel and persistent route objects pending)
- [x] Add configurable accessibility screening for door nominal width, stair tread/riser proportions, ramp slope/rise between landings, route width and turning-circle clearance (jurisdiction profiles and certified statutory compliance are not provided)
- [x] Add a third-party reference policy documenting why the supplied commercial SketchUp RBZ and its protected contents are excluded from the open-source repository

- [x] Add typed floor slabs with room-boundary creation, validation, 3D extrusion, and area/volume schedule
- [x] Add typed columns, beams, straight stair flights, ramps and railings with 2D/3D display, DXF/SVG/section output, IFC semantic mapping, schedules and command transaction support
- [x] Add model-derived wall elevations, A3 plan sheet composition, and drawing-sheet export
- [x] Add wall junction classification and model-aware endpoint/centerline snapping


- [x] Active storey selection and creation; new walls, openings, furniture, rooms and dimensions are associated with the selected level
- [x] 3D wall/furniture placement respects storey elevations
- [x] Project display-unit selector and unit-aware dimension labels
- [x] Editable/reorderable construction layers; assigned wall thickness recalculates from the layer stack
- [x] Layered wall material quantity schedule and export
- [x] Wall schedule with opening deductions and linked level/assembly/finish labels
- [x] Model-derived vector plan SVG export
- [x] Atomic validated model transaction foundation for future AI-generated edits

The latest increments also add full-project JSON import/export round-trip, a hosted opening schedule, optional slab voids with net quantities and cut-out rendering, diagrammatic section SVG, and validated model-batch approval. These are implemented slices, not the full seven workstreams. The drawing system now has initial plan, wall elevation, A3 plan-sheet, DXF and model-derived section profiles for intersected walls, slabs, beams, stairs, ramps, railings and roofs, but full section solids, multi-view sheets, PDF, line-weight/detail standards and print QA remain unfinished. The transaction API is exposed through a validated JSON batch preview/approval workflow, but no AI provider is connected and audit history is not persistent. IFC now contains spatial hierarchy and swept-solid geometry for walls, columns and beams, plus opening void/fill relations; stairs, ramps, railings, roofs, spaces and furniture remain semantic-only. Independent IFC validation/round-trip, advanced geometry, cabinetry, lighting, full circulation/accessibility rules, import/interoperability and end-to-end QA remain unfinished.

## Engineering gates across all phases

- Type-check and production build on each feature branch
- Unit tests for geometry, units, quantities, migrations and exchange mapping
- Integration tests for save/load, undo/redo, selection and model-to-view synchronization
- Golden fixtures for drawing/export output
- Accessibility and keyboard testing for editor tools
- Performance budgets for large projects and viewport updates
- No feature is marked complete until code, tests, and UI integration are verified

## Current implementation status

The latest verified feature set now includes the earlier BIM foundation plus: a preliminary cabinetry cut-list/hardware schedule, room-based reflected-ceiling fixture calculations, configurable accessibility screening, multi-flight/curved stair layout geometry, gable/hip roof generation and 3D display, room-boundary circulation routing with a visible route preview and CSV export, and server-side AI proposal support for OpenAI/Anthropic with transaction validation, explicit approval, undo and a bounded local browser audit history.

The IFC4 STEP writer now attempts geometry for walls, columns, beams, slabs (including polygon voids), rooms/spaces, furniture envelopes, stair treads/risers, ramps, railing members, openings and gable/hip roof tessellated surfaces. **This remains provisional exchange output, not independently validated IFC4.** Some representations are approximate (furniture is a bounding envelope; roof faces are open tessellated surfaces; stair/ramp/railing assemblies are simplified). The writer still needs IFC schema validation with IfcOpenShell or another independent implementation, import/round-trip tests, stable standard-compliant GUID handling, material layers, spatial and product relationship verification, and geometry inspection in at least two independent IFC viewers.

The AI endpoint is disabled by default and must be configured with private provider keys and model names. It does not include authentication, per-user quotas, server-side rate limiting, project authorization or a tamper-evident central audit. Do not enable the endpoint on a public deployment until those controls are added. Provider calls were type-checked and build-tested, but no real provider invocation was performed because no API credentials were supplied.

These remain **working foundations and partial end-user workflows**, not production BIM completion. Still outstanding are MEP systems and equipment, robust roof intersections and penetrations, full stair code/headroom and accessible turning validation, full cabinet joinery/hardware/CNC workflows, photometric lighting and emergency systems, automated circulation network generation, complete drawing/documentation sets and PDF print QA, IFC independent validation/import/round-trip, secure multi-user AI controls, persistent central audit history, large-model performance and end-to-end interoperability tests.
