export type SimulationId = 'ring-breaker' | 'ball-physics' | 'domino-effect' | 'destruction-lab' | 'marble-run' | 'liquid-lab' | 'string-battle';
export interface VideoSettings { width: number; height: number; fps: number; durationSeconds: number; }
export interface ProjectConfig { id: string; name: string; simulation: SimulationId; seed: number; video: VideoSettings; }
export const DEFAULT_PROJECT: ProjectConfig = {
  id: 'untitled-001', name: 'Новый проект', simulation: 'ring-breaker', seed: 42,
  video: { width: 1080, height: 1920, fps: 30, durationSeconds: 20 }
};
