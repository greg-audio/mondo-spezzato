# Plan: GUI performance improvements

## Goal
Reduce per-frame work and polling overhead causing slow GUI.

## Affected files
- js/ui.js (drawMinimap)
- js/main.js (animate loop)
- js/world-sync.js (entity list growth, polling)
- js/avatars.js (NPC/avatar mesh cost)
- js/scene.js (celestial updates)

## Proposed tasks
1. Throttle minimap redraw to ~10fps and cache entity list iteration; only update DOM text when values change.
2. Dedup worldEntitiesList in renderEntity3D; make polling diff-only.
3. Reduce animatedEntities work: precompute, skip off-screen, limit patrol trig.
4. Avoid repeated innerHTML HUD rebuilds; update text nodes.
5. Lazy-load/fail fast GLTF remote assets; cache loaded models.
6. Increase polling interval / use realtime only.

## Validation
- Measure frame time before/after; minimap no longer full redraw every frame.
- No duplicate entities in list.
EOF