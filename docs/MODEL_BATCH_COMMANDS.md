# Validated Model Batch Commands

The **Model batch** action accepts a JSON array. It applies all commands to a cloned project, validates the resulting model, displays the changed element IDs, and asks for explicit approval. Rejecting the confirmation leaves the project unchanged. Applied batches participate in the editor's undo stack.

All geometric lengths and coordinates in the project model are **metres**; angles are **radians**. The project display-unit setting affects labels and schedules, not stored geometry.

## Supported command shapes

```json
[
  {
    "type": "add-wall",
    "wall": {
      "id": "W-101",
      "start": {"x": 0, "y": 0},
      "end": {"x": 4, "y": 0},
      "thickness": 0.2,
      "height": 3,
      "levelId": "REPLACE_WITH_LEVEL_ID"
    }
  },
  {
    "type": "update-wall",
    "wallId": "W-101",
    "patch": {"height": 3.2, "thickness": 0.23}
  },
  {"type": "delete-wall", "wallId": "W-101"}
]
```

Other supported types:

- `add-opening`, `update-opening`, `delete-opening` — hosted door/window fields: `wallId`, `kind`, `offset`, `width`, `height`, `sill`.
- `add-room`, `update-room`, `delete-room` — room polygon, name, level and finish assignments.
- `add-slab`, `update-slab`, `delete-slab` — polygon, optional `holes` (polygon rings), thickness, level and finish.
- `add-column`, `update-column`, `delete-column` — position, shape, width/depth/height, rotation and level.
- `add-beam`, `update-beam`, `delete-beam` — start/end, section width/depth, storey and elevation offset.
- `add-stair`, `update-stair`, `delete-stair` — position, width, run, rise, riser count, rotation and level.
- `add-ramp`, `update-ramp`, `delete-ramp` — position, width, run, rise, thickness, rotation and level.
- `add-railing`, `update-railing`, `delete-railing` — start/end, height, profile width, post spacing, base offset and level.
- `add-roof`, `update-roof`, `delete-roof` — polygon, pitch, slope direction, thickness, level and elevation offset.
- `add-furniture`, `update-furniture`, `delete-furniture` — typed furniture dimensions, position, rotation, parameters and level.
- `assign-room-finish` — room ID, `surface` (`floor` or `ceiling`) and finish ID.

## Safety and limitations

Unknown command types, missing target IDs, duplicate IDs and model validation errors reject the batch. This is a **manual command interface**, not an LLM-connected copilot. It does not generate commands, provide a persistent audit trail, or guarantee regulatory compliance. Review geometry and all validation warnings before using a batch in a deliverable.
