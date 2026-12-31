# Character and environment asset pipeline

## Character delivery format

Use **glTF 2.0 binary (.glb)** for runtime character delivery. Keep editable source projects (for example, Blender files) outside the public runtime asset folder. Commit only assets cleared for publication.

Suggested runtime location: `public/assets/characters/neon-rush-pilot.glb`.

The runtime loader lives in `src/game/characterAssets.ts`. It loads the Babylon glTF plugin lazily, so the greybox scene does not download the model loader unless a character URL is explicitly requested.

## Character conventions

- Character forward axis: **+Z** (the runner's travel direction).
- Up axis: **+Y**.
- Apply transforms before export and use consistent scale.
- Use one named armature/skeleton; avoid duplicate deform rigs.
- Use named animation clips: `idle`, `fly`, `boost`, `hit`, `crash`.
- Use PBR metallic-roughness materials; avoid expensive transparency for armor.
- Bake complex decorative detail into textures/normal maps rather than excessive geometry.
- Keep gameplay collision proxies separate from the visible model.

## Initial mobile budgets (targets, not measured results)

| Area | Initial target |
|---|---:|
| Pilot GLB download | 2 MB or less |
| Pilot visible triangles | 30k or less |
| Material slots | 4 or fewer |
| Texture memory | 8 MB or less for the pilot |
| First playable scene transfer | 1.5 MB gzip or less |
| Runtime frame target | 60 FPS on capable devices; stable 30 FPS fallback |

These are provisional budgets. Validate on representative low-, mid- and high-tier Android devices before locking them.

## Import and fallback policy

1. Keep the procedural pilot available as the no-asset fallback.
2. Load an approved GLB only after its URL is configured.
3. Validate orientation, scale, materials, skeleton and clip names in a dedicated asset test scene.
4. Reject assets that exceed mobile budgets; optimize the source rather than hiding the cost with lower render resolution.
5. Never add private production artwork or unapproved assets to this public repository.

## Environment pipeline

Build worlds from reusable modular environment kits. Keep collision and hazard definitions in simulation/content data, not inferred from render meshes. Share materials and geometry where possible; use instancing for repeated structures after the visual direction is established.
