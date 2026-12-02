# Third-party reference and clean-room implementation policy

## Supplied package review

A third-party SketchUp BIM extension package was supplied for capability review. The package was inspected locally, including its bundled end-user licence, component inventory and declared integration surfaces.

The supplied licence describes the extension, documentation and AI connector as parts of one licensed software product. Its redistribution, reverse-engineering, modification, derivative-work and competing-product restrictions mean the package is not an open-source dependency and must not be copied into this repository.

Accordingly, this repository does **not** include the RBZ archive, compiled extension modules, connector implementation, bundled model library, textures, icons, product documentation or copied user-interface assets. The review is a capability gap assessment only. It is not an endorsement, partnership, compatibility claim or claim that any third-party functionality has been reused.

## Independent capability areas used for gap analysis

The review identified broad BIM workflow areas that are useful to evaluate in any architectural modelling product:

- Storey-aware model organisation and explicit level activation
- Hosted wall openings and coordinated rebuilding
- Slabs, slab voids, roofs and roof penetrations
- Multi-flight stairs, landings, ramps and railings
- MEP object placement and equipment libraries
- Room/zone schedules, quantity takeoff and model diagnostics
- Structured model operations exposed to AI clients
- Inspection screenshots and controlled, reversible model edits

These are general product capabilities, not copied implementation details. Architect AI BIM Studio must implement them with its own domain model, algorithms, user experience, APIs and independently licensed assets.

## Open-source inclusion rule

Only code written for this repository or third-party components whose licences explicitly permit the intended use may be distributed here. Before adding an external dependency or asset, record its source, version, licence, attribution requirements and redistribution conditions. A proprietary package supplied for review is not made open source by placing it inside an MIT-licensed repository.

## Current outcome

The supplied RBZ is retained only as an external reference in the user's own possession. It is not committed, mirrored, modified, decompiled or redistributed by this project. Feature work below is original implementation and remains subject to normal design, engineering and code-compliance review.
