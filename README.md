# Project Helix

An independent browser-game engineering project for the Neon Rush browser edition.

## Product direction

Build an evolving 2.5D/3D experience:
- Premium 3D characters and environments.
- Side-running gameplay and a controlled camera as the first playable format.
- Selective full-3D mechanics where they genuinely improve a world or gameplay system.
- Responsive performance on Android browsers and desktop browsers.

## Initial technology direction

- TypeScript for application and simulation code.
- Babylon.js for real-time 3D rendering.
- WebGL as the broad-compatibility baseline, with WebGPU used progressively where supported.
- Automated checks and reproducible browser builds.

Technology choices remain subject to a small, measurable prototype rather than assumptions.

## Architecture principles

Keep these concerns modular:
1. **Rendering** — scene, camera, lighting, materials, animation, particles.
2. **Simulation** — movement, physics, collisions, hazards, scoring, game states.
3. **Content** — worlds, zones, obstacles, mechanics, skins, progression data.
4. **Platform** — input, persistence, accounts, leaderboards and web monetization adapters.

## First vertical slice

Deliver one polished, playable level that proves:
- Pilot movement, flying/jumping and dodging.
- Obstacle and hazard interactions.
- Collision, scoring, failure and restart loops.
- Readable depth and recognizable Neon Rush visual identity.
- Stable performance on a representative Android browser and desktop browser.

## Source and production boundaries

- This repository is separate from the Android production repository.
- The Android production codebase is a read-only reference during browser development.
- Reuse gameplay rules and content definitions selectively; do not blindly copy Android UI or platform-specific code.
- Only publish assets and designs approved for this public repository.
- Never commit credentials, API keys, signing material, private player data or unreleased proprietary assets.

## Engineering workflow

1. Inspect and document source behavior before porting it.
2. Build the smallest testable vertical slice.
3. Add automated tests and performance measurements.
4. Validate on real mobile browsers before expanding scope.
5. Keep changes small, reviewable and reversible.
