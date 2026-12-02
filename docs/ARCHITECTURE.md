# Architecture

## System boundaries
The application is organized into independently testable layers:

- **Domain model:** project, levels, grids, walls, openings, rooms, furniture, materials, dimensions, and constraints.
- **Geometry kernel:** deterministic calculations, wall joins, opening placement, room detection, snapping, and validation. No UI dependencies.
- **Application state:** commands, selection, transactions, undo/redo, and project persistence.
- **2D editor:** drafting, annotations, dimensions, and view controls.
- **3D renderer:** scene synchronization, materials, lighting, camera, and interaction.
- **BIM data:** typed properties, classifications, relationships, quantities, and validation.
- **AI orchestration:** tool schemas, model context, proposed edits, approval, execution, and rollback.
- **Import/export:** versioned native project format plus interoperable formats.

## Architectural rules
- Geometry units are stored internally in a canonical metric unit; display units are project preferences.
- Domain functions are pure where practical and covered by unit tests.
- UI components do not directly mutate model records; edits flow through commands.
- Every model object has a stable ID and schema version.
- AI cannot silently commit destructive or ambiguous model changes.
- Rendering state is derived from the model, never the source of truth.
- File formats and APIs are versioned.

## Initial implementation sequence
1. SvelteKit shell and design system
2. Typed project schema and serialization
3. Geometry primitives and validation
4. Command/undo architecture
5. 2D canvas and snapping
6. 3D scene synchronization
7. Room and finish data
8. AI command interface
