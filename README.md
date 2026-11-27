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
- Adjustable ring count, speed and color palette
- Play / pause / reset controls
- Local GPU rendering through WebGL

The current Ring Breaker uses deterministic local collision and gap-detection logic. Rapier is part of the planned physics layer but is not yet driving this first simulation. MP4 export is also planned, not implemented in this prototype.

## Workspace
- `apps/studio` — editor UI
- `apps/renderer` — future offline video renderer
- `packages/engine` — shared scene/engine abstractions
- `packages/simulations` — individual simulation modules
- `packages/shared` — shared project types and defaults
