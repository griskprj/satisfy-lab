# Satisfy Lab

Local procedural video studio for satisfying 3D simulations.

## Requirements
- Node.js 20 LTS or newer
- pnpm 10
- Windows 10/11, macOS or Linux
- WebGL-capable GPU (AMD is supported through WebGL)

## Install and run

```powershell
pnpm install
pnpm dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

## Current prototype
- React + TypeScript + Vite studio shell
- Three.js live viewport
- Ring Breaker procedural arcade simulation
- Adjustable ring count, speed and color palette without rebuilding the viewport
- Flying ring fragments, secondary particles and camera auto-framing
- Play / pause / reset controls
- Local GPU rendering through WebGL
- Automatic browser-local project persistence
- Import and export of `.satisfy.json` project files

The current Ring Breaker uses deterministic local collision and gap-detection logic. Rapier is part of the planned physics layer but is not yet driving this first simulation. Browser-based WebM export is available for the three active simulations through the canvas capture API. Export records the live preview for the project duration at 30 or 60 FPS and keeps the preview canvas resolution. MP4 export and a separate offline renderer are not implemented yet.

## Workspace
- `apps/studio` — editor UI
- `apps/renderer` — future offline video renderer
- `packages/engine` — shared scene/engine abstractions
- `packages/simulations` — individual simulation modules
- `packages/shared` — shared project types and defaults


## Project files

Studio settings are autosaved in the browser's local storage. Use **Save project** to export a portable `.satisfy.json` file, or **Open project** to import one. Project files currently store the Ring Breaker settings: duration, ring count, simulation speed and color palette.

## CI

GitHub Actions runs workspace typechecking and the production build on pushes and pull requests to `main`.
