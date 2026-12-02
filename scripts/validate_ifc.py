#!/usr/bin/env python3
"""Run IFC-SPF parsing and IFC schema validation with IfcOpenShell."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import ifcopenshell
import ifcopenshell.validate


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: validate_ifc.py <model.ifc>", file=sys.stderr)
        return 2

    path = Path(sys.argv[1])
    if not path.is_file():
        print(f"IFC fixture not found: {path}", file=sys.stderr)
        return 2

    try:
        model = ifcopenshell.open(str(path))
    except Exception as exc:
        print(f"IFC-SPF parse failed: {exc}", file=sys.stderr)
        return 1

    logger = ifcopenshell.validate.json_logger()
    ifcopenshell.validate.validate(model, logger)
    statements = logger.statements
    errors = [item for item in statements if str(item.get("level", "")).upper() == "ERROR"]
    warnings = [item for item in statements if str(item.get("level", "")).upper() == "WARNING"]

    def safe_records(records: list[dict]) -> list[dict[str, str]]:
        return [{str(key): str(value) for key, value in item.items()} for item in records]

    print(json.dumps({
        "schema": model.schema,
        "entity_count": len(list(model)),
        "entity_types": {name: len(model.by_type(name)) for name in (
            "IfcWall", "IfcDoor", "IfcWindow", "IfcSlab", "IfcSpace",
            "IfcFurnishingElement", "IfcColumn", "IfcBeam", "IfcStairFlight",
            "IfcRamp", "IfcRailing", "IfcRoof", "IfcOpeningElement",
        )},
        "errors": safe_records(errors),
        "warnings": safe_records(warnings),
    }, indent=2))

    if errors:
        print(f"IFC schema validation failed with {len(errors)} error(s).", file=sys.stderr)
        return 1
    print("IFC schema validation passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
